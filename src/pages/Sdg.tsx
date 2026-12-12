import { useEffect, useMemo, useState } from 'react';
import { Card } from '../components/Card';
import { DataToolbar } from '../components/DataToolbar';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { ReductionProgress } from '../components/ProgressBar';
import { Skeleton } from '../components/Skeleton';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { byBuilding, useBuildings, useDailyUsage } from '../hooks/useData';
import { reductionPercent } from '../lib/calc';
import { dateLabel, fmtKwh, fmtNum, fmtPct, monthLabel } from '../lib/format';
import { semesterRange } from '../lib/period';
import { sum, totalsByDay, totalsByMonth } from '../lib/stats';
import { addMonths, dayKey, monthKey } from '../lib/time';

// Goal colors follow the public SDG color scheme; text color chosen for contrast.
const GOALS = [
  {
    goal: '7',
    target: '7.3',
    title: 'Хүртээмжтэй, цэвэр эрчим хүч',
    color: '#FCC30B',
    ink: '#191919',
    text: 'Эрчим хүчний хэмнэлтийн түвшинг нэмэгдүүлэх: сул зогсолтын хэрэглээг илрүүлж, бууруулах арга хэмжээг тооцоолно.',
  },
  {
    goal: '12',
    target: '12.2 · 12.8',
    title: 'Хариуцлагатай хэрэглээ ба үйлдвэрлэл',
    color: '#BF8B2E',
    ink: '#191919',
    text: 'Нөөцийг үр ашигтай ашиглах (12.2), хэрэглээний мэдээллийг ил тод болгож ухамсарыг нэмэгдүүлэх (12.8).',
  },
  {
    goal: '13',
    target: '13.3',
    title: 'Уур амьсгалын өөрчлөлтийн эсрэг үйлдэл',
    color: '#3F7E44',
    ink: '#ffffff',
    text: 'Цахилгааны хэрэглээг CO₂-оор илэрхийлж, уур амьсгалын өөрчлөлтийн талаарх мэдлэг, хандлагыг сайжруулна.',
  },
  {
    goal: '4',
    target: '4.7',
    title: 'Тогтвортой хөгжлийн боловсрол',
    color: '#C5192D',
    ink: '#ffffff',
    text: 'Оюутнууд бодит өгөгдөл дээр тогтвортой хөгжлийн асуудлыг судалж, шийдэл гаргах чадвар эзэмшинэ.',
  },
  {
    goal: '9',
    target: '9.4',
    title: 'Дэд бүтэц, инноваци',
    color: '#FD6925',
    ink: '#191919',
    text: 'Их сургуулийн дэд бүтцийг ухаалаг хэмжилт, автомат унтраалтаар нөөц хэмнэсэн болгон шинэчлэх.',
  },
];

