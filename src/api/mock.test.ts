import { describe, expect, it } from 'vitest';
import { mockBuildings, mockUsage } from './mock';
import { addMonths, startOfMonth, toLocalIso } from '../lib/time';

describe('mock data', () => {
  const now = new Date();
  const from = toLocalIso(startOfMonth(addMonths(now, -17)));
  const to = toLocalIso(now);

  it('has 3 buildings', () => {
    expect(mockBuildings()).toHaveLength(3);
  });

  it('returns ~18 months of monthly data per floor', () => {
    const recs = mockUsage({ from, to, granularity: 'month', buildingId: 'b1' });
    const months = new Set(recs.map((r) => r.timestamp));
    expect(months.size).toBe(18);
  });

  it('night hours are non-zero (base load) but lower than working hours', () => {
    const recs = mockUsage({ from, to, granularity: 'hour', buildingId: 'b1' });
    const byHour = (h: number) =>
      recs.filter((r) => new Date(r.timestamp).getHours() === h).reduce((s, r) => s + r.kwh, 0);
    expect(byHour(3)).toBeGreaterThan(0);
    expect(byHour(10)).toBeGreaterThan(byHour(3) * 2);
  });
});
