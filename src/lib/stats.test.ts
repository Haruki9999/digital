import { describe, expect, it } from 'vitest';
import { detectAnomalies, hourWeekdayMatrix, loadProfile, quantile, stdDev, totalsByDay, totalsByMonth } from './stats';
import { mockUsage } from '../api/mock';
import { addMonths, startOfMonth, toLocalIso } from './time';

describe('basic stats', () => {
  it('quantile & stdDev', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(stdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 2);
  });
  it('sums floors per month', () => {
    const r = [
      { timestamp: '2026-01-01T00:00:00+08:00', buildingId: 'a', floor: 1, kwh: 1 },
      { timestamp: '2026-01-01T00:00:00+08:00', buildingId: 'a', floor: 2, kwh: 2 },
    ];
    expect(totalsByMonth(r)).toHaveLength(1);
    expect(totalsByMonth(r)[0].kwh).toBe(3);
  });
});

describe('on mock data', () => {
  const now = new Date();
  const from = toLocalIso(startOfMonth(addMonths(now, -17)));
  const to = toLocalIso(now);

  it('finds the injected anomaly days and only a few others', () => {
    for (const b of ['b1', 'b2', 'b3']) {
      const daily = mockUsage({ from, to, granularity: 'day', buildingId: b });
      const found = detectAnomalies(totalsByDay(daily));
      expect(found.length).toBeGreaterThanOrEqual(1);
      expect(found.length).toBeLessThanOrEqual(4);
    }
  });

  it('heatmap: night is lower than working hours but not zero', () => {
    const hourly = mockUsage({ from, to, granularity: 'hour' });
    const m = hourWeekdayMatrix(hourly);
    expect(m[2][3]).toBeGreaterThan(0);
    expect(m[2][10]).toBeGreaterThan(m[2][3]);
    const p = loadProfile(hourly);
    expect(p.baseKw).toBeGreaterThan(0);
    expect(p.peakKw).toBeGreaterThan(p.baseKw);
  });
});