export default function Sdg() {
  const { config } = useSettings();
  const { buildingId } = useDataVersion();
  const daily = useDailyUsage();
  const buildings = useBuildings();

  const model = useMemo(() => {
    if (!daily.data || !buildings.data) return null;
    const firstKey = daily.data.reduce((m, r) => (r.timestamp < m ? r.timestamp : m), daily.data[0]?.timestamp ?? '');
    const firstDay = firstKey ? dayKey(new Date(firstKey)) : '';

    // Semester to date vs the same dates one year earlier.
    const sem = semesterRange();
    const s = dayKey(sem.start);
    const e = dayKey(sem.end);
    const sPrev = dayKey(addMonths(sem.start, -12));
    const ePrev = dayKey(addMonths(sem.end, -12));
    const days = totalsByDay(byBuilding(daily.data, buildingId));
    const cur = sum(days.filter((d) => d.key >= s && d.key < e).map((d) => d.kwh));
    const prev = sum(days.filter((d) => d.key >= sPrev && d.key < ePrev).map((d) => d.kwh));
    const semester = {
      name: sem.name,
      range: `${dateLabel(s)} – ${dateLabel(dayKey(new Date(sem.end.getTime() - 864e5)))}`,
      cur,
      prev,
      reduction: sPrev >= firstDay && e > s ? reductionPercent(cur, prev) : null,
    };

    // Ranking: last complete month vs the same month one year earlier.
    const lastMonth = monthKey(addMonths(new Date(), -1));
    const yearAgo = monthKey(addMonths(new Date(), -13));
    const ranking = buildings.data
      .map((b) => {
        const months = totalsByMonth(byBuilding(daily.data, b.id));
        const a = months.find((m) => m.key === lastMonth)?.kwh ?? 0;
        const p = months.find((m) => m.key === yearAgo)?.kwh ?? 0;
        return { id: b.id, name: b.name, cur: a, prev: p, reduction: reductionPercent(a, p) };
      })
      .sort((x, y) => (y.reduction ?? -Infinity) - (x.reduction ?? -Infinity));

    return { semester, ranking, lastMonth, yearAgo };
  }, [daily.data, buildings.data, buildingId]);

  const error = daily.error ?? buildings.error;

  return (
    <>
      <PageHeader
        title="Тогтвортой хөгжил"
        intro="Энэ төсөл НҮБ-ын Тогтвортой хөгжлийн зорилгуудад (ТХЗ) хэрхэн хувь нэмэр оруулж байна."
      >
        <DataToolbar />
      </PageHeader>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {GOALS.map((g) => (
            <article key={g.goal} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
              <div className="flex items-center gap-3 p-3" style={{ background: g.color, color: g.ink }}>
                <span className="text-4xl leading-none font-black">{g.goal}</span>
                <span className="text-sm leading-tight font-semibold">
                  ТХЗ {g.goal}
                  <br />
                  {g.title}
                </span>
              </div>
              <div className="flex-1 p-3 text-sm">
                <p className="mb-1 text-xs font-semibold text-muted">Зорилт {g.target}</p>
                <p>{g.text}</p>
              </div>
            </article>
          ))}
        </div>

        {error ? (
          <ErrorState error={error} onRetry={daily.retry} />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title="Улирлын хэмнэлтийн зорилт"
              subtitle={model ? `${model.semester.name}: ${model.semester.range}, өмнөх оны мөн үетэй харьцуулав` : undefined}
            >
              {!model ? (
                <Skeleton className="h-28" />
              ) : model.semester.reduction === null ? (
                <p className="text-sm text-muted">Өмнөх оны мөн үеийн өгөгдөл хүрэлцэхгүй байна.</p>
              ) : (
                <div className="pt-6">
                  <ReductionProgress actualPct={model.semester.reduction} targetPct={config.reductionTargetPct} />
                  <dl className="tabular mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-muted">Энэ улирал</dt>
                      <dd className="font-medium">{fmtKwh(model.semester.cur)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Өмнөх оны мөн үе</dt>
                      <dd className="font-medium">{fmtKwh(model.semester.prev)}</dd>
                    </div>
                  </dl>
                </div>
              )}
            </Card>

            <Card
              title="Барилгуудын эрэмбэ"
              subtitle={
                model
                  ? `${monthLabel(model.lastMonth)} vs ${monthLabel(model.yearAgo)} — хамгийн их хэмнэсэн нь тэргүүлнэ`
                  : undefined
              }
            >
              {!model ? (
                <Skeleton className="h-28" />
              ) : (
                <ol className="space-y-2">
                  {model.ranking.map((b, i) => {
                    const r = b.reduction;
                    return (
                      <li key={b.id} className="flex items-center gap-3 rounded-lg bg-surface-2 p-3">
                        <span className="w-8 text-center text-2xl" aria-label={`${i + 1}-р байр`}>
                          {['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`}
                        </span>
                        <span className="flex-1">
                          <span className="block font-medium">{b.name}</span>
                          <span className="tabular text-xs text-muted">
                            {fmtNum(b.prev)} → {fmtNum(b.cur)} кВт·ц
                          </span>
                        </span>
                        {r === null ? (
                          <span className="text-muted">—</span>
                        ) : r >= 0 ? (
                          <span className="tabular font-semibold text-good-ink">▼ {fmtPct(r)} хэмнэсэн</span>
                        ) : (
                          <span className="tabular font-semibold text-bad-ink">▲ {fmtPct(-r)} өссөн</span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </Card>
          </div>
        )}

        <GreenDigital />
      </div>
    </>
  );
}

/** "Green digital" section, including the measured transfer size of this page. */
function GreenDigital() {
  const [kb, setKb] = useState<number | null>(null);
  useEffect(() => {
    try {
      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const nav = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      const bytes = [...entries, ...nav].reduce((s, e) => s + (e.transferSize || 0), 0);
      if (bytes > 0) setKb(bytes / 1024);
    } catch {
      /* not supported */
    }
  }, []);

  const points = [
    'Хуудас бүрийг хэрэгтэй үед нь л ачаалдаг (lazy loading) — эхний татан авалт бага.',
    'Серверээс авсан өгөгдлийг санах ойд хадгалж, хуудас солих бүрт дахин татдаггүй.',
    'Гадны фонт, зураг, хүнд анимэйшн ашиглаагүй — системийн фонт, CSS, SVG л хэрэглэнэ.',
    'Бараан горим — OLED дэлгэц дээр цахилгаан бага зарцуулна.',
    'Хамгийн цөөн сан (dependency) ашигласан: React, Router, Recharts, Tailwind.',
    'Өдөр, сарын нэгтгэлийг нэг хүсэлтээр авч, хуудаснуудад дахин ашиглана.',
  ];
  return (
    <Card title="🌱 Ногоон дижитал" subtitle="Энэ вэб сайт өөрөө ч эрчим хүч хэмнэхээр бүтээгдсэн.">
      <ul className="grid gap-2 text-sm sm:grid-cols-2">
        {points.map((p) => (
          <li key={p} className="flex gap-2">
            <span className="text-good-ink" aria-hidden="true">
              ✓
            </span>
            {p}
          </li>
        ))}
      </ul>
      {kb !== null && (
        <p className="mt-3 text-sm text-muted">
          Энэ удаагийн нээлтэд сүлжээгээр нийт <strong className="tabular text-ink">{fmtNum(kb, 0)} КБ</strong>{' '}
          татсан.
        </p>
      )}
    </Card>
  );
}
