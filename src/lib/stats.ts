// Aggregation & statistics over UsageRecord[] – pure functions.

import type { UsageRecord } from '../api/types';
import { dayKey, monthKey, weekdayMon0 } from './time';

export interface KeyedTotal {
  key: string;
  kwh: number;
}

/** Sum kWh per key (records may contain several floors per bucket). */
export function sumBy(records: UsageRecord[], keyOf: (r: UsageRecord, d: Date) => string): KeyedTotal[] {
  const m = new Map<string, number>();
  for (const r of records) {
    const k = keyOf(r, new Date(r.timestamp));
    m.set(k, (m.get(k) ?? 0) + r.kwh);
  }
  return [...m.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, kwh]) => ({ key, kwh }));
}

export const totalsByMonth = (r: UsageRecord[]) => sumBy(r, (_, d) => monthKey(d));
export const totalsByDay = (r: UsageRecord[]) => sumBy(r, (_, d) => dayKey(d));
export const totalsByHour = (r: UsageRecord[]) => sumBy(r, (x) => x.timestamp);
export const totalsByBuilding = (r: UsageRecord[]) => sumBy(r, (x) => x.buildingId);
export const totalsByFloor = (r: UsageRecord[]) =>
  sumBy(r, (x) => String(x.floor ?? 0).padStart(3, '0')).map((t) => ({ key: String(Number(t.key)), kwh: t.kwh }));

export const sum = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
export const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
export function stdDev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1));
}
export function quantile(xs: number[], q: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** 7 × 24 matrix [weekday Mon=0][hour] of average kWh per hour (all floors summed). */
export function hourWeekdayMatrix(records: UsageRecord[]): number[][] {
  const sums = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  const counts = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const t of totalsByHour(records)) {
    const d = new Date(t.key);
    const w = weekdayMon0(d);
    const h = d.getHours();
    sums[w][h] += t.kwh;
    counts[w][h] += 1;
  }
  return sums.map((row, w) => row.map((v, h) => (counts[w][h] ? v / counts[w][h] : 0)));
}

export interface LoadProfile {
  /** Typical night power (median of 01:00–05:00 hourly kWh) → kW */
  baseKw: number;
  /** 95th percentile of hourly kWh → kW */
  peakKw: number;
  /** Share of all energy explained by the constant base load, 0..1 */
  baseShare: number;
  /** Energy used outside working hours (weekday 18–08 + weekends), 0..1 */
  offHoursShare: number;
}

/** Base vs peak load from hourly records. Hourly kWh equals average kW in that hour. */
export function loadProfile(records: UsageRecord[], workStart = 8, workEnd = 18): LoadProfile {
  const hourly = totalsByHour(records);
  if (!hourly.length) return { baseKw: 0, peakKw: 0, baseShare: 0, offHoursShare: 0 };
  const night: number[] = [];
  let total = 0;
  let off = 0;
  for (const t of hourly) {
    const d = new Date(t.key);
    const h = d.getHours();
    total += t.kwh;
    if (h >= 1 && h < 5) night.push(t.kwh);
    const weekend = weekdayMon0(d) >= 5;
    if (weekend || h < workStart || h >= workEnd) off += t.kwh;
  }
  const baseKw = quantile(night, 0.5);
  const peakKw = quantile(hourly.map((t) => t.kwh), 0.95);
  return {
    baseKw,
    peakKw,
    baseShare: total ? Math.min(1, (baseKw * hourly.length) / total) : 0,
    offHoursShare: total ? off / total : 0,
  };
}

export interface Anomaly {
  key: string;
  kwh: number;
  /** Mean of comparable days in the window */
  expected: number;
  /** mean + 2σ */
  threshold: number;
}

/**
 * Days where consumption > mean + 2σ.
 * Mean and σ come from comparable days (same weekday/weekend type) within
 * ±`windowDays` around the day, excluding the day itself – so normal seasonal
 * changes and breaks are not flagged.
 * `minRatio` additionally requires the day to be noticeably above its mean.
 */
export function detectAnomalies(daily: KeyedTotal[], windowDays = 21, sigmas = 2, minRatio = 1.2): Anomaly[] {
  const isWeekend = (k: string) => weekdayMon0(new Date(`${k}T00:00:00`)) >= 5;
  const out: Anomaly[] = [];
  daily.forEach((d, i) => {
    const wk = isWeekend(d.key);
    const peers: number[] = [];
    for (let j = Math.max(0, i - windowDays); j <= Math.min(daily.length - 1, i + windowDays); j++) {
      if (j !== i && isWeekend(daily[j].key) === wk) peers.push(daily[j].kwh);
    }
    if (peers.length < 5) return;
    const m = mean(peers);
    const threshold = m + sigmas * stdDev(peers);
    if (d.kwh > threshold && d.kwh > m * minRatio) out.push({ key: d.key, kwh: d.kwh, expected: m, threshold });
  });
  return out;
}
