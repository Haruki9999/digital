// Simulated history built only on the digital twin (src/lib/twin.ts) – no
// invented trends, anomalies or random noise.
//
// For every room of the twin we generate hourly kWh for the last 18 calendar months:
//
//   kWh(t) = room_power_kw × (base + (1 − base) × occupancy(t))
//
// - room_power_kw: from the twin (PCs + projectors + lights).
// - base: share of equipment left on when nobody is there, calibrated so a normal
//   week averages the twin's measured lights-on hours per day → a teaching week
//   gives exactly the twin's daily_kwh.
// - occupancy: weekday timetable × academic calendar (breaks).
// Used until the real meter API (VITE_API_URL) is available.

import type { Building, Granularity, UsageQuery, UsageRecord } from './types';
import { BASE_SHARE, calendarFactor, hourOccupancy } from '../lib/simulation';
import { BUILDING_NAMES, twin } from '../lib/twin';
import { addMonths, startOfHour, startOfMonth, toLocalIso } from '../lib/time';

interface Series {
  hours: number;
  stamps: Date[];
  rooms: { buildingId: string; floor: number | null; roomId: string; kwh: Float32Array }[];
}

let cache: Series | null = null;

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

  // Share of each room's power in use, per hour (same for every room).
  const shape = new Float32Array(stamps.length);
  stamps.forEach((d, i) => {
    const occ = hourOccupancy((d.getDay() + 6) % 7, d.getHours()) * calendarFactor(d);
    shape[i] = BASE_SHARE + (1 - BASE_SHARE) * occ;
  });

  const rooms: Series['rooms'] = twin.rooms.map((room) => {
    const arr = new Float32Array(stamps.length);
    for (let i = 0; i < stamps.length; i++) arr[i] = room.powerKw * shape[i];
    return { buildingId: room.buildingId, floor: room.floor, roomId: room.room, kwh: arr };
  });

  cache = { hours: stamps.length, stamps, rooms };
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
