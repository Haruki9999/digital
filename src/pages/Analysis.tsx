import { useMemo, type ReactNode } from 'react';
import { Card } from '../components/Card';
import { DataToolbar } from '../components/DataToolbar';
import { shortName } from '../components/DataToolbar';
import { ErrorState } from '../components/ErrorState';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton, Skeleton } from '../components/Skeleton';
import { HBarChart, type BarRow } from '../components/charts/HBarChart';
import { Heatmap } from '../components/charts/Heatmap';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { byBuilding, useBuildings, useDailyUsage, useHourlyUsage } from '../hooks/useData';
import { dateLabel, fmtKwh, fmtNum, fmtPct, WEEKDAYS_MN } from '../lib/format';
import {
  detectAnomalies,
  hourWeekdayMatrix,
  loadProfile,
  mean,
  totalsByBuilding,
  totalsByDay,
  totalsByFloor,
} from '../lib/stats';
import { addDays, dayKey } from '../lib/time';

const HEATMAP_WEEKS = 8;

/** Floor "0" = rooms without a numbered floor (e.g. the reading hall). */
const floorLabel = (key: string) => (key === '0' ? 'Бусад өрөө' : `${key}-р давхар`);

export default function Analysis() {
  const { buildingId } = useDataVersion();
  const { config } = useSettings();
  const hourly = useHourlyUsage(HEATMAP_WEEKS);
  const daily = useDailyUsage();
  const buildings = useBuildings();
  const nameOf = (id: string) => buildings.data?.find((b) => b.id === id)?.name ?? id;

  const hourModel = useMemo(() => {
    if (!hourly.data) return null;
    const recs = byBuilding(hourly.data, buildingId);
    const matrix = hourWeekdayMatrix(recs);
    const profile = loadProfile(recs, config.workStartHour, config.workEndHour);
    const workAvg = mean(matrix.slice(0, 5).flatMap((r) => r.slice(9, 17)));
    const nightAvg = mean(matrix.slice(0, 5).flatMap((r) => r.slice(1, 5)));
    const sundayAvg = mean(matrix[6]);
    return { matrix, profile, workAvg, nightAvg, sundayAvg };
  }, [hourly.data, buildingId, config.workStartHour, config.workEndHour]);

  const dayModel = useMemo(() => {
    if (!daily.data || !buildings.data) return null;
    // Compare the last 30 complete days.
    const to = dayKey(new Date());
    const from = dayKey(addDays(new Date(), -30));
    const last30 = daily.data.filter((r) => {
      const k = dayKey(new Date(r.timestamp));
      return k >= from && k < to;
    });
    const pcs = new Map(buildings.data.map((b) => [b.id, b.computerCount]));
    const buildingRows: BarRow[] = totalsByBuilding(last30).map((t) => ({
      label: shortName(nameOf(t.key)),
      kwh: t.kwh,
      note: pcs.get(t.key) ? `${fmtNum(t.kwh / pcs.get(t.key)!, 1)} кВт·ц` : undefined,
      highlight: t.key === buildingId,
    }));

    const floorScope = byBuilding(last30, buildingId);
    const hasFloors = floorScope.some((r) => r.floor !== undefined);
    const floorRows: BarRow[] = hasFloors
      ? buildingId
        ? totalsByFloor(floorScope).map((t) => ({ label: floorLabel(t.key), kwh: t.kwh }))
        : buildings.data.flatMap((b) =>
            totalsByFloor(byBuilding(last30, b.id)).map((t) => ({ label: `${b.name.replace(/^Хичээлийн\s+/, '')} · ${floorLabel(t.key)}`, kwh: t.kwh })),
          )
      : [];

    // Anomalies are detected per building so a spike in one building is not hidden by the others.
    const ids = buildingId ? [buildingId] : buildings.data.map((b) => b.id);
    const anomalies = ids
      .flatMap((id) => detectAnomalies(totalsByDay(byBuilding(daily.data, id))).map((a) => ({ ...a, buildingId: id })))
      .sort((a, b) => (a.key < b.key ? 1 : -1));
    return { buildingRows, floorRows, anomalies };
  }, [daily.data, buildings.data, buildingId]);

  const error = hourly.error ?? daily.error ?? buildings.error;
  const retry = () => {
    hourly.retry();
    daily.retry();
    buildings.retry();
  };

  return (
    <>
      <PageHeader
        icon="analysis"
        title="Хэрэглээний шинжилгээ"
        intro="Хэзээ, хаана, хэр их эрчим хүч зарцуулж байгаа: цаг×гараг, суурь ачаалал, барилга, давхар, хэвийн бус өдрүүд."
      >
        <DataToolbar />
      </PageHeader>

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : !hourModel && !dayModel ? (
        <PageSkeleton />
      ) : (
        <div className={`space-y-4 transition-opacity ${hourly.loading || daily.loading ? 'opacity-60' : ''}`}>
          <Card
            icon="grid"
            title="Цаг × гарагаар дундаж хэрэглээ"
            subtitle={`Сүүлийн ${HEATMAP_WEEKS} долоо хоног, 1 цагт ногдох кВт·ц. Шөнө болон амралтын өдөр ч хэрэглээ тэг болдоггүй.`}
          >
            {hourModel ? (
              <>
                <Heatmap matrix={hourModel.matrix} />
                <div className="mt-6 grid gap-6 border-t border-line pt-5 sm:grid-cols-2">
                  <Insight figure={fmtPct((hourModel.nightAvg / hourModel.workAvg) * 100, 0)}>
                    Ажлын өдрийн шөнө (01–05 цаг) хэрэглээ ажлын цагийн хэрэглээний ийм хувьтай тэнцэж байна. Хүнгүй
                    байранд компьютер, гэрэл асаалттай үлддэг.
                  </Insight>
                  <Insight figure={`${fmtKwh(hourModel.sundayAvg, 1)}/цаг`}>
                    {WEEKDAYS_MN[6]} гарагт цаг тутамд дунджаар зарцуулдаг. Хичээлгүй өдөр ч суурь ачаалал зогсдоггүй.
                  </Insight>
                </div>
              </>
            ) : (
              <Skeleton className="h-64" />
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card icon="gauge" iconTone="warn" title="Суурь ба оргил ачаалал" subtitle={`Сүүлийн ${HEATMAP_WEEKS} долоо хоног`}>
              {hourModel ? <LoadCard {...hourModel.profile} /> : <Skeleton className="h-40" />}
            </Card>

            <Card icon="building" title="Барилгуудын харьцуулалт" subtitle="Сүүлийн 30 хоногийн нийт хэрэглээ, кВт·ц">
              {dayModel ? (
                <HBarChart data={dayModel.buildingRows} ariaLabel="Барилга тус бүрийн 30 хоногийн хэрэглээ" />
              ) : (
                <Skeleton className="h-40" />
              )}
            </Card>
          </div>

          {dayModel && dayModel.floorRows.length > 0 && (
            <Card
              icon="layers"
              title="Давхраар"
              subtitle={`${buildingId ? nameOf(buildingId) : 'Бүх барилга'} · сүүлийн 30 хоногийн нийт хэрэглээ, кВт·ц`}
            >
              <HBarChart data={dayModel.floorRows} ariaLabel="Давхар тус бүрийн 30 хоногийн хэрэглээ" labelWidth={buildingId ? 100 : 190} />
            </Card>
          )}

          <Card
            icon="alert"
            iconTone="bad"
            title="Хэвийн бус өдрүүд"
            subtitle="Хэрэглээ нь ойролцоох ижил төрлийн өдрүүдийн дундаж + 2σ-с давсан өдрүүд (барилга тус бүрээр)"
          >
            {!dayModel ? (
              <Skeleton className="h-24" />
            ) : dayModel.anomalies.length === 0 ? (
              <p className="text-sm text-muted">Хэвийн бус өдөр илрээгүй.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="tabular w-full text-sm">
                  <thead className="text-left text-muted">
                    <tr>
                      <th className="py-2.5 pr-3 font-medium">Огноо</th>
                      <th className="py-2.5 pr-3 font-medium">Барилга</th>
                      <th className="py-2.5 pr-3 text-right font-medium">Хэрэглээ</th>
                      <th className="py-2.5 pr-3 text-right font-medium">Хэвийн дундаж</th>
                      <th className="py-2.5 text-right font-medium">Зөрүү</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dayModel.anomalies.map((a) => (
                      <tr key={a.key + a.buildingId} className="border-t border-line">
                        <td className="py-2.5 pr-3">
                          {dateLabel(a.key)}{' '}
                          <span className="text-muted">({WEEKDAYS_MN[(new Date(`${a.key}T00:00:00`).getDay() + 6) % 7]})</span>
                        </td>
                        <td className="py-2.5 pr-3">{nameOf(a.buildingId)}</td>
                        <td className="py-2.5 pr-3 text-right font-medium">{fmtKwh(a.kwh)}</td>
                        <td className="py-2.5 pr-3 text-right text-muted">{fmtKwh(a.expected)}</td>
                        <td className="py-2.5 text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-bad-soft px-2 py-0.5 text-xs font-medium text-bad-ink">
                            <Icon name="up" size={12} />+{fmtPct(((a.kwh - a.expected) / a.expected) * 100, 0)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

function Insight({ figure, children }: { figure: string; children: ReactNode }) {
  return (
    <div className="flex gap-4">
      <p className="figure min-w-24 shrink-0 text-2xl font-semibold whitespace-nowrap text-warn-ink">{figure}</p>
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}

function LoadCard({ baseKw, peakKw, baseShare, offHoursShare }: { baseKw: number; peakKw: number; baseShare: number; offHoursShare: number }) {
  const ratio = peakKw ? baseKw / peakKw : 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-sm text-muted">Суурь ачаалал (шөнө)</p>
          <p className="figure mt-1 text-2xl font-semibold">{fmtNum(baseKw, 1)} кВт</p>
        </div>
        <div>
          <p className="text-sm text-muted">Оргил ачаалал (95%)</p>
          <p className="figure mt-1 text-2xl font-semibold">{fmtNum(peakKw, 1)} кВт</p>
        </div>
      </div>
      <div>
        {/* Meter: fill = base load, track = a lighter step of the same hue */}
        <div className="h-2 rounded-full bg-warn-soft" aria-hidden="true">
          <div className="h-full rounded-full bg-warn" style={{ width: `${ratio * 100}%` }} />
        </div>
        <p className="mt-1 text-sm text-muted">
          Суурь ачаалал оргилын <strong className="text-ink">{fmtPct(ratio * 100, 0)}</strong>
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
        <div>
          <dt className="text-muted">Тогтмол суурь ачааллын хувь</dt>
          <dd className="figure mt-1 text-lg font-semibold">{fmtPct(baseShare * 100, 0)}</dd>
        </div>
        <div>
          <dt className="text-muted">Ажлын бус цагт зарцуулсан</dt>
          <dd className="figure mt-1 text-lg font-semibold">{fmtPct(offHoursShare * 100, 0)}</dd>
        </div>
      </dl>
    </div>
  );
}
