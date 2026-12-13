// Mock data generator. Produces deterministic, realistic hourly consumption
// for the academic buildings no. 7 and 8 (per floor) over the last 18 calendar months.
//
// Model (per floor, per hour):
//   kW = baseLoad + occupancy × activeLoad, scaled by season, trend and noise
//   - baseLoad never drops to zero: it includes PCs left on overnight
//     (the waste this dashboard highlights), servers, emergency lighting.
//   - occupancy: weekdays 08–18 high, evenings partial, Saturday morning low,
//     Sunday ≈ 0; strongly reduced during summer break (Jul–Aug) and winter break.
//   - season: more lighting/heating aids in winter, less in early summer.
//   - 3 injected anomaly days (equipment left running / fault).

import type { Building, Granularity, UsageQuery, UsageRecord } from './types';
import { addMonths, startOfHour, startOfMonth, toLocalIso } from '../lib/time';

interface MockBuilding extends Building {
  floors: number;
  /** Yearly consumption trend, e.g. -0.06 = 6 % less each year. */
  trendPerYear: number;
  /** Non-PC base load per floor, kW */
  baseKw: number;
  /** Non-PC load per floor while occupied (lights, projectors, etc.), kW */
  activeKw: number;
}

const MOCK_BUILDINGS: MockBuilding[] = [
  // computerCount / floors are mock guesses – the real values come from GET /api/buildings.
  { id: 'b7', name: 'Хичээлийн 7-р байр', computerCount: 160, floors: 4, trendPerYear: -0.07, baseKw: 2.2, activeKw: 6 },
  { id: 'b8', name: 'Хичээлийн 8-р байр', computerCount: 96, floors: 3, trendPerYear: 0.03, baseKw: 1.8, activeKw: 5 },
];

const IDLE_PC_KW = 0.06; // PC left on, idle
const ACTIVE_PC_KW = 0.12; // PC in use
const SHARE_LEFT_ON = 0.35; // share of PCs that stay on overnight

/** Small deterministic hash → [0, 1). Same input always gives the same value. */
function hash01(a: number, b: number): number {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = (h + Math.imul(b + 1, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function seasonFactor(month0: number): number {
  // Jan..Dec – winter (dark, cold) is higher, early summer lower
  return [1.25, 1.2, 1.1, 1.0, 0.95, 0.9, 0.85, 0.85, 0.95, 1.05, 1.15, 1.25][month0];
}

/** Occupancy multiplier for academic calendar breaks. */
function calendarFactor(d: Date): number {
  const m = d.getMonth();
  const day = d.getDate();
  if (m === 6 || m === 7) return 0.1; // summer break Jul–Aug
  if ((m === 0 && day >= 15) || (m === 1 && day <= 5)) return 0.2; // winter break
  if ((m === 11 && day >= 30) || (m === 0 && day <= 1)) return 0.1; // New Year
  if (m === 5 && day >= 20) return 0.5; // exam period, fewer classes
  return 1;
}

/** Occupancy by hour (0..1) for a normal teaching day. */
function hourOccupancy(weekdayMon0: number, hour: number): number {
  if (weekdayMon0 === 6) return 0; // Sunday
  if (weekdayMon0 === 5) return hour >= 9 && hour < 14 ? 0.35 : 0; // Saturday
  if (hour >= 8 && hour < 18) return hour === 12 ? 0.75 : 0.95; // lunch dip
  if (hour === 7) return 0.25;
  if (hour >= 18 && hour < 21) return 0.4 - (hour - 18) * 0.1; // evening classes
  return 0;
}

/** Anomaly day offsets (days after series start) and building. */
const ANOMALIES = [
  { dayOffset: 95, buildingId: 'b8', factor: 2.4 },
  { dayOffset: 260, buildingId: 'b7', factor: 2.0 },
  { dayOffset: 430, buildingId: 'b8', factor: 2.6 },
];

interface Series {
  start: Date;
  hours: number;
  stamps: Date[];
  /** One hourly kWh array per (building, floor). */
  floors: { buildingId: string; floor: number; kwh: Float32Array }[];
}

let cache: Series | null = null;

/** Generate (once) the full hourly series: start of month 17 months ago → current hour. */
function getSeries(): Series {
  if (cache) return cache;
  const now = new Date();
  const start = startOfMonth(addMonths(now, -17));
  const end = startOfHour(now);
  // Count hours by walking local time (handles any DST rules safely).
  const stamps: Date[] = [];
  for (let t = new Date(start); t < end; t = new Date(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours() + 1)) {
    stamps.push(t);
  }
  const startDay = start.getTime();

  const floors: Series['floors'] = [];
  MOCK_BUILDINGS.forEach((b, bi) => {
    const pcsPerFloor = b.computerCount / b.floors;
    for (let f = 1; f <= b.floors; f++) {
      const arr = new Float32Array(stamps.length);
      const floorScale = 0.85 + hash01(bi * 10 + f, 7) * 0.3; // floors differ a bit
      for (let i = 0; i < stamps.length; i++) {
        const d = stamps[i];
        const wd = (d.getDay() + 6) % 7;
        const occ = hourOccupancy(wd, d.getHours()) * calendarFactor(d);
        const yearsFromStart = (d.getTime() - startDay) / (365 * 864e5);
        const trend = 1 + b.trendPerYear * yearsFromStart;
        const season = seasonFactor(d.getMonth());
        const onBreak = calendarFactor(d) < 0.3;

        // Base load: PCs left on + building base. During long breaks fewer PCs stay on.
        const pcsLeftOn = pcsPerFloor * SHARE_LEFT_ON * (onBreak ? 0.4 : 1);
        const base = b.baseKw * (onBreak ? 0.8 : 1) + pcsLeftOn * IDLE_PC_KW;
        const active = occ * (b.activeKw + pcsPerFloor * 0.85 * ACTIVE_PC_KW);

        const noise = 0.92 + hash01(i, bi * 100 + f) * 0.16; // ±8 %
        let kwh = (base + active) * season * trend * floorScale * noise;

        const dayIdx = Math.floor((startOfDayMs(d) - startDay) / 864e5 + 0.5);
        for (const a of ANOMALIES) {
          if (a.buildingId === b.id && a.dayOffset === dayIdx) kwh *= a.factor;
        }
        arr[i] = kwh;
      }
      floors.push({ buildingId: b.id, floor: f, kwh: arr });
    }
  });

  cache = { start, hours: stamps.length, stamps, floors };
  return cache;
}

function startOfDayMs(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function bucketStart(d: Date, g: Granularity): Date {
  if (g === 'hour') return d;
  if (g === 'day') return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function mockBuildings(): Building[] {
  return MOCK_BUILDINGS.map(({ id, name, computerCount }) => ({ id, name, computerCount }));
}

/** Aggregate the hourly series into buckets, one record per (bucket, building, floor). */
export function mockUsage(q: UsageQuery): UsageRecord[] {
  const s = getSeries();
  const from = new Date(q.from).getTime();
  const to = new Date(q.to).getTime();
  const out: UsageRecord[] = [];
  for (const fl of s.floors) {
    if (q.buildingId && fl.buildingId !== q.buildingId) continue;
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
        cur = { timestamp: toLocalIso(new Date(bs)), buildingId: fl.buildingId, floor: fl.floor, kwh: 0 };
      }
      cur!.kwh += fl.kwh[i];
    }
    if (cur) out.push(cur);
  }
  for (const r of out) r.kwh = Math.round(r.kwh * 100) / 100;
  return out;
}
