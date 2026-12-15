import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { UsageRecord } from '../api/types';
import { buildMonthlyReports, downloadText, toCsv, type MonthReport, type ReportOptions } from '../lib/report';
import { BUILDING_NAMES } from '../lib/twin';
import { dateLabel, fmtCo2, fmtDateTime, fmtHour, fmtKwh, fmtMnt, fmtNum, fmtPct, monthLabel } from '../lib/format';
import { Card } from './Card';
import { Delta } from './Delta';
import { Icon, IconTile, type IconName } from './Icon';
import { Skeleton } from './Skeleton';

const buildingName = (id: string) => BUILDING_NAMES[id] ?? id;
const floorName = (key: string) => {
  const [b, f] = key.split('-');
  return `${buildingName(b).replace('Хичээлийн ', '')} · ${f === '0' ? 'бусад өрөө' : `${f}-р давхар`}`;
};

/**
 * "Сар сарын тайлан": one row per month, each opening a printable report window
 * (print → PDF, CSV download).
 */
export function MonthlyReport({
  records,
  options,
  scopeLabel,
  shutdownHour,
}: {
  /** Daily records, already filtered to the chosen building. undefined = loading. */
  records: UsageRecord[] | undefined;
  options: ReportOptions;
  /** "Бүх байр" / "Хичээлийн 8-р байр" */
  scopeLabel: string;
  shutdownHour: number;
}) {
  const reports = useMemo(() => (records ? buildMonthlyReports(records, options) : []), [records, options]);
  const newestFirst = useMemo(() => [...reports].reverse(), [reports]);
  const [open, setOpen] = useState<string | null>(null);
  const openIndex = reports.findIndex((r) => r.month === open);

  const exportAll = () =>
    downloadText(
      `smart-energy-sar-sar-${scopeSlug(scopeLabel)}.csv`,
      toCsv([
        ['Сар', 'Өдөр', 'Хэрэглээ (кВт·ц)', 'Зардал (₮)', 'CO₂ (кг)', 'Өмнөх сараас (%)', 'Өмнөх оны мөн сараас (%)', 'Хэмнэх боломж (кВт·ц)', 'Хэмнэх боломж (₮)'],
        ...reports.map((r) => [
          r.month,
          r.days,
          r.kwh,
          r.mnt,
          r.co2Kg,
          r.vsPrevMonthPct ?? '',
          r.vsLastYearPct ?? '',
          r.potential.kwh,
          r.potential.mnt,
        ]),
      ]),
    );

  return (
    <Card
      icon="calendar"
      title="Сар сарын тайлан"
      subtitle={`${scopeLabel} · сар бүрийн хэрэглээ, зардал, CO₂ ба ${fmtHour(shutdownHour)}-д унтраавал хэмнэх боломж`}
      actions={
        <button
          onClick={exportAll}
          disabled={!reports.length}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-surface-2 disabled:opacity-50"
        >
          <Icon name="down" size={15} /> Бүгдийг CSV
        </button>
      }
    >
      {!records ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="-mx-1 overflow-x-auto">
          <table className="tabular w-full min-w-[720px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                <th className="px-1 py-2 font-medium">Сар</th>
                <th className="px-1 py-2 text-right font-medium">Хэрэглээ</th>
                <th className="px-1 py-2 text-right font-medium">Зардал</th>
                <th className="px-1 py-2 text-right font-medium">CO₂</th>
                <th className="px-1 py-2 text-right font-medium">Өмнөх сараас</th>
                <th className="px-1 py-2 text-right font-medium">Хэмнэх боломж</th>
                <th className="px-1 py-2" />
              </tr>
            </thead>
            <tbody>
              {newestFirst.map((r) => (
                <tr key={r.month} className="border-b border-line last:border-0">
                  <td className="px-1 py-2.5">
                    <span className="font-medium">{monthLabel(r.month)}</span>
                    {r.partial && (
                      <span className="ml-1.5 rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted">
                        {r.days}/{r.daysInMonth} өдөр
                      </span>
                    )}
                  </td>
                  <td className="px-1 py-2.5 text-right">{fmtKwh(r.kwh)}</td>
                  <td className="px-1 py-2.5 text-right">{fmtMnt(r.mnt)}</td>
                  <td className="px-1 py-2.5 text-right">{fmtCo2(r.co2Kg)}</td>
                  <td className="px-1 py-2.5 text-right">
                    <ChangeText pct={r.vsPrevMonthPct} />
                  </td>
                  <td className="px-1 py-2.5 text-right font-medium text-good-ink">−{fmtKwh(r.potential.kwh)}</td>
                  <td className="px-1 py-2.5 text-right">
                    <button
                      onClick={() => setOpen(r.month)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
                    >
                      Тайлан <Icon name="arrowRight" size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted">
            Өөрчлөлтийг өдрийн дундаж хэрэглээгээр харьцуулав (явж буй сар дутуу тул). Барилга, унтраах цагийг дээрх
            тооцоолуураас сонгоно.
          </p>
        </div>
      )}

      <ReportWindow
        report={openIndex >= 0 ? reports[openIndex] : null}
        scopeLabel={scopeLabel}
        shutdownHour={shutdownHour}
        options={options}
        onPrev={openIndex > 0 ? () => setOpen(reports[openIndex - 1].month) : undefined}
        onNext={openIndex >= 0 && openIndex < reports.length - 1 ? () => setOpen(reports[openIndex + 1].month) : undefined}
        onClose={() => setOpen(null)}
      />
    </Card>
  );
}

function ChangeText({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-muted">—</span>;
  const up = pct > 0.05;
  const down = pct < -0.05;
  return (
    <span className={up ? 'text-bad-ink' : down ? 'text-good-ink' : 'text-muted'}>
      {up ? '▲' : down ? '▼' : ''} {fmtPct(Math.abs(pct))}
    </span>
  );
}

const scopeSlug = (s: string) => (s.match(/\d+/)?.[0] ? `${s.match(/\d+/)![0]}-r-bair` : 'buh-bair');

/** The report itself, in a modal <dialog>. Print styles (index.css) print only this. */
function ReportWindow({
  report: r,
  scopeLabel,
  shutdownHour,
  options,
  onPrev,
  onNext,
  onClose,
}: {
  report: MonthReport | null;
  scopeLabel: string;
  shutdownHour: number;
  options: ReportOptions;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [generatedAt, setGeneratedAt] = useState(() => new Date());

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (r && !d.open) {
      setGeneratedAt(new Date());
      d.showModal();
    }
    if (!r && d.open) d.close();
  }, [r]);

  const exportMonth = () => {
    if (!r) return;
    downloadText(
      `smart-energy-tailan-${r.month}-${scopeSlug(scopeLabel)}.csv`,
      toCsv([
        ['Smart Energy — сарын тайлан'],
        ['Сар', r.month],
        ['Хамрах хүрээ', scopeLabel],
        ['Хэрэглээ (кВт·ц)', r.kwh],
        ['Зардал (₮)', r.mnt],
        ['CO₂ (кг)', r.co2Kg],
        ['Өдрийн дундаж (кВт·ц)', r.avgDailyKwh],
        ['Өмнөх сараас (%)', r.vsPrevMonthPct ?? ''],
        ['Өмнөх оны мөн сараас (%)', r.vsLastYearPct ?? ''],
        [`Хэмнэх боломж, ${fmtHour(shutdownHour)}-д унтраавал (кВт·ц)`, r.potential.kwh],
        ['Хэмнэх боломж (₮)', r.potential.mnt],
        ['Хэмнэх боломж (CO₂ кг)', r.potential.co2Kg],
        [],
        ['Огноо', 'Хэрэглээ (кВт·ц)', 'Зардал (₮)', 'CO₂ (кг)'],
        ...r.daily.map((d) => [d.key, d.kwh, d.kwh * options.tariffMntPerKwh, d.kwh * options.emissionFactorKgPerKwh]),
      ]),
    );
  };

  const maxDay = r ? Math.max(...r.daily.map((d) => d.kwh), 1) : 1;
  const maxBuilding = r ? Math.max(...r.byBuilding.map((d) => d.kwh), 1) : 1;
  const maxFloor = r ? Math.max(...r.byFloor.map((d) => d.kwh), 1) : 1;

  // Rendered straight into <body> so the print styles can hide everything else.
  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="report-title"
      className="print-area m-auto max-h-[92vh] w-[min(96vw,880px)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      {r && (
        <>
          {/* Toolbar (not printed) */}
          <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/95 px-5 py-3 backdrop-blur">
            <div className="flex items-center gap-1">
              <NavButton label="Өмнөх сар" onClick={onPrev}>
                ‹
              </NavButton>
              <span className="px-2 text-sm font-medium">{monthLabel(r.month)}</span>
              <NavButton label="Дараагийн сар" onClick={onNext}>
                ›
              </NavButton>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="brand-gradient brand-gradient-hover inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-white"
              >
                <Icon name="book" size={15} /> Хэвлэх / PDF
              </button>
              <button
                onClick={exportMonth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-surface-2"
              >
                <Icon name="down" size={15} /> CSV
              </button>
              <button
                onClick={onClose}
                aria-label="Хаах"
                className="grid h-8 w-8 place-items-center rounded-lg text-lg text-muted hover:bg-surface-2 hover:text-ink"
              >
                ×
              </button>
            </div>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            {/* Report header */}
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
              <div className="flex items-center gap-3">
                <img src="/logo.svg" alt="" width={44} height={44} className="h-11 w-11" />
                <div>
                  <p className="text-xs font-medium tracking-wide text-muted uppercase">Smart Energy · сарын тайлан</p>
                  <h2 id="report-title" className="text-2xl font-semibold">
                    {monthLabel(r.month)}
                  </h2>
                </div>
              </div>
              <div className="text-right text-sm text-muted">
                <p className="font-medium text-ink">{scopeLabel}</p>
                <p className="tabular">Бүрдүүлсэн: {fmtDateTime(generatedAt)}</p>
                {r.partial && (
                  <p className="text-warn-ink">
                    Дутуу сар: {r.days}/{r.daysInMonth} өдрийн өгөгдөл
                  </p>
                )}
              </div>
            </header>

            {/* Key figures */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Figure icon="bolt" label="Хэрэглээ" value={fmtKwh(r.kwh)} />
              <Figure icon="coin" label="Зардал" value={fmtMnt(r.mnt)} />
              <Figure icon="cloud" label="CO₂ ялгарал" value={fmtCo2(r.co2Kg)} />
              <Figure
                icon="gauge"
                label="Өдрийн дундаж"
                value={fmtKwh(r.avgDailyKwh)}
                sub={r.peakDay ? `Оргил: ${dateLabel(r.peakDay.key)} · ${fmtKwh(r.peakDay.kwh)}` : undefined}
              />
            </section>

            <section className="flex flex-wrap gap-x-8 gap-y-3">
              <div>
                <p className="mb-1 text-xs text-muted">Өмнөх сартай харьцуулахад</p>
                <Delta pct={r.vsPrevMonthPct} />
              </div>
              <div>
                <p className="mb-1 text-xs text-muted">Өмнөх оны мөн сартай харьцуулахад</p>
                <Delta pct={r.vsLastYearPct} />
              </div>
            </section>

            {/* Daily bars */}
            <section>
              <h3 className="mb-3 text-sm font-semibold">Өдөр тутмын хэрэглээ</h3>
              <div className="flex h-36 items-end gap-[3px]" role="img" aria-label={`${r.daily.length} өдрийн хэрэглээ`}>
                {r.daily.map((d) => {
                  const day = new Date(`${d.key}T00:00:00`).getDay();
                  const weekend = day === 0 || day === 6;
                  return (
                    <div
                      key={d.key}
                      title={`${dateLabel(d.key)}: ${fmtKwh(d.kwh)}`}
                      className={`min-w-0 flex-1 rounded-t-sm ${weekend ? 'bg-accent/40' : 'bg-accent'}`}
                      style={{ height: `${Math.max(2, (d.kwh / maxDay) * 100)}%` }}
                    />
                  );
                })}
              </div>
              <div className="tabular mt-1.5 flex justify-between text-xs text-muted">
                <span>{dateLabel(r.daily[0]?.key ?? '')}</span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-3 rounded-sm bg-accent/40" aria-hidden="true" /> амралтын өдөр
                </span>
                <span>{dateLabel(r.daily.at(-1)?.key ?? '')}</span>
              </div>
            </section>

            {/* Breakdown */}
            <section className="grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="mb-3 text-sm font-semibold">Байраар</h3>
                <Bars rows={r.byBuilding.map((b) => ({ label: buildingName(b.key), kwh: b.kwh }))} max={maxBuilding} total={r.kwh} />
              </div>
              <div>
                <h3 className="mb-3 text-sm font-semibold">Давхраар</h3>
                <Bars rows={r.byFloor.map((f) => ({ label: floorName(f.key), kwh: f.kwh }))} max={maxFloor} total={r.kwh} />
              </div>
            </section>

            {/* Savings potential */}
            <section className="rounded-xl border border-line bg-good-soft/50 p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <IconTile name="leaf" tone="good" size="sm" /> Хэмнэх боломж
              </h3>
              <p className="mt-3 text-sm">
                {fmtNum(options.pcs)} компьютерыг шөнө бүр <strong>{fmtHour(shutdownHour)}</strong>-д унтраасан бол энэ
                сард <strong className="text-good-ink">{fmtKwh(r.potential.kwh)}</strong>,{' '}
                <strong className="text-good-ink">{fmtMnt(r.potential.mnt)}</strong>,{' '}
                <strong className="text-good-ink">{fmtCo2(r.potential.co2Kg)}</strong> хэмнэх байсан. Энэ нь сарын
                хэрэглээний <strong>{fmtPct(r.potential.sharePct)}</strong>.
              </p>
              <p className="mt-2 font-mono text-xs text-muted">
                {fmtNum(options.pcs)} × {fmtNum(options.idlePcWatts)} Вт × {fmtNum(options.offHoursPerNight, 1)} ц × {r.days}{' '}
                өдөр ÷ 1000
              </p>
            </section>

            <footer className="border-t border-line pt-4 text-xs text-muted">
              Өгөгдөл: дижитал ихрийн симуляц (прототип). Тариф {fmtNum(options.tariffMntPerKwh, 2)} ₮/кВт·ц, CO₂{' '}
              {fmtNum(options.emissionFactorKgPerKwh, 3)} кг/кВт·ц.
            </footer>
          </div>
        </>
      )}
    </dialog>,
    document.body,
  );
}

function NavButton({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      aria-label={label}
      title={label}
      className="grid h-8 w-8 place-items-center rounded-lg text-lg text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function Figure({ icon, label, value, sub }: { icon: IconName; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-line p-4">
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Icon name={icon} size={14} /> {label}
      </p>
      <p className="figure mt-1.5 text-lg font-semibold">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function Bars({ rows, max, total }: { rows: { label: string; kwh: number }[]; max: number; total: number }) {
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex justify-between gap-3 text-sm">
            <span>{row.label}</span>
            <span className="tabular text-muted">
              {fmtKwh(row.kwh)} · {fmtPct(total ? (row.kwh / total) * 100 : 0)}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-surface-2" aria-hidden="true">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(row.kwh / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
