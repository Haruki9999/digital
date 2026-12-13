import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../Card';
import { ErrorState } from '../ErrorState';
import { Icon } from '../Icon';
import { KpiCard } from '../KpiCard';
import { Notice } from '../Notice';
import { Segmented } from '../Segmented';
import { Skeleton } from '../Skeleton';
import { useSettings } from '../../context/SettingsContext';
import type { SensorFeed } from '../../hooks/useSensorFeed';
import { LiveChip } from './LiveChip';
import { savedCo2, savedMnt } from '../../lib/calc';
import { twin } from '../../lib/twin';
import { dateLabel, fmtCo2, fmtDateTime, fmtMnt, fmtNum } from '../../lib/format';
import {
  dayRange,
  daysWithData,
  fmtDuration,
  groupSeries,
  lightKwh,
  liveState,
  MAX_GAP_MS,
  onTime,
  toSegments,
  transitions,
  unionOn,
  type LiveState,
  type Segment,
} from '../../lib/sensor';

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/** Live light-sensor tab of the Digital twin page. Data comes from the page's shared feed. */
export function SensorsPanel({ feed, buildingId }: { feed: SensorFeed; buildingId: string }) {
  const { config } = useSettings();
  const [day, setDay] = useState('');
  const q = feed;

  const model = useMemo(() => {
    if (!q.data) return null;
    const now = Date.now();
    const series = groupSeries(q.data).filter((s) => !buildingId || `b${s.building}` === buildingId);
    const days = daysWithData(series);
    const selected = days.includes(day) ? day : days[0];
    if (!selected) return { empty: true as const, count: q.data.length };
    const [from, to] = dayRange(selected);

    // Light power per sensor: the twin's lights × 15 W shared by the room's sensors;
    // the Settings value when the twin has no light count for the room.
    const sensorsPerRoom = new Map<string, number>();
    for (const s of series) sensorsPerRoom.set(`${s.building}|${s.room}`, (sensorsPerRoom.get(`${s.building}|${s.room}`) ?? 0) + 1);
    const wattsFor = (building: string, room: string) => {
      const tr = twin.rooms.find((r) => r.building === building && r.room === room);
      if (tr && tr.lights > 0) {
        return { watts: (tr.lights * twin.meta.lightWattageW) / (sensorsPerRoom.get(`${building}|${room}`) ?? 1), fromTwin: true, lights: tr.lights };
      }
      return { watts: config.lightWattsPerSensor, fromTwin: false, lights: null };
    };

    const sensors = series.map((s) => {
      const segs = toSegments(s.points, now);
      return {
        ...s,
        segs,
        power: wattsFor(s.building, s.room),
        live: liveState(s.points, now),
        time: onTime(segs, from, to, config.workStartHour, config.workEndHour),
      };
    });

    // Rooms: a room's light is "on" when any of its sensors is on.
    const roomMap = new Map<string, typeof sensors>();
    for (const s of sensors) {
      const k = `${s.building}|${s.room}`;
      roomMap.set(k, [...(roomMap.get(k) ?? []), s]);
    }
    const rooms = [...roomMap.entries()].map(([key, list]) => {
      const states = list.map((s) => s.live.state);
      const state: LiveState = states.includes('on') ? 'on' : states.every((x) => x === 'stale') ? 'stale' : 'off';
      const last = Math.max(...list.map((s) => s.live.last ?? 0));
      const union = onTime(
        unionOn(list.map((s) => s.segs)),
        from,
        to,
        config.workStartHour,
        config.workEndHour,
      );
      const kwh = list.reduce((sum, s) => sum + lightKwh(s.time.total, s.power.watts), 0);
      const roomWatts = list.reduce((sum, s) => sum + s.power.watts, 0);
      return { key, building: list[0].building, room: list[0].room, sensors: list, state, last, union, kwh, roomWatts, power: list[0].power };
    });

    const kwh = rooms.reduce((s, r) => s + r.kwh, 0);
    const onSec = rooms.reduce((s, r) => s + r.union.total, 0);
    const afterSec = rooms.reduce((s, r) => s + r.union.afterHours, 0);

    // Timeline window: whole hours around the first/last sample of the day.
    const dayPts = sensors.flatMap((s) => s.points.filter((p) => p.t >= from && p.t < to).map((p) => p.t));
    const first = Math.min(...dayPts);
    const lastPt = Math.max(...dayPts);
    const hour = 3600e3;
    const winStart = Math.max(from, Math.floor((first - from) / hour) * hour + from);
    const winEnd = Math.min(to, Math.ceil((lastPt - from) / hour) * hour + from || winStart + hour);

    const events = sensors
      .flatMap((s) =>
        transitions(s.points)
          .filter((p) => p.t >= from && p.t < to)
          .map((p) => ({ ...p, sensor: s.sensor, room: `${s.building}/${s.room}` })),
      )
      .sort((a, b) => b.t - a.t);

    return {
      empty: false as const,
      count: q.data.length,
      days,
      selected,
      rooms,
      sensors,
      kwh,
      onSec,
      afterSec,
      win: [winStart, Math.max(winEnd, winStart + hour)] as [number, number],
      events,
    };
  }, [q.data, day, buildingId, config.lightWattsPerSensor, config.workStartHour, config.workEndHour]);

  return (
    <>
      {!feed.enabled ? (
        <Card icon="wifi" iconTone="warn" title="Мэдрэгчийн API тохируулаагүй">
          <p className="text-sm text-muted">
            Төслийн үндсэн хавтаст <code className="text-ink">.env</code> файлд{' '}
            <code className="text-ink">VITE_SENSOR_API_URL=http://…</code> гэж бичээд <code className="text-ink">npm run dev</code>
            -ийг дахин эхлүүлнэ үү.
          </p>
        </Card>
      ) : q.error && !q.data ? (
        <ErrorState error={q.error} onRetry={feed.refresh} />
      ) : !model ? (
        <Skeleton className="h-96" />
      ) : model.empty ? (
        <Card>
          <p className="text-sm text-muted">
            {buildingId ? 'Энэ байранд мэдрэгч суурилуулаагүй байна.' : 'Мэдрэгчээс өгөгдөл ирээгүй байна.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Өдөр"
              value={model.selected}
              onChange={setDay}
              options={model.days.slice(0, 7).map((d) => ({ value: d, label: dateLabel(d).slice(5) }))}
            />
            <span className="flex items-center gap-1 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-good" aria-hidden="true" />
              <span>
                {fmtNum(model.count)} бичлэг · {model.sensors.length} мэдрэгч · 5 мин тутам шинэчилнэ · Сүүлд{' '}
                <span className="tabular text-ink">{feed.fetchedAt ? fmtDateTime(feed.fetchedAt) : '—'}</span>
              </span>
              <button
                onClick={feed.refresh}
                className="rounded-md p-1.5 hover:bg-surface-2 hover:text-ink"
                aria-label="Мэдрэгчийн өгөгдлийг дахин татах"
                title="Мэдрэгчийн өгөгдлийг дахин татах"
              >
                <Icon name="refresh" size={15} className={q.loading ? 'opacity-40' : ''} />
              </button>
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard icon="bulb" tone="warn" label="Гэрэл асаалттай байсан" value={fmtDuration(model.onSec)} sub={dateLabel(model.selected)} />
            <KpiCard
              icon="clock"
              tone="warn"
              label="Ажлын бус цагт асаалттай"
              value={<span className={model.afterSec > 0 ? 'text-warn-ink' : ''}>{fmtDuration(model.afterSec)}</span>}
              sub={`ажлын өдөр ${pad(config.workStartHour)}:00–${pad(config.workEndHour)}:00-оос гадуур`}
            />
            <KpiCard icon="bolt" label="Тооцоолсон хэрэглээ" value={`${fmtNum(model.kwh, 3)} кВт·ц`} sub="асаалттай цаг × гэрлийн чадал" />
            <KpiCard
              icon="coin"
              label="Зардал"
              value={fmtMnt(savedMnt(model.kwh, config.tariffMntPerKwh))}
              sub={fmtCo2(savedCo2(model.kwh, config.emissionFactorKgPerKwh), 2)}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {model.rooms.map((r) => (
              <Card key={r.key}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-muted">{r.building}-р байр</p>
                    <h2 className="text-xl font-semibold">{r.room} тоот</h2>
                  </div>
                  <LiveChip state={r.state} />
                </div>
                <p className="mt-2 text-xs text-muted">
                  Сүүлийн бичлэг: <span className="tabular">{r.last ? fmtDateTime(new Date(r.last)) : '—'}</span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  Гэрлийн чадал: <span className="tabular text-ink">{fmtNum(r.roomWatts)} Вт</span>{' '}
                  {r.power.fromTwin
                    ? `(дижитал ихэр: ${r.power.lights} чийдэн × ${fmtNum(twin.meta.lightWattageW)} Вт)`
                    : '(дижитал ихэрт гэрлийн тоо байхгүй — Тохиргооны утга)'}
                </p>
                <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
                  {r.sensors.map((s) => (
                    <li key={s.key} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="font-mono text-xs">{s.sensor}</span>
                      <span className="text-muted">
                        {fmtDuration(s.time.total)} · <span className="tabular">{fmtNum(lightKwh(s.time.total, s.power.watts), 3)} кВт·ц</span>
                      </span>
                      <LiveChip state={s.live.state} small />
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>

          <Card icon="clock" title="Асаалт, унтраалтын цагийн шугам" subtitle={`${dateLabel(model.selected)} · мэдрэгч тус бүрээр`}>
            <Timeline sensors={model.sensors} win={model.win} />
          </Card>

          <Card
            icon="log"
            title="Асаасан, унтраасан үйлдлүүд"
            subtitle={`${dateLabel(model.selected)} · ${model.events.length} өөрчлөлт`}
          >
            {model.events.length === 0 ? (
              <p className="text-sm text-muted">Энэ өдөр төлөв өөрчлөгдөөгүй.</p>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                <table className="tabular w-full text-sm">
                  <thead className="sticky top-0 bg-surface text-left text-muted">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Цаг</th>
                      <th className="py-2 pr-3 font-medium">Өрөө</th>
                      <th className="py-2 pr-3 font-medium">Мэдрэгч</th>
                      <th className="py-2 text-right font-medium">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.events.map((e, i) => (
                      <tr key={`${e.sensor}${e.t}${i}`} className="border-t border-line">
                        <td className="py-2 pr-3">{clock(e.t)}</td>
                        <td className="py-2 pr-3">{e.room}</td>
                        <td className="py-2 pr-3 font-mono text-xs">{e.sensor}</td>
                        <td className="py-2 text-right">
                          {e.on ? (
                            <span className="inline-flex items-center gap-1 text-warn-ink">
                              <Icon name="bulb" size={14} /> Асаасан
                            </span>
                          ) : (
                            <span className="text-muted">Унтраасан</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Notice>
            Хэрэглээ = <strong className="text-ink">асаалттай хугацаа × гэрлийн чадал</strong>. Чадлыг дижитал ихрийн
            чийдэнгийн тооноос, байхгүй бол{' '}
            <Link to="/settings" className="text-ink underline underline-offset-2">
              Тохиргооны
            </Link>{' '}
            утгаас авна. {MAX_GAP_MS / 1000} секундээс урт тасалдлыг «мэдээлэлгүй» гэж тооцно.
          </Notice>
        </div>
      )}
    </>
  );
}

function Timeline({
  sensors,
  win,
}: {
  sensors: { key: string; building: string; room: string; sensor: string; segs: Segment[] }[];
  win: [number, number];
}) {
  const [a, b] = win;
  const span = b - a;
  const hours: number[] = [];
  for (let t = a; t <= b; t += 3600e3) hours.push(t);
  const pct = (t: number) => ((t - a) / span) * 100;

  return (
    <div>
      <div className="space-y-3">
        {sensors.map((s) => (
          <div key={s.key} className="grid grid-cols-[88px_1fr] items-center gap-3">
            <span className="truncate font-mono text-xs text-muted" title={`${s.building}/${s.room} · ${s.sensor}`}>
              {s.sensor}
            </span>
            {/* Empty track = no data (no texture by default) */}
            <div className="relative h-6 overflow-hidden rounded-md bg-surface ring-1 ring-line ring-inset">
              {s.segs
                .filter((g) => g.end > a && g.start < b)
                .map((g) => {
                  const left = pct(Math.max(g.start, a));
                  const width = Math.max(0.3, pct(Math.min(g.end, b)) - left);
                  return (
                    <div
                      key={g.start}
                      className={`absolute inset-y-0 ${g.on ? 'bg-warn' : 'bg-surface-2'}`}
                      style={{ left: `${left}%`, width: `${width}%` }}
                      title={`${clock(g.start)}–${clock(g.end)} · ${g.on ? 'Асаалттай' : 'Унтраалттай'}`}
                    />
                  );
                })}
            </div>
          </div>
        ))}
      </div>
      <div className="relative mt-2 ml-[100px] h-4 text-xs text-muted">
        {hours.map((t) => (
          <span key={t} className="tabular absolute -translate-x-1/2" style={{ left: `${pct(t)}%` }}>
            {pad(new Date(t).getHours())}:00
          </span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-4 rounded-sm bg-warn" aria-hidden="true" /> Асаалттай
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-4 rounded-sm bg-surface-2 ring-1 ring-line" aria-hidden="true" /> Унтраалттай
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-3 w-4 rounded-sm bg-surface ring-1 ring-line"
            aria-hidden="true"
          />{' '}
          Мэдээлэлгүй
        </span>
      </div>
    </div>
  );
}
