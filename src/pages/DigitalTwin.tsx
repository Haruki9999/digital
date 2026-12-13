import { useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { shortName } from '../components/DataToolbar';
import { IconTile, type IconName, type IconTone } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Segmented } from '../components/Segmented';
import { Tabs, type TabDef } from '../components/Tabs';
import { ControlPanel } from '../components/twin/ControlPanel';
import { RoomsPanel } from '../components/twin/RoomsPanel';
import { SensorsPanel } from '../components/twin/SensorsPanel';
import { hasControlApi } from '../api/client';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { useSensorFeed } from '../hooks/useSensorFeed';
import { savedCo2, savedMnt } from '../lib/calc';
import { fmtKwh, fmtMnt, fmtNum } from '../lib/format';
import { groupSeries, roomLiveStates } from '../lib/sensor';
import { BUILDING_NAMES, sumRooms, twin } from '../lib/twin';

type Tab = 'rooms' | 'sensors' | 'control';
const TAB_IDS: Tab[] = ['rooms', 'sensors', 'control'];

/**
 * Digital twin: one page for the building model (rooms), live light sensors
 * and the planned PC control. The active tab is kept in the URL (?tab=…).
 */
export default function DigitalTwin() {
  const { config } = useSettings();
  const { buildingId, setBuildingId } = useDataVersion();
  const [params, setParams] = useSearchParams();
  const tab: Tab = TAB_IDS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'rooms';
  const setTab = (t: Tab) => setParams(t === 'rooms' ? {} : { tab: t }, { replace: true });

  const feed = useSensorFeed();

  const rooms = useMemo(
    () => (buildingId ? twin.rooms.filter((r) => r.buildingId === buildingId) : twin.rooms),
    [buildingId],
  );
  const totals = useMemo(() => sumRooms(rooms), [rooms]);

  const live = useMemo(() => {
    if (!feed.data) return new Map();
    const all = roomLiveStates(groupSeries(feed.data), Date.now());
    return new Map([...all].filter(([id]) => !buildingId || `b${id.split('-')[0]}` === buildingId));
  }, [feed.data, buildingId]);
  const liveOn = [...live.values()].filter((s) => s === 'on').length;
  const liveStale = [...live.values()].every((s) => s === 'stale');

  const tabs: TabDef<Tab>[] = [
    { id: 'rooms', label: 'Өрөөнүүд', icon: 'building', badge: <Count>{totals.rooms}</Count> },
    { id: 'sensors', label: 'Мэдрэгч', icon: 'bulb', badge: live.size > 0 ? <Count>{live.size}</Count> : undefined },
    { id: 'control', label: 'Удирдлага', icon: 'power' },
  ];

  const buildingIds = [...new Set(twin.rooms.map((r) => r.buildingId))].sort();

  return (
    <>
      <PageHeader
        icon="building"
        title="Хяналт ба удирдлага"
        intro="Дижитал ихэр: өрөө бүрийн тоног төхөөрөмж, гэрлийн мэдрэгчийн бодит өгөгдөл, компьютер унтраах/асаах."
      >
        <Segmented
          label="Барилга"
          value={buildingId}
          onChange={setBuildingId}
          options={[
            { value: '', label: 'Бүгд' },
            ...buildingIds.map((id) => ({ value: id, label: shortName(BUILDING_NAMES[id] ?? id) })),
          ]}
        />
      </PageHeader>

      {/* Always-visible summary strip */}
      <div className="card mb-6 grid grid-cols-2 gap-px overflow-hidden bg-line! lg:grid-cols-4">
        <Stat icon="gauge" label="Нийт чадал" value={`${fmtNum(totals.powerKw, 1)} кВт`} sub={`${totals.rooms} өрөө · ${fmtNum(totals.pcs)} компьютер`} />
        <Stat
          icon="bolt"
          label="Сарын хэрэглээ"
          value={fmtKwh(totals.monthlyKwh)}
          sub={`${fmtMnt(savedMnt(totals.monthlyKwh, config.tariffMntPerKwh))} · ${fmtNum(
            savedCo2(totals.monthlyKwh, config.emissionFactorKgPerKwh) / 1000,
            1,
          )} т CO₂`}
        />
        <Stat
          icon="bulb"
          tone="warn"
          label="Мэдрэгч"
          value={
            !feed.enabled
              ? 'Тохируулаагүй'
              : live.size === 0
                ? feed.loading
                  ? '…'
                  : 'Мэдрэгчгүй'
                : liveStale
                  ? 'Мэдээлэл ирэхгүй'
                  : `${liveOn} / ${live.size} асаалттай`
          }
          sub={live.size > 0 ? `${live.size} өрөөнд суурилуулсан` : undefined}
          onClick={() => setTab('sensors')}
        />
        <Stat
          icon="power"
          tone={hasControlApi ? 'good' : 'neutral'}
          label="Компьютерын удирдлага"
          value={hasControlApi ? 'Холбогдсон' : 'Скрипт холбогдоогүй'}
          sub="унтраах / асаах"
          onClick={() => setTab('control')}
        />
      </div>

      <Tabs label="Дижитал ихрийн хэсгүүд" tabs={tabs} value={tab} onChange={setTab} />

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-5">
        {tab === 'rooms' && <RoomsPanel rooms={rooms} live={live} onShowSensors={() => setTab('sensors')} />}
        {tab === 'sensors' && <SensorsPanel feed={feed} buildingId={buildingId} />}
        {tab === 'control' && <ControlPanel rooms={rooms} />}
      </div>
    </>
  );
}

function Stat({
  icon,
  tone = 'accent',
  label,
  value,
  sub,
  onClick,
}: {
  icon: IconName;
  tone?: IconTone;
  label: string;
  value: string;
  sub?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted">{label}</span>
        <IconTile name={icon} tone={tone} size="sm" />
      </span>
      <span className="figure mt-1.5 block text-xl font-semibold">{value}</span>
      {sub && <span className="mt-1 block text-xs text-muted">{sub}</span>}
    </>
  );
  return onClick ? (
    <button onClick={onClick} className="bg-surface p-4 text-left hover:bg-surface-2 sm:p-5">
      {body}
    </button>
  ) : (
    <div className="bg-surface p-4 sm:p-5">{body}</div>
  );
}

function Count({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-xs font-normal text-muted">{children}</span>;
}
