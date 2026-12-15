// Monthly report – pure functions (unit tested in report.test.ts).
//
// Built from daily usage records (simulation or real API). For every calendar month:
// consumption, cost, CO₂, comparisons, breakdown by building / floor, and the
// potential saving if PCs are shut down every night at a given hour.

import type { UsageRecord } from '../api/types';
import { percentChange, savedCo2, savedKwh, savedMnt } from './calc';
import { dayKey, daysInMonth, monthKey } from './time';

export interface ReportOptions {
  tariffMntPerKwh: number;
  emissionFactorKgPerKwh: number;
  /** Average power of a PC left on at night, W. */
  idlePcWatts: number;
  /** PCs in scope (building filter applied). */
  pcs: number;
  /** Hours a PC is off per night with the chosen shutdown hour. */
  offHoursPerNight: number;
}

export interface KeyedKwh {
  key: string;
  kwh: number;
}

export interface MonthReport {
  /** "2026-11" */
  month: string;
  kwh: number;
  mnt: number;
  co2Kg: number;
  /** Days with data in this month. */
  days: number;
  daysInMonth: number;
  /** True for the running month (not all days have data yet). */
  partial: boolean;
  avgDailyKwh: number;
  peakDay: KeyedKwh | null;
  /** Daily totals, "YYYY-MM-DD" → kWh, in date order. */
  daily: KeyedKwh[];
  /** buildingId → kWh, sorted by id. */
  byBuilding: KeyedKwh[];
  /** "b8-2" (building + floor, "0" = no floor) → kWh; by building, then floor, "0" last. */
  byFloor: KeyedKwh[];
  /** % change vs the previous month's average daily use; null if unknown. */
  vsPrevMonthPct: number | null;
  /** % change vs the same month last year (average daily use); null if no data. */
  vsLastYearPct: number | null;
  /** Potential saving with nightly PC shutdown over the days with data. */
  potential: { kwh: number; mnt: number; co2Kg: number; sharePct: number };
}

const sorted = (m: Map<string, number>): KeyedKwh[] =>
  [...m.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, kwh]) => ({ key, kwh }));

const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
const floorOrder = (key: string) => key.replace(/-0$/, '-9');

/**
 * One report per calendar month present in `records`, oldest first.
 * Comparisons use the average daily consumption so a running (partial) month is fair.
 * Today's (unfinished) day is left out.
 */
export function buildMonthlyReports(records: UsageRecord[], opts: ReportOptions, now = new Date()): MonthReport[] {
  const months = new Map<string, { daily: Map<string, number>; building: Map<string, number>; floor: Map<string, number> }>();
  const today = dayKey(now);
  for (const r of records) {
    const d = new Date(r.timestamp);
    if (dayKey(d) === today) continue; // today is still running: reports cover whole days only
    const mk = monthKey(d);
    let m = months.get(mk);
    if (!m) months.set(mk, (m = { daily: new Map(), building: new Map(), floor: new Map() }));
    add(m.daily, dayKey(d), r.kwh);
    add(m.building, r.buildingId, r.kwh);
    add(m.floor, `${r.buildingId}-${r.floor ?? 0}`, r.kwh);
  }

  const nowKey = monthKey(now);
  const base = [...months.keys()].sort().map((month) => {
    const m = months.get(month)!;
    const daily = sorted(m.daily);
    const kwh = daily.reduce((s, d) => s + d.kwh, 0);
    const [y, mo] = month.split('-').map(Number);
    const dim = daysInMonth(y, mo - 1);
    const days = daily.length;
    const potKwh = savedKwh(opts.pcs, opts.idlePcWatts, opts.offHoursPerNight, days);
    return {
      month,
      kwh,
      mnt: savedMnt(kwh, opts.tariffMntPerKwh),
      co2Kg: savedCo2(kwh, opts.emissionFactorKgPerKwh),
      days,
      daysInMonth: dim,
      partial: month === nowKey || days < dim,
      avgDailyKwh: days ? kwh / days : 0,
      peakDay: daily.reduce<KeyedKwh | null>((best, d) => (!best || d.kwh > best.kwh ? d : best), null),
      daily,
      byBuilding: sorted(m.building),
      // Building, then floor 1–4; rooms without a floor ("-0") last within their building.
      byFloor: sorted(m.floor).sort((x, y) => floorOrder(x.key).localeCompare(floorOrder(y.key))),
      vsPrevMonthPct: null as number | null,
      vsLastYearPct: null as number | null,
      potential: {
        kwh: potKwh,
        mnt: savedMnt(potKwh, opts.tariffMntPerKwh),
        co2Kg: savedCo2(potKwh, opts.emissionFactorKgPerKwh),
        sharePct: kwh ? (potKwh / kwh) * 100 : 0,
      },
    };
  });

  const byKey = new Map(base.map((r) => [r.month, r]));
  for (const r of base) {
    const [y, mo] = r.month.split('-').map(Number);
    const prevKey = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`;
    const lastYearKey = `${y - 1}-${String(mo).padStart(2, '0')}`;
    const prev = byKey.get(prevKey);
    const ly = byKey.get(lastYearKey);
    // A month cut off at the start of the data window can't be compared fairly.
    if (prev && !(prev.partial && prev.month !== nowKey)) r.vsPrevMonthPct = percentChange(r.avgDailyKwh, prev.avgDailyKwh);
    if (ly && !(ly.partial && ly.month !== nowKey)) r.vsLastYearPct = percentChange(r.avgDailyKwh, ly.avgDailyKwh);
  }
  return base;
}

/** CSV with a UTF-8 BOM so Excel shows Cyrillic correctly. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : v;
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
