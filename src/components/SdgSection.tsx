import { useEffect, useMemo, useState } from 'react';
import { Card } from '../components/Card';
import { Delta } from '../components/Delta';
import { ErrorState } from '../components/ErrorState';
import { Icon, type IconName } from '../components/Icon';
import { ReductionProgress } from '../components/ProgressBar';
import { Skeleton } from '../components/Skeleton';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { byBuilding, useBuildings, useDailyUsage } from '../hooks/useData';
import { reductionPercent } from '../lib/calc';
import { dateLabel, fmtKwh, fmtNum, monthLabel } from '../lib/format';
import { semesterRange } from '../lib/period';
import { sum, totalsByDay, totalsByMonth } from '../lib/stats';
import { addMonths, dayKey, monthKey } from '../lib/time';

// Goal colors follow the public SDG color scheme. Numbers are white with a soft
// shadow so they stay readable on the light goal colors (7 yellow, 9 orange).
const GOALS = [
  {
    goal: '7',
    target: '7.3',
    title: 'Хүртээмжтэй, цэвэр эрчим хүч',
    color: '#FCC30B',
    icon: 'bolt' as IconName,
    text: 'Эрчим хүчний хэмнэлтийн түвшинг нэмэгдүүлэх: сул зогсолтын хэрэглээг илрүүлж, бууруулах арга хэмжээг тооцоолно.',
  },
  {
    goal: '12',
    target: '12.2 · 12.8',
    title: 'Хариуцлагатай хэрэглээ ба үйлдвэрлэл',
    color: '#BF8B2E',
    icon: 'recycle' as IconName,
    text: 'Нөөцийг үр ашигтай ашиглах (12.2), хэрэглээний мэдээллийг ил тод болгож ухамсарыг нэмэгдүүлэх (12.8).',
  },
  {
    goal: '13',
    target: '13.3',
    title: 'Уур амьсгалын өөрчлөлтийн эсрэг үйлдэл',
    color: '#3F7E44',
    icon: 'globe' as IconName,
    text: 'Цахилгааны хэрэглээг CO₂-оор илэрхийлж, уур амьсгалын өөрчлөлтийн талаарх мэдлэг, хандлагыг сайжруулна.',
  },
  {
    goal: '4',
    target: '4.7',
    title: 'Тогтвортой хөгжлийн боловсрол',
    color: '#C5192D',
    icon: 'book' as IconName,
    text: 'Оюутнууд бодит өгөгдөл дээр тогтвортой хөгжлийн асуудлыг судалж, шийдэл гаргах чадвар эзэмшинэ.',
  },
  {
    goal: '9',
    target: '9.4',
    title: 'Дэд бүтэц, инноваци',
    color: '#FD6925',
    icon: 'factory' as IconName,
    text: 'Их сургуулийн дэд бүтцийг ухаалаг хэмжилт, автомат унтраалтаар нөөц хэмнэсэн болгон шинэчлэх.',
  },
];

/** SDG section shown at the bottom of the Overview page. Uses the shared building filter. */
export function SdgSection() {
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
    <section aria-labelledby="sdg-heading" className="mt-12 border-t border-line pt-10">
      <div className="mb-6">
        <h2 id="sdg-heading" className="text-xl font-semibold sm:text-2xl">
          Тогтвортой хөгжил
        </h2>
        <p className="mt-1.5 max-w-xl text-sm text-muted">
          Энэ төсөл НҮБ-ын Тогтвортой хөгжлийн зорилгуудад (ТХЗ) хэрхэн хувь нэмэр оруулж байна.
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {GOALS.map((g) => (
            <article key={g.goal} className="card flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 text-white" style={{ background: g.color }}>
                <span
                  className="figure text-4xl leading-none font-bold"
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}
                  aria-label={`ТХЗ ${g.goal}`}
                >
                  {g.goal}
                </span>
                <span style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.3))' }}>
                  <Icon name={g.icon} size={26} />
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <span className="text-xs text-muted">
                  Зорилт <span className="tabular font-medium text-ink">{g.target}</span>
                </span>
                <h3 className="mt-1.5 text-sm font-semibold">{g.title}</h3>
                <p className="mt-1.5 text-sm text-muted">{g.text}</p>
              </div>
            </article>
          ))}
        </div>

        {error ? (
          <ErrorState error={error} onRetry={daily.retry} />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              icon="target"
              iconTone="good"
              title="Улирлын хэмнэлтийн зорилт"
              subtitle={model ? `${model.semester.name}: ${model.semester.range}, өмнөх оны мөн үетэй харьцуулав` : undefined}
            >
              {!model ? (
                <Skeleton className="h-28" />
              ) : model.semester.reduction === null ? (
                <p className="text-sm text-muted">Өмнөх оны мөн үеийн өгөгдөл хүрэлцэхгүй байна.</p>
              ) : (
                <div>
                  <p className="figure flex items-baseline gap-2">
                    <span
                      className={`text-4xl font-semibold ${model.semester.reduction >= 0 ? 'text-good-ink' : 'text-bad-ink'}`}
                    >
                      {model.semester.reduction >= 0 ? '−' : '+'}
                      {fmtNum(Math.abs(model.semester.reduction), 1)}%
                    </span>
                    <span className="text-sm text-muted">/ зорилт −{fmtNum(config.reductionTargetPct, 1)}%</span>
                  </p>
                  <div className="mt-8">
                    <ReductionProgress actualPct={model.semester.reduction} targetPct={config.reductionTargetPct} />
                  </div>
                  <dl className="tabular mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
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
              icon="trend"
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
                <ol className="divide-y divide-line">
                  {model.ranking.map((b, i) => {
                    const r = b.reduction;
                    return (
                      <li key={b.id} className="flex items-center gap-4 py-3.5">
                        <span
                          className={`figure grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                            i === 0 ? 'bg-brand text-white dark:text-[#0d0e10]' : 'bg-surface-2 text-muted'
                          }`}
                          aria-label={`${i + 1}-р байр`}
                        >
                          {i + 1}
                        </span>
                        <span className="flex-1">
                          <span className="block font-medium">{b.name}</span>
                          <span className="tabular text-xs text-muted">
                            {fmtNum(b.prev)} → {fmtNum(b.cur)} кВт·ц
                          </span>
                        </span>
                        {r === null ? (
                          <span className="text-muted">—</span>
                        ) : (
                          <Delta pct={-r} />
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
    </section>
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
    <Card icon="leaf" iconTone="good" title="Ногоон дижитал" subtitle="Энэ вэб сайт өөрөө ч эрчим хүч хэмнэхээр бүтээгдсэн.">
      <div className="grid gap-6 lg:grid-cols-[1fr_200px]">
        <ul className="grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
          {points.map((p) => (
            <li key={p} className="flex gap-2.5">
              <span className="mt-0.5 text-good-ink">
                <Icon name="check" size={16} />
              </span>
              <span className="text-muted">{p}</span>
            </li>
          ))}
        </ul>
        {kb !== null && (
          <div className="border-line lg:border-l lg:pl-6">
            <p className="figure text-4xl font-semibold">
              {fmtNum(kb, 0)} <span className="text-lg text-muted">КБ</span>
            </p>
            <p className="mt-1 text-sm text-muted">энэ удаагийн нээлтэд сүлжээгээр татсан нийт хэмжээ</p>
          </div>
        )}
      </div>
    </Card>
  );
}
