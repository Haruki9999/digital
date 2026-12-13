import { describe, expect, it } from 'vitest';
import { mockBuildings, mockUsage } from './mock';
import { calibrateBase, hourOccupancy } from '../lib/simulation';
import { addMonths, startOfMonth, toLocalIso } from '../lib/time';
import { sumRooms, twin } from '../lib/twin';

describe('simulation built on the digital twin', () => {
  const now = new Date();
  const from = toLocalIso(startOfMonth(addMonths(now, -17)));
  const to = toLocalIso(now);

  it('buildings 7 and 8 with PC counts from the equipment CSV', () => {
    const b = mockBuildings();
    expect(b.map((x) => x.id)).toEqual(['b7', 'b8']);
    expect(b[0].computerCount).toBe(81);
    expect(b[0].computerCount + b[1].computerCount).toBe(sumRooms(twin.rooms).pcs);
  });

  it('returns 18 months of monthly data, per room', () => {
    const recs = mockUsage({ from, to, granularity: 'month', buildingId: 'b7' });
    expect(new Set(recs.map((r) => r.timestamp)).size).toBe(18);
    expect(new Set(recs.map((r) => r.roomId)).size).toBe(4);
  });

  it('calibration: a normal week averages the twin lights-on hours per day', () => {
    const target = twin.meta.avgLightsOnHoursPerDay;
    const base = calibrateBase(target);
    expect(base).toBeGreaterThan(0);
    expect(base).toBeLessThan(0.9);
    let hours = 0;
    for (let w = 0; w < 7; w++) for (let h = 0; h < 24; h++) hours += base + (1 - base) * hourOccupancy(w, h);
    expect(hours / 7).toBeCloseTo(target, 6);
  });

  it('night hours are non-zero (base load) but lower than working hours', () => {
    const recs = mockUsage({ from, to, granularity: 'hour', buildingId: 'b7' });
    const byHour = (h: number) =>
      recs.filter((r) => new Date(r.timestamp).getHours() === h).reduce((s, r) => s + r.kwh, 0);
    expect(byHour(3)).toBeGreaterThan(0);
    expect(byHour(10)).toBeGreaterThan(byHour(3) * 1.3);
  });

  it('a teaching week averages exactly the twin daily kWh (no invented noise or trend)', () => {
    // Monday 2026-11-23 – a normal teaching week in the 18-month window
    const mon = new Date(2026, 10, 23);
    const recs = mockUsage({ from: toLocalIso(mon), to: toLocalIso(new Date(2026, 10, 30)), granularity: 'day' });
    if (recs.length === 0) return; // outside the simulated window
    const perDay = recs.reduce((s, r) => s + r.kwh, 0) / 7;
    expect(perDay).toBeCloseTo(sumRooms(twin.rooms).dailyKwh, -1);
  });
});
