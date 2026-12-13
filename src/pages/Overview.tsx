import { useMemo, useState } from 'react';
import { Card } from '../components/Card';
import { DataToolbar } from '../components/DataToolbar';
import { Delta } from '../components/Delta';
import { ErrorState } from '../components/ErrorState';
import { Icon, IconTile } from '../components/Icon';
import { KpiCard } from '../components/KpiCard';
import { PageHeader } from '../components/PageHeader';
import { SdgSection } from '../components/SdgSection';
import { PageSkeleton } from '../components/Skeleton';
import { MonthlyForecastChart, type ForecastRow } from '../components/charts/MonthlyForecastChart';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { byBuilding, useDailyUsage } from '../hooks/useData';
import { percentChange, savedCo2, savedMnt } from '../lib/calc';
import { forecast, METHODS, rankMethods, type ForecastMethod } from '../lib/forecast';
import { FORECAST_METHOD_LABEL, fmtCo2, fmtKwh, fmtMnt, fmtNum, fmtPct, monthLabel } from '../lib/format';
import { currentMonthKey, todayKey } from '../lib/period';
import { mean, sum, totalsByDay, totalsByMonth } from '../lib/stats';
import { addMonths, monthKey } from '../lib/time';

export default function Overview() {
  const { buildingId } = useDataVersion();
  const { config } = useSettings();
  const daily = useDailyUsage();
  const [method, setMethod] = useState<ForecastMethod | ''>('');

  const model = useMemo(() => {
    if (!daily.data) return null;
    const recs = byBuilding(daily.data, buildingId);
    const months = totalsByMonth(recs);
    const curKey = currentMonthKey();
    const complete = months.filter((m) => m.key < curKey);
    const series = complete.map((m) => m.kwh);
    if (series.length < 2) return null;

    // Month to date vs the same days of the previous month (complete days only).
    const days = totalsByDay(recs);
    const today = todayKey();
    const dom = Number(today.slice(8));
    const prevKey = monthKey(addMonths(new Date(), -1));
    const thisMonthKwh = sum(days.filter((d) => d.key.startsWith(curKey)).map((d) => d.kwh));
    const mtdComplete = sum(days.filter((d) => d.key.startsWith(curKey) && d.key < today).map((d) => d.kwh));
    const prevSame = sum(
      days.filter((d) => d.key.startsWith(prevKey) && Number(d.key.slice(8)) < dom).map((d) => d.kwh),
    );
    const change =
      dom > 1
        ? percentChange(mtdComplete, prevSame)
        : percentChange(series[series.length - 1], series[series.length - 2] ?? 0);

    const ranking = rankMethods(series);
    const fc = forecast(series, 2, method || undefined);

    const rows: ForecastRow[] = complete.map((m) => ({ key: m.key, actual: m.kwh }));
    const last = rows[rows.length - 1];
    last.forecast = last.actual; // connect dashed line to the last actual point
    last.band = [last.actual!, last.actual!];
    const nextKey = monthKey(addMonths(new Date(), 1));
    [curKey, nextKey].forEach((key, i) => {
      const v = fc.values[i];
      rows.push({
        key,
        forecast: v ?? undefined,
        band: v !== null ? [fc.lower[i]!, fc.upper[i]!] : undefined,
        mtd: key === curKey ? thisMonthKwh : undefined,
      });
    });

    return {
      rows,
      thisMonthKwh,
      change,
      avgMonthly: mean(series.slice(-12)),
      fc,
      ranking,
      nextKey,
      dom,
    };
  }, [daily.data, buildingId, method]);

  return (
    <>
      <PageHeader
        icon="overview"
        title="Хэрэглээний тойм"
        intro="7, 8-р байрны сарын хэрэглээ, зардал, CO₂, ирэх сарын таамаг. Дижитал ихрийн загвар дээр суурилсан симуляц."
      >
        <DataToolbar />
      </PageHeader>

      {daily.error ? (
        <ErrorState error={daily.error} onRetry={daily.retry} />
      ) : !model ? (
        <PageSkeleton />
      ) : (
        <div className={`space-y-4 transition-opacity ${daily.loading ? 'opacity-60' : ''}`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Hero: this month */}
            <section className="card min-w-0 p-5 sm:col-span-2 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted">Энэ сар · {model.dom > 1 ? `1–${model.dom}` : '1'}-ний өдөр</p>
                <IconTile name="bolt" />
              </div>
              <p className="figure mt-2 flex flex-wrap items-baseline gap-x-2">
                <span className="text-4xl font-semibold sm:text-5xl">{fmtNum(model.thisMonthKwh)}</span>
                <span className="text-lg text-muted">кВт·ц</span>
              </p>
              <div className="mt-3">
                <Delta pct={model.change} suffix="өмнөх сарын мөн үетэй харьцуулахад" />
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-4">
                <div className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-sm text-muted">
                    <Icon name="coin" size={15} /> Зардал
                  </dt>
                  <dd className="figure mt-1 text-xl font-semibold">
                    {fmtMnt(savedMnt(model.thisMonthKwh, config.tariffMntPerKwh))}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-sm text-muted">
                    <Icon name="cloud" size={15} /> CO₂ ялгарал
                  </dt>
                  <dd className="figure mt-1 text-xl font-semibold">
                    {fmtCo2(savedCo2(model.thisMonthKwh, config.emissionFactorKgPerKwh))}
                  </dd>
                </div>
              </dl>
            </section>

            <KpiCard icon="calendar" label="Сарын дундаж" value={fmtKwh(model.avgMonthly)} sub="сүүлийн 12 бүтэн сар" />
            <KpiCard
              icon="trend"
              label="Ирэх сарын таамаг"
              value={model.fc.values[1] !== null ? fmtKwh(model.fc.values[1]!) : '—'}
              sub={
                <>
                  {monthLabel(model.nextKey)}
                  {model.fc.mape !== null && <> · ±{fmtPct(model.fc.mape * 100, 0)}</>}
                </>
              }
            />
          </div>

          <Card
            icon="analysis"
            title="Сарын хэрэглээ ба таамаг"
            subtitle={
              <>
                {FORECAST_METHOD_LABEL[model.fc.method]}
                {model.fc.mape !== null && <> · сүүлийн 6 сарын алдаа (MAPE) {fmtPct(model.fc.mape * 100)}</>}
              </>
            }
            actions={
              <label className="flex max-w-full min-w-0 items-center gap-2 text-sm">
                <span className="sr-only">Таамаглалын арга</span>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as ForecastMethod | '')}
                  className="max-w-full min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm"
                >
                  <option value="">Автомат (хамгийн бага MAPE)</option>
                  {METHODS.map((m) => {
                    const r = model.ranking.find((x) => x.method === m);
                    return (
                      <option key={m} value={m}>
                        {FORECAST_METHOD_LABEL[m]}
                        {r?.mape != null ? ` — ${fmtPct(r.mape * 100)}` : ' — тооцох боломжгүй'}
                      </option>
                    );
                  })}
                </select>
              </label>
            }
          >
            <MonthlyForecastChart data={model.rows} />
            <p className="mt-3 text-xs text-muted">
              MAPE — сүүлийн 6 сар бүрийг түүнээс өмнөх өгөгдлөөр таамаглаж, бодит утгатай харьцуулсан дундаж алдаа.
              Итгэлийн муж = таамаг ± MAPE × таамаг.
            </p>
          </Card>
        </div>
      )}

      {!daily.error && <SdgSection />}
    </>
  );
}
