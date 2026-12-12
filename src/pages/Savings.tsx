import { useEffect, useId, useState } from 'react';
import { Card } from '../components/Card';
import { PageHeader } from '../components/PageHeader';
import { Skeleton } from '../components/Skeleton';
import { ErrorState } from '../components/ErrorState';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { useBuildings } from '../hooks/useData';
import { offHoursPerNight, savedCo2, savedKwh, savedMnt, treeEquivalent } from '../lib/calc';
import { fmtCo2, fmtHour, fmtKwh, fmtMnt, fmtNum } from '../lib/format';

const TIPS = [
  { icon: '🖥', text: 'Хичээл дууссаны дараа компьютерыг бүрэн унтраах — «унтах» горим ч бага зэрэг цахилгаан зарцуулдаг.' },
  { icon: '⏻', text: 'Дэлгэцийг 5–10 минут идэвхгүй болоход унтардаг, компьютерыг 20–30 минутад унтах горимд ордог болгох.' },
  { icon: '🔌', text: 'Проектор, принтер, чанга яригчийг сүүлчийн хичээлийн дараа залгуураас салгах эсвэл унтраалгатай салаалагч ашиглах.' },
  { icon: '💡', text: 'Хоосон анги, коридорын гэрлийг унтраах; хөдөлгөөн мэдрэгчтэй гэрэлтүүлэг суурилуулах.' },
  { icon: '🪟', text: 'Өдрийн гэрлийг ашиглах — хөшгийг нээж, ширээг цонхны ойролцоо байрлуулах.' },
  { icon: '🌡', text: 'Цахилгаан халаагуурыг хаалттай өрөөнд, зөвхөн хэрэгтэй үед ашиглах.' },
  { icon: '♻', text: 'Хуучин тоног төхөөрөмжийг эрчим хүчний хэмнэлттэй (Energy Star г.м.) загвараар солих.' },
  { icon: '📣', text: 'Оюутан, багш нарт энэ самбарыг үзүүлж, «Сүүлд гарсан хүн унтраана» зарчмыг түгээх.' },
];

