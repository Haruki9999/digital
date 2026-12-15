import { describe, expect, it } from 'vitest';
import type { UsageRecord } from '../api/types';
import { buildMonthlyReports, toCsv } from './report';

const rec = (date: string, buildingId: string, kwh: number, floor?: number): UsageRecord => ({
  timestamp: `${date}T00:00:00`,
  buildingId,
  kwh,
  ...(floor !== undefined ? { floor } : {}),
});

/** Every day of a month with the same kWh. */
function month(ym: string, days: number, kwh: number, buildingId = 'b8', floor = 2): UsageRecord[] {
  return Array.from({ length: days }, (_, i) => rec(`${ym}-${String(i + 1).padStart(2, '0')}`, buildingId, kwh, floor));
}

const opts = { tariffMntPerKwh: 200, emissionFactorKgPerKwh: 0.5, idlePcWatts: 100, pcs: 10, offHoursPerNight: 10 };
const now = new Date(2026, 11, 16); // 2026-12-16

describe('buildMonthlyReports', () => {
  const records = [...month('2025-11', 30, 10), ...month('2026-10', 31, 10), ...month('2026-11', 30, 12)];
  const reports = buildMonthlyReports(records, opts, now);
  const nov = reports.find((r) => r.month === '2026-11')!;

  it('one report per month, oldest first', () => {
    expect(reports.map((r) => r.month)).toEqual(['2025-11', '2026-10', '2026-11']);
  });

  it('totals, cost and CO₂', () => {
    expect(nov.kwh).toBe(360);
    expect(nov.mnt).toBe(72_000);
    expect(nov.co2Kg).toBe(180);
    expect(nov.avgDailyKwh).toBe(12);
    expect(nov.partial).toBe(false);
  });

  it('compares average daily use with the previous month and last year', () => {
    expect(nov.vsPrevMonthPct).toBeCloseTo(20);
    expect(nov.vsLastYearPct).toBeCloseTo(20);
    expect(reports[1].vsLastYearPct).toBeNull(); // no 2025-10
  });

  it('potential saving = pcs × W × off-hours × days with data', () => {
    // 10 × 100 W × 10 h × 30 days / 1000 = 300 kWh
    expect(nov.potential.kwh).toBe(300);
    expect(nov.potential.sharePct).toBeCloseTo((300 / 360) * 100);
  });

  it('breaks down by building and floor', () => {
    const r = buildMonthlyReports([...month('2026-11', 30, 1, 'b7', 4), ...month('2026-11', 30, 2, 'b8', 2)], opts, now)[0];
    expect(r.byBuilding).toEqual([
      { key: 'b7', kwh: 30 },
      { key: 'b8', kwh: 60 },
    ]);
    expect(r.byFloor.map((f) => f.key)).toEqual(['b7-4', 'b8-2']);
    const withOther = buildMonthlyReports(
      [rec('2026-11-01', 'b8', 1), rec('2026-11-01', 'b8', 1, 1), rec('2026-11-01', 'b7', 1, 4)],
      opts,
      now,
    )[0];
    expect(withOther.byFloor.map((f) => f.key)).toEqual(['b7-4', 'b8-1', 'b8-0']);
  });

  it('marks the running month as partial', () => {
    // 16 days of records, the 16th is today (unfinished) and is left out
    const r = buildMonthlyReports(month('2026-12', 16, 5), opts, now)[0];
    expect(r.partial).toBe(true);
    expect(r.days).toBe(15);
    expect(r.kwh).toBe(75);
    expect(r.daysInMonth).toBe(31);
  });
});

describe('toCsv', () => {
  it('adds a BOM, quotes and rounds', () => {
    expect(toCsv([['a', 'b,c'], [1.234, 'x"y']])).toBe('﻿a,"b,c"\r\n1.23,"x""y"');
  });
});
