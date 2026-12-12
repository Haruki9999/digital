import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/Card';
import { DataToolbar } from '../components/DataToolbar';
import { Delta } from '../components/Delta';
import { ErrorState } from '../components/ErrorState';
import { KpiCard } from '../components/KpiCard';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/Skeleton';
import { MonthlyForecastChart, type ForecastRow } from '../components/charts/MonthlyForecastChart';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { byBuilding, useDailyUsage } from '../hooks/useData';
import { percentChange, savedCo2, savedMnt } from '../lib/calc';
import { forecast, METHODS, rankMethods, type ForecastMethod } from '../lib/forecast';
import { FORECAST_METHOD_LABEL, fmtCo2, fmtKwh, fmtMnt, fmtPct, monthLabel } from '../lib/format';
import { currentMonthKey, todayKey } from '../lib/period';
import { mean, sum, totalsByDay, totalsByMonth } from '../lib/stats';
import { addMonths, monthKey } from '../lib/time';

export default function Overview() {
  const { buildingId } = useDataVersion();
  const { config, isDefault } = useSettings();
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
      <PageHeader title="Нүүр" intro="Их сургуулийн барилгуудын цахилгааны хэрэглээний ерөнхий төлөв.">
        <DataToolbar />
      </PageHeader>

      {daily.error ? (
        <ErrorState error={daily.error} onRetry={daily.retry} />
      ) : !model ? (
        <PageSkeleton />
      ) : (
        <div className="space-y-4">
          {(isDefault('tariffMntPerKwh') || isDefault('emissionFactorKgPerKwh')) && (
            <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn-ink">
              ⚠ Тариф болон CO₂ коэффициент түр утгатай байна —{' '}
              <Link to="/settings" className="underline">
                Тохиргоо
              </Link>{' '}
              хэсэгт бодит утгыг оруулна уу.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label={`Энэ сар (1–${model.dom})`} value={fmtKwh(model.thisMonthKwh)} />
            <KpiCard label="Энэ сарын зардал" value={fmtMnt(savedMnt(model.thisMonthKwh, config.tariffMntPerKwh))} />
            <KpiCard
              label="Өмнөх сартай харьцуулахад"
              value={<Delta pct={model.change} />}
              sub={<span className="text-muted">өмнөх сарын мөн үетэй</span>}
              tone={model.change === null ? 'neutral' : model.change > 0 ? 'bad' : 'good'}
            />
            <KpiCard label="Сарын дундаж (12 сар)" value={fmtKwh(model.avgMonthly)} />
            <KpiCard label="Энэ сарын CO₂" value={fmtCo2(savedCo2(model.thisMonthKwh, config.emissionFactorKgPerKwh))} />
            <KpiCard
              label={`Ирэх сарын таамаг`}
              value={model.fc.values[1] !== null ? fmtKwh(model.fc.values[1]!) : '—'}
              sub={<span className="text-muted">{monthLabel(model.nextKey)}</span>}
            />
          </div>

          <Card
            title="Сарын хэрэглээ ба таамаг"
            subtitle={
              <>
                Таамаглалын арга: <strong className="text-ink">{FORECAST_METHOD_LABEL[model.fc.method]}</strong>
                {model.fc.mape !== null && (
                  <>
                    {' '}
                    · сүүлийн 6 сарын MAPE: <strong className="text-ink">{fmtPct(model.fc.mape * 100)}</strong>
                  </>
                )}
              </>
            }
            actions={
              <label className="flex max-w-full min-w-0 items-center gap-2 text-sm">
                <span className="text-muted">Арга:</span>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as ForecastMethod | '')}
                  className="max-w-full min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5"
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
            <p className="mt-2 text-xs text-muted">
              MAPE — дундаж үнэмлэхүй хувийн алдаа: сүүлийн 6 сарыг өмнөх өгөгдлөөр нь таамаглаж бодит утгатай харьцуулсан.
              Итгэлийн муж = таамаг ± MAPE × таамаг.
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
