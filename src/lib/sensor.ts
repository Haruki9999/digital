// Light-sensor analysis – pure functions (unit tested in sensor.test.ts).
//
// The sensor API (GET /sensor/get) returns samples like
//   { sensor_name, date: "2026-12-12", time: "16:32:37", building_num, room_num, isLightOn }
// taken every few seconds. A sample's state is assumed to hold until the next
// sample, but never longer than MAX_GAP (so a sensor that went offline is not
// counted as "on" for days).

import type { SensorReading } from '../api/types';
import { dayKey } from './time';

export const MAX_GAP_MS = 120_000;

export interface Point {
  t: number;
  on: boolean;
}

export interface Series {
  key: string;
  building: string;
  room: string;
  sensor: string;
  points: Point[];
}

export interface Segment {
  start: number;
  end: number;
  on: boolean;
}

/** Local time of a reading in ms, or NaN if malformed. */
export function readingTime(r: Pick<SensorReading, 'date' | 'time'>): number {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r.date?.trim() ?? '');
  const t = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/.exec(r.time?.trim() ?? '');
  if (!d || !t) return NaN;
  const ms = t[4] ? Number(t[4].padEnd(3, '0').slice(0, 3)) : 0;
  return new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2], t[3] ? +t[3] : 0, ms).getTime();
}

/** Group readings per (building, room, sensor), sorted by time. Malformed rows are dropped. */
export function groupSeries(readings: SensorReading[]): Series[] {
  const map = new Map<string, Series>();
  for (const r of readings) {
    const t = readingTime(r);
    if (!Number.isFinite(t) || typeof r.isLightOn !== 'boolean') continue;
    const key = `${r.building_num}|${r.room_num}|${r.sensor_name}`;
    let s = map.get(key);
    if (!s) {
      s = { key, building: r.building_num, room: r.room_num, sensor: r.sensor_name, points: [] };
      map.set(key, s);
    }
    s.points.push({ t, on: r.isLightOn });
  }
  const out = [...map.values()];
  for (const s of out) s.points.sort((a, b) => a.t - b.t);
  return out.sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
}

/** Turn samples into state segments. Gaps longer than `maxGap` become "no data". */
export function toSegments(points: Point[], now: number, maxGap = MAX_GAP_MS): Segment[] {
  const out: Segment[] = [];
  points.forEach((p, i) => {
    const next = points[i + 1]?.t;
    const end = Math.min(p.t + Math.min(next !== undefined ? next - p.t : maxGap, maxGap), Math.max(now, p.t));
    if (end <= p.t) return;
    const last = out[out.length - 1];
    if (last && last.on === p.on && last.end === p.t) last.end = end;
    else out.push({ start: p.t, end, on: p.on });
  });
  return out;
}

function isWorkTime(t: number, workStart: number, workEnd: number): boolean {
  const d = new Date(t);
  const weekday = (d.getDay() + 6) % 7; // Mon = 0
  const h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  return weekday < 5 && h >= workStart && h < workEnd;
}

/** Next time after t where work/non-work status can change (workStart, workEnd, midnight). */
function nextBoundary(t: number, workStart: number, workEnd: number): number {
  const d = new Date(t);
  const day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const candidates = [workStart, workEnd, 24].map((h) => day0 + h * 3600e3).filter((x) => x > t);
  return Math.min(...candidates);
}

export interface OnTime {
  /** Seconds the light was on within the range. */
  total: number;
  /** Of which outside working hours (weekday workStart–workEnd). */
  afterHours: number;
}

/** On-time within [from, to), split into working / after-hours time. */
export function onTime(segments: Segment[], from: number, to: number, workStart: number, workEnd: number): OnTime {
  let total = 0;
  let afterHours = 0;
  for (const s of segments) {
    if (!s.on) continue;
    let a = Math.max(s.start, from);
    const b = Math.min(s.end, to);
    while (a < b) {
      const stop = Math.min(b, nextBoundary(a, workStart, workEnd));
      const sec = (stop - a) / 1000;
      total += sec;
      if (!isWorkTime(a, workStart, workEnd)) afterHours += sec;
      a = stop;
    }
  }
  return { total, afterHours };
}

/** Union of the "on" periods of several sensors (e.g. all sensors in one room). */
export function unionOn(segmentLists: Segment[][]): Segment[] {
  const on = segmentLists.flat().filter((s) => s.on).sort((x, y) => x.start - y.start);
  const out: Segment[] = [];
  for (const s of on) {
    const last = out[out.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else out.push({ ...s });
  }
  return out;
}

/** kWh = on-hours × watts / 1000 */
export const lightKwh = (onSeconds: number, watts: number) => (onSeconds / 3600) * watts / 1000;

export type LiveState = 'on' | 'off' | 'stale';

/** Current state from the latest sample; 'stale' if it is older than maxGap. */
export function liveState(points: Point[], now: number, maxGap = MAX_GAP_MS): { state: LiveState; last: number | null } {
  const p = points[points.length - 1];
  if (!p) return { state: 'stale', last: null };
  if (now - p.t > maxGap) return { state: 'stale', last: p.t };
  return { state: p.on ? 'on' : 'off', last: p.t };
}

/**
 * Live state per room ("8-201" → 'on' | 'off' | 'stale').
 * A room is on when any of its sensors is on; stale when all sensors are stale.
 */
export function roomLiveStates(series: Series[], now: number, maxGap = MAX_GAP_MS): Map<string, LiveState> {
  const byRoom = new Map<string, LiveState[]>();
  for (const s of series) {
    const k = `${s.building}-${s.room}`;
    byRoom.set(k, [...(byRoom.get(k) ?? []), liveState(s.points, now, maxGap).state]);
  }
  const out = new Map<string, LiveState>();
  for (const [k, states] of byRoom) {
    out.set(k, states.includes('on') ? 'on' : states.every((x) => x === 'stale') ? 'stale' : 'off');
  }
  return out;
}

/** Moments where the state changed (first sample is not a change). */
export function transitions(points: Point[]): Point[] {
  return points.filter((p, i) => i > 0 && p.on !== points[i - 1].on);
}

/** Local day keys ("YYYY-MM-DD") that have at least one reading, newest first. */
export function daysWithData(series: Series[]): string[] {
  const set = new Set<string>();
  for (const s of series) for (const p of s.points) set.add(dayKey(new Date(p.t)));
  return [...set].sort().reverse();
}

/** [start, end) of a local day key in ms. */
export function dayRange(key: string): [number, number] {
  const [y, m, d] = key.split('-').map(Number);
  return [new Date(y, m - 1, d).getTime(), new Date(y, m - 1, d + 1).getTime()];
}

/** "1 ц 05 мин" / "12 мин" / "45 сек" */
export function fmtDuration(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${s} сек`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} ц ${String(m).padStart(2, '0')} мин` : `${m} мин`;
}
