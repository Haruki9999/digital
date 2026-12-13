// Simulated history built on the digital twin (src/lib/twin.ts).
//
// For every room of the twin we generate hourly kWh for the last 18 calendar months:
//
//   kWh(t) = room_power_kw × shape(t) × season(t) × trend(t) × noise
//   shape  = base + (1 − base) × occupancy(t)
//
// `base` is the share of the room's equipment that stays on when nobody is
// there. It is calibrated so that an ordinary December teaching week averages
// the twin's measured lights-on hours per day (avg_lights_on_hours_per_day) –
// i.e. this month's simulated consumption ≈ the twin's daily_kwh.
// Weekends, holidays, seasons and per-building trends add realistic variation.

import type { Building, Granularity, UsageQuery, UsageRecord } from './types';
import { BUILDING_NAMES, twin } from '../lib/twin';
import { addMonths, startOfHour, startOfMonth, toLocalIso } from '../lib/time';

/** Yearly consumption trend per building, e.g. -0.07 = 7 % less each year. */
const TREND: Record<string, number> = { b7: -0.07, b8: 0.03 };

/** Small deterministic hash → [0, 1). Same input always gives the same value. */
function hash01(a: number, b: number): number {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = (h + Math.imul(b + 1, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Seasonal factor relative to December (the month the twin was measured). */
function seasonFactor(month0: number): number {
  const s = [1.25, 1.2, 1.1, 1.0, 0.95, 0.9, 0.85, 0.85, 0.95, 1.05, 1.15, 1.25][month0];
  return s / 1.25;
}

/** Occupancy multiplier for academic calendar breaks. */
function calendarFactor(d: Date): number {
  const m = d.getMonth();
  const day = d.getDate();
  if (m === 6 || m === 7) return 0.1; // summer break Jul–Aug
  if ((m === 0 && day >= 15) || (m === 1 && day <= 5)) return 0.2; // winter break
  if ((m === 11 && day >= 30) || (m === 0 && day <= 1)) return 0.1; // New Year
  if (m === 5 && day >= 20) return 0.5; // exam period
  return 1;
}

/** Occupancy by hour (0..1) for a normal teaching day. */
export function hourOccupancy(weekdayMon0: number, hour: number): number {
  if (weekdayMon0 === 6) return 0; // Sunday
  if (weekdayMon0 === 5) return hour >= 9 && hour < 14 ? 0.35 : 0; // Saturday
  if (hour >= 8 && hour < 18) return hour === 12 ? 0.75 : 0.95; // lunch dip
  if (hour === 7) return 0.25;
  if (hour >= 18 && hour < 21) return 0.4 - (hour - 18) * 0.1; // evening classes
  return 0;
}

/**
 * Share of equipment left on when the room is empty, so that a normal week
 * averages `targetHours` equivalent full-power hours per day.
 */
export function calibrateBase(targetHours: number): number {
  let occHours = 0;
  for (let w = 0; w < 7; w++) for (let h = 0; h < 24; h++) occHours += hourOccupancy(w, h);
  occHours /= 7;
  return Math.min(0.9, Math.max(0, (targetHours - occHours) / (24 - occHours)));
}

const BASE = calibrateBase(twin.meta.avgLightsOnHoursPerDay);

/** Anomaly days (days after series start): the whole building runs at `factor`. */
const ANOMALIES = [
  { dayOffset: 95, buildingId: 'b8', factor: 1.7 },
  { dayOffset: 260, buildingId: 'b7', factor: 1.8 },
  { dayOffset: 430, buildingId: 'b8', factor: 1.9 },
];

interface Series {
  start: Date;
  hours: number;
  stamps: Date[];
  rooms: { buildingId: string; floor: number | null; roomId: string; kwh: Float32Array }[];
}

let cache: Series | null = null;

function startOfDayMs(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Generate (once) the hourly series: start of month 17 months ago → current hour. */
function getSeries(): Series {
  if (cache) return cache;
  const now = new Date();
  const start = startOfMonth(addMonths(now, -17));
  const end = startOfHour(now);
  const stamps: Date[] = [];
  for (let t = new Date(start); t < end; t = new Date(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours() + 1)) {
    stamps.push(t);
  }
  const startDay = start.getTime();
  const nowMs = now.getTime();

  // Per-hour factors shared by all rooms.
  const occ = new Float32Array(stamps.length);
  const season = new Float32Array(stamps.length);
  const yearsFromNow = new Float32Array(stamps.length);
  const onBreak = new Uint8Array(stamps.length);
  const dayIdx = new Int32Array(stamps.length);
  stamps.forEach((d, i) => {
    const cal = calendarFactor(d);
    occ[i] = hourOccupancy((d.getDay() + 6) % 7, d.getHours()) * cal;
    season[i] = seasonFactor(d.getMonth());
    yearsFromNow[i] = (d.getTime() - nowMs) / (365 * 864e5);
    onBreak[i] = cal < 0.3 ? 1 : 0;
    dayIdx[i] = Math.floor((startOfDayMs(d) - startDay) / 864e5 + 0.5);
  });

  const rooms: Series['rooms'] = twin.rooms.map((room, ri) => {
    const arr = new Float32Array(stamps.length);
    const trendRate = TREND[room.buildingId] ?? 0;
    const anomalies = ANOMALIES.filter((a) => a.buildingId === room.buildingId);
    for (let i = 0; i < stamps.length; i++) {
      const base = BASE * (onBreak[i] ? 0.6 : 1);
      const shape = base + (1 - base) * occ[i];
      const trend = 1 + trendRate * yearsFromNow[i]; // = 1 today → matches the twin
      const noise = 0.92 + hash01(i, ri * 101 + 7) * 0.16; // ±8 %
      let kwh = room.powerKw * shape * season[i] * trend * noise;
      for (const a of anomalies) if (a.dayOffset === dayIdx[i]) kwh *= a.factor;
      arr[i] = kwh;
    }
    return { buildingId: room.buildingId, floor: room.floor, roomId: room.room, kwh: arr };
  });

  cache = { start, hours: stamps.length, stamps, rooms };
  return cache;
}

function bucketStart(d: Date, g: Granularity): Date {
  if (g === 'hour') return d;
  if (g === 'day') return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function mockBuildings(): Building[] {
  const pcs = new Map<string, number>();
  for (const r of twin.rooms) pcs.set(r.buildingId, (pcs.get(r.buildingId) ?? 0) + r.pcs);
  return [...pcs.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, computerCount]) => ({ id, name: BUILDING_NAMES[id] ?? id, computerCount }));
}

/** Aggregate the hourly series into buckets, one record per (bucket, room). */
export function mockUsage(q: UsageQuery): UsageRecord[] {
  const s = getSeries();
  const from = new Date(q.from).getTime();
  const to = new Date(q.to).getTime();
  const out: UsageRecord[] = [];
  for (const room of s.rooms) {
    if (q.buildingId && room.buildingId !== q.buildingId) continue;
    let curKey = -1;
    let cur: UsageRecord | null = null;
    for (let i = 0; i < s.hours; i++) {
      const d = s.stamps[i];
      const t = d.getTime();
      if (t < from || t >= to) continue;
      const bs = bucketStart(d, q.granularity).getTime();
      if (bs !== curKey) {
        if (cur) out.push(cur);
        curKey = bs;
        cur = { timestamp: toLocalIso(new Date(bs)), buildingId: room.buildingId, roomId: room.roomId, kwh: 0 };
        if (room.floor !== null) cur.floor = room.floor;
      }
      cur!.kwh += room.kwh[i];
    }
    if (cur) out.push(cur);
  }
  for (const r of out) r.kwh = Math.round(r.kwh * 100) / 100;
  return out;
}