export default function Savings() {
  const { config } = useSettings();
  const { buildingId: sharedBuilding } = useDataVersion();
  const buildings = useBuildings();
  const [buildingId, setBuildingId] = useState(sharedBuilding);
  const [shutdown, setShutdown] = useState(18);
  const [pcCount, setPcCount] = useState<number | ''>('');
  const [nights, setNights] = useState(config.nightsPerMonth);
  const ids = { b: useId(), s: useId(), p: useId(), n: useId() };

  // Prefill the PC count from building data whenever the building changes.
  useEffect(() => {
    if (!buildings.data) return;
    const list = buildingId ? buildings.data.filter((b) => b.id === buildingId) : buildings.data;
    setPcCount(list.reduce((s, b) => s + b.computerCount, 0));
  }, [buildingId, buildings.data]);

  const pcs = pcCount === '' ? 0 : pcCount;
  const offH = offHoursPerNight(shutdown, config.workStartHour);
  const kwh = savedKwh(pcs, config.idlePcWatts, offH, nights);
  const mnt = savedMnt(kwh, config.tariffMntPerKwh);
  const co2 = savedCo2(kwh, config.emissionFactorKgPerKwh);
  const trees = treeEquivalent(co2 * 12, config.kgCo2PerTreePerYear);

  return (
    <>
      <PageHeader
        title="Хэмнэлт"
        intro="Компьютерыг шөнө унтраавал хэр их эрчим хүч, мөнгө, CO₂ хэмнэхийг тооцоол."
      />

      {buildings.error ? (
        <ErrorState error={buildings.error} onRetry={buildings.retry} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-5">
            <Card title="Тооцоолуур" className="lg:col-span-2">
              <div className="space-y-5">
                <div>
                  <label htmlFor={ids.b} className="mb-1 block text-sm text-muted">
                    Барилга
                  </label>
                  {buildings.data ? (
                    <select
                      id={ids.b}
                      value={buildingId}
                      onChange={(e) => setBuildingId(e.target.value)}
                      className="w-full rounded-lg border border-line bg-surface px-2 py-2"
                    >
                      <option value="">Бүх барилга</option>
                      {buildings.data.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.computerCount} компьютер)
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Skeleton className="h-10" />
                  )}
                </div>

                <div>
                  <label htmlFor={ids.s} className="mb-1 flex justify-between text-sm">
                    <span className="text-muted">Унтраах цаг</span>
                    <strong className="tabular text-lg">{fmtHour(shutdown)}</strong>
                  </label>
                  <input
                    id={ids.s}
                    type="range"
                    min={18}
                    max={24}
                    step={0.5}
                    value={shutdown}
                    onChange={(e) => setShutdown(Number(e.target.value))}
                    className="w-full accent-[var(--good)]"
                    aria-valuetext={fmtHour(shutdown)}
                  />
                  <div className="tabular flex justify-between text-xs text-muted" aria-hidden="true">
                    <span>18:00</span>
                    <span>20:00</span>
                    <span>22:00</span>
                    <span>24:00</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    Шөнө бүр <strong className="text-ink">{fmtNum(offH, 1)} цаг</strong> унтарсан байна (
                    {fmtHour(shutdown)} → {fmtHour(config.workStartHour)})
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor={ids.p} className="mb-1 block text-sm text-muted">
                      Компьютерын тоо
                    </label>
                    <input
                      id={ids.p}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={pcCount}
                      onChange={(e) => setPcCount(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                      className="tabular w-full rounded-lg border border-line bg-surface px-2 py-2"
                    />
                  </div>
                  <div>
                    <label htmlFor={ids.n} className="mb-1 block text-sm text-muted">
                      Сард хэдэн шөнө
                    </label>
                    <input
                      id={ids.n}
                      type="number"
                      min={0}
                      max={31}
                      value={nights}
                      onChange={(e) => setNights(Math.min(31, Math.max(0, Number(e.target.value))))}
                      className="tabular w-full rounded-lg border border-line bg-surface px-2 py-2"
                    />
                  </div>
                </div>

                <p className="rounded-lg bg-surface-2 p-3 font-mono text-xs leading-relaxed text-muted">
                  кВт·ц = {fmtNum(pcs)} × {fmtNum(config.idlePcWatts)} Вт × {fmtNum(offH, 1)} ц × {nights} ÷ 1000
                  <br />₮ = кВт·ц × {fmtNum(config.tariffMntPerKwh, 2)}
                  <br />
                  CO₂ = кВт·ц × {fmtNum(config.emissionFactorKgPerKwh, 3)}
                </p>
              </div>
            </Card>

            <div className="space-y-4 lg:col-span-3">
              <section className="rounded-xl border-2 border-good bg-good-soft p-5" aria-live="polite">
                <p className="text-lg leading-relaxed">
                  Хэрэв компьютеруудыг <strong>{fmtHour(shutdown)}</strong>-аас унтраавал сард{' '}
                  <strong>{fmtKwh(kwh)}</strong>, <strong>{fmtMnt(mnt)}</strong>, <strong>{fmtCo2(co2)}</strong>{' '}
                  хэмнэнэ.
                </p>
              </section>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Stat label="Эрчим хүч / сар" value={fmtKwh(kwh)} year={fmtKwh(kwh * 12)} />
                <Stat label="Мөнгө / сар" value={fmtMnt(mnt)} year={fmtMnt(mnt * 12)} />
                <Stat label="CO₂ / сар" value={fmtCo2(co2)} year={fmtCo2(co2 * 12)} />
              </div>

              <Card title="Энэ нь юутай тэнцэх вэ?">
                <TreeInfographic trees={trees} />
                <p className="mt-3 text-xs text-muted">
                  Жилийн CO₂ хэмнэлт ({fmtCo2(co2 * 12)}) ÷ нэг модны жилд шингээх CO₂ (
                  {fmtNum(config.kgCo2PerTreePerYear, 1)} кг). Коэффициентыг Тохиргоо хэсэгт өөрчилнө; тайланд эх
                  сурвалжийг иш татна уу.
                </p>
              </Card>
            </div>
          </div>

          <Card title="Эрчим хүч хэмнэх зөвлөмж">
            <ul className="grid gap-3 sm:grid-cols-2">
              {TIPS.map((t) => (
                <li key={t.text} className="flex gap-3 rounded-lg bg-surface-2 p-3 text-sm">
                  <span className="text-xl" aria-hidden="true">
                    {t.icon}
                  </span>
                  <span>{t.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}

function Stat({ label, value, year }: { label: string; value: string; year: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold text-good-ink">▼ {value}</p>
      <p className="mt-1 text-sm text-muted">жилд ≈ {year}</p>
    </div>
  );
}

function TreeInfographic({ trees }: { trees: number }) {
  const MAX_ICONS = 30;
  const n = Math.round(trees);
  const shown = Math.min(n, MAX_ICONS);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="text-center">
        <p className="text-4xl font-bold text-good-ink">{fmtNum(trees, trees < 10 ? 1 : 0)}</p>
        <p className="text-sm text-muted">модны жилийн шингээлт</p>
      </div>
      <div className="flex max-w-md flex-wrap gap-1 text-2xl" role="img" aria-label={`${n} мод`}>
        {Array.from({ length: shown }, (_, i) => (
          <span key={i} aria-hidden="true">
            🌳
          </span>
        ))}
        {n > MAX_ICONS && <span className="self-center text-base text-muted">+{fmtNum(n - MAX_ICONS)}</span>}
      </div>
    </div>
  );
}
