import { Fragment, useMemo, useState } from 'react';
import { Card } from '../Card';
import { Icon } from '../Icon';
import { useSettings } from '../../context/SettingsContext';
import { savedCo2, savedMnt } from '../../lib/calc';
import { fmtCo2, fmtKwh, fmtMnt, fmtNum, fmtPct } from '../../lib/format';
import type { LiveState } from '../../lib/sensor';
import { BUILDING_NAMES, floorLabel, groupByBuildingFloor, roomLabel, sumRooms, twin, type TwinRoom } from '../../lib/twin';
import { LiveChip } from './LiveChip';

type SortKey = 'monthlyKwh' | 'powerKw' | 'pcs' | 'lights' | 'projectors';

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'pcs', label: 'Компьютер' },
  { key: 'lights', label: 'Гэрэл' },
  { key: 'projectors', label: 'Проектор' },
  { key: 'powerKw', label: 'Чадал' },
  { key: 'monthlyKwh', label: 'Сард' },
];

/** "Өрөөнүүд" tab: equipment breakdown, model assumptions and the room table. */
export function RoomsPanel({
  rooms,
  live,
  onShowSensors,
}: {
  rooms: TwinRoom[];
  /** Live sensor state per room id ("8-201"). */
  live: Map<string, LiveState>;
  onShowSensors: () => void;
}) {
  const { config } = useSettings();
  const [sort, setSort] = useState<SortKey>('monthlyKwh');
  const t = useMemo(() => sumRooms(rooms), [rooms]);
  // Building → floor groups; rooms inside each floor follow the chosen sort column.
  const groups = useMemo(() => groupByBuildingFloor([...rooms].sort((a, b) => b[sort] - a[sort])), [rooms, sort]);
  const maxMonthly = Math.max(...rooms.map((r) => r.monthlyKwh), 1);

  const mnt = (kwh: number) => savedMnt(kwh, config.tariffMntPerKwh);
  const co2 = (kwh: number) => savedCo2(kwh, config.emissionFactorKgPerKwh);

  const parts = [
    { label: 'Компьютер', kw: t.pcKw, count: t.pcs },
    { label: 'Проектор, дэлгэц', kw: t.projectorKw, count: t.projectors },
    { label: 'Гэрэлтүүлэг', kw: t.lightKw, count: t.lights },
  ];

  return (
    <div className="space-y-4">
      <Card
        icon="grid"
        title="Өрөө бүрийн хэрэглээ"
        subtitle="Байр, давхраар бүлэглэв. Баганын нэр дээр дарж давхар доторх өрөөг эрэмбэлнэ. ₮ ба CO₂ нь сарын дүн."
      >
        <div className="-mx-1 overflow-x-auto">
          <table className="tabular w-full min-w-[780px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                <th className="px-1 py-2 font-medium">Өрөө</th>
                <th className="px-1 py-2 font-medium">Мэдрэгч</th>
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    className="px-1 py-2 text-right font-medium"
                    aria-sort={sort === c.key ? 'descending' : 'none'}
                  >
                    <button
                      onClick={() => setSort(c.key)}
                      className={`inline-flex items-center gap-1 hover:text-ink ${sort === c.key ? 'text-ink' : ''}`}
                    >
                      {c.label}
                      {sort === c.key && <Icon name="down" size={12} />}
                    </button>
                  </th>
                ))}
                <th className="px-1 py-2 text-right font-medium">₮</th>
                <th className="px-1 py-2 text-right font-medium">CO₂</th>
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.building}>
                <tr>
                  <th colSpan={9} scope="colgroup" className="px-1 pt-5 pb-2 text-left">
                    <span className="flex items-center gap-2.5">
                      <span className="brand-gradient grid h-7 w-7 place-items-center rounded-lg text-xs font-semibold text-white">
                        {g.building}
                      </span>
                      <span className="text-[15px] font-semibold">{BUILDING_NAMES[`b${g.building}`] ?? `${g.building}-р байр`}</span>
                      <span className="text-xs font-normal text-muted">
                        {g.rooms.length} өрөө · {fmtKwh(sumRooms(g.rooms).monthlyKwh)} / сар
                      </span>
                    </span>
                  </th>
                </tr>
                {g.floors.map((f) => (
                  <Fragment key={f.floor ?? 'other'}>
                    <tr className="bg-surface-2/70">
                      <th colSpan={9} scope="rowgroup" className="rounded-md px-2 py-1.5 text-left text-xs font-medium">
                        {floorLabel(f.floor)}
                        {f.floor !== null && <span className="font-normal text-muted"> · {f.floor}00-аад тоот</span>}
                        <span className="font-normal text-muted">
                          {' '}
                          · {f.rooms.length ? `${f.rooms.length} өрөө` : 'бүртгэлтэй өрөө алга'}
                        </span>
                      </th>
                    </tr>
                    {f.rooms.map((r) => {
                      const state = live.get(r.id);
                      return (
                        <tr key={r.id} className="border-b border-line last:border-0">
                          <td className="py-2.5 pr-1 pl-4">
                            <span className="font-medium">{roomLabel(r)}</span>
                            {r.isLab && <Tag>Лаб</Tag>}
                            {r.isLecture && <Tag>Лекц</Tag>}
                          </td>
                          <td className="px-1 py-2.5">
                            {state ? (
                              <button onClick={onShowSensors} title="Мэдрэгчийн дэлгэрэнгүй" className="hover:opacity-80">
                                <LiveChip state={state} small />
                              </button>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td className="px-1 py-2.5 text-right">{r.pcs || <span className="text-muted">—</span>}</td>
                          <td className="px-1 py-2.5 text-right">{r.lights || <span className="text-muted">—</span>}</td>
                          <td className="px-1 py-2.5 text-right">{r.projectors || <span className="text-muted">—</span>}</td>
                          <td className="px-1 py-2.5 text-right">{fmtNum(r.powerKw, 2)} кВт</td>
                          <td className="px-1 py-2.5 text-right">
                            <span className="inline-flex items-center justify-end gap-2">
                              <span className="hidden h-1.5 w-16 rounded-full bg-surface-2 sm:inline-block" aria-hidden="true">
                                <span
                                  className="block h-full rounded-full bg-accent"
                                  style={{ width: `${(r.monthlyKwh / maxMonthly) * 100}%` }}
                                />
                              </span>
                              {fmtKwh(r.monthlyKwh)}
                            </span>
                          </td>
                          <td className="px-1 py-2.5 text-right">{fmtMnt(mnt(r.monthlyKwh))}</td>
                          <td className="px-1 py-2.5 text-right">{fmtCo2(co2(r.monthlyKwh))}</td>
                        </tr>
                      );
                    })}
                  </Fragment>
                ))}
              </tbody>
            ))}
            <tfoot>
              <tr className="border-t-2 border-line font-semibold">
                <td className="px-1 py-2.5" colSpan={2}>
                  Нийт · {t.rooms} өрөө
                </td>
                <td className="px-1 py-2.5 text-right">{fmtNum(t.pcs)}</td>
                <td className="px-1 py-2.5 text-right">{fmtNum(t.lights)}</td>
                <td className="px-1 py-2.5 text-right">{fmtNum(t.projectors)}</td>
                <td className="px-1 py-2.5 text-right">{fmtNum(t.powerKw, 1)} кВт</td>
                <td className="px-1 py-2.5 text-right">{fmtKwh(t.monthlyKwh)}</td>
                <td className="px-1 py-2.5 text-right">{fmtMnt(mnt(t.monthlyKwh))}</td>
                <td className="px-1 py-2.5 text-right">{fmtCo2(co2(t.monthlyKwh))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card icon="monitor" title="Хэрэглээ тоног төхөөрөмжөөр" subtitle="Нийт чадалд эзлэх хувь">
          <ul className="space-y-4">
            {parts.map((p) => {
              const share = t.powerKw ? p.kw / t.powerKw : 0;
              return (
                <li key={p.label}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span>
                      {p.label} <span className="text-muted">· {fmtNum(p.count)} ш</span>
                    </span>
                    <span className="tabular">
                      <span className="font-semibold">{fmtPct(share * 100)}</span>{' '}
                      <span className="text-muted">({fmtNum(p.kw, 1)} кВт)</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-accent-soft" aria-hidden="true">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-sm text-muted">
            Хэрэглээний дийлэнхийг компьютер эзэлж байна. Иймээс компьютерыг цагт нь унтраах нь хамгийн их хэмнэлт
            өгнө.
          </p>
        </Card>

        <Card icon="book" iconTone="neutral" title="Загварын таамаглал">
          <dl className="space-y-2.5 text-sm">
            <Row label="Гэрэл асаалттай дундаж" value={`${fmtNum(twin.meta.avgLightsOnHoursPerDay, 2)} ц/өдөр`} />
            <Row label="Компьютер (Dell дундаж)" value={`${fmtNum(twin.meta.pcAvgWattageW)} Вт`} />
            <Row label="Проектор" value={`${fmtNum(twin.meta.projectorWattageW)} Вт`} />
            <Row label="Нэг чийдэн" value={`${fmtNum(twin.meta.lightWattageW)} Вт`} />
            <Row label="Тариф" value={`${fmtNum(config.tariffMntPerKwh, 2)} ₮/кВт·ц`} />
            <Row label="CO₂ коэффициент" value={`${fmtNum(config.emissionFactorKgPerKwh, 3)} кг/кВт·ц`} />
            <Row label="Сар / жил" value="30 / 365 өдөр" />
          </dl>
          <p className="mt-4 border-t border-line pt-4 text-xs text-muted">
            Өдрийн хэрэглээ = өрөөний чадал × гэрэл асаалттай дундаж цаг. Гэрлийн цагийг 207, 302 тоотын мэдрэгчийн
            өгөгдлөөс тооцсон.
          </p>
          <p className="mt-3 flex gap-2 text-xs text-muted">
            <span className="text-warn-ink">
              <Icon name="alert" size={14} />
            </span>
            <span>
              Компьютерын чадлыг тэжээлийн блокийн дээд хэмжээгээр (345 Вт) авсан тул бодит хэрэглээнээс өндөр гарах
              магадлалтай. Мөн гэрэл асаалттай бүх хугацаанд бүх төхөөрөмж ажиллана гэж үзсэн.
            </span>
          </p>
        </Card>
      </div>

      <p className="text-xs text-muted">
        Эх сурвалж: <code className="text-ink">simulation/building_8_equipments.csv</code>,{' '}
        <code className="text-ink">simulation/web_data/energy_dashboard_data.json</code>
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular font-medium">{value}</dd>
    </div>
  );
}

function Tag({ children }: { children: string }) {
  return <span className="ml-1.5 rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted">{children}</span>;
}
