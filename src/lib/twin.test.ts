import { describe, expect, it } from 'vitest';
import dashboardJson from '../../simulation/web_data/energy_dashboard_data.json';
import { buildTwin, groupByBuildingFloor, parseCsv, sumRooms, twin, type DashboardJson } from './twin';

describe('parseCsv', () => {
  it('splits rows and cells, handles quotes and CRLF', () => {
    expect(parseCsv('a,b\r\n1,"x, y"\n\n2,')).toEqual([
      ['a', 'b'],
      ['1', 'x, y'],
      ['2', ''],
    ]);
  });
});

describe('digital twin data', () => {
  it('has the 27 rooms of buildings 7 and 8', () => {
    expect(twin.rooms).toHaveLength(27);
    expect(new Set(twin.rooms.map((r) => r.buildingId))).toEqual(new Set(['b7', 'b8']));
  });

  it('totals match the notebook output', () => {
    const t = sumRooms(twin.rooms);
    const json = (dashboardJson as unknown as { room_consumption: { totals: Record<string, number> } }).room_consumption
      .totals;
    expect(t.powerKw).toBeCloseTo(json.room_power_kw, 1);
    expect(t.dailyKwh).toBeCloseTo(json.daily_kwh, 0);
    expect(t.monthlyKwh).toBeCloseTo(json.monthly_kwh, -1);
  });

  it('equipment breakdown adds up to room power', () => {
    for (const r of twin.rooms) expect(r.pcKw + r.lightKw + r.projectorKw).toBeCloseTo(r.powerKw, 1);
  });

  it('reads per-room details from the CSV', () => {
    const r201 = twin.rooms.find((r) => r.id === '8-201')!;
    expect(r201).toMatchObject({ floor: 2, isLab: true, pcs: 10, lights: 0, projectors: 1, pcWatts: 400 });
    const reading = twin.rooms.find((r) => r.room === 'Уншлагын танхим')!;
    expect(reading.floor).toBeNull();
    expect(reading.lights).toBe(75);
  });

  it('uses notebook metadata and the 4 savings scenarios', () => {
    expect(twin.meta.tariffMntPerKwh).toBe(280);
    expect(twin.meta.co2FactorKgPerKwh).toBe(0.824);
    expect(twin.scenarios.map((s) => s.reductionPct)).toEqual([10, 15, 25, 50]);
  });

  it('falls back to computing values when a room is missing from the JSON', () => {
    const json = structuredClone(dashboardJson) as unknown as DashboardJson;
    json.room_consumption.rooms = [];
    const t = buildTwin('h\n8,999,0,0,2,,4,0,\n', json);
    expect(t.rooms[0].powerKw).toBeCloseTo((2 * 345 + 4 * 15) / 1000);
    expect(t.rooms[0].dailyKwh).toBeCloseTo(t.rooms[0].powerKw * json.room_consumption.metadata.avg_lights_on_hours_per_day);
  });
});

describe('groupByBuildingFloor', () => {
  it('groups by building, then floors 1–4, named rooms last', () => {
    const groups = groupByBuildingFloor(twin.rooms);
    expect(groups.map((g) => g.building)).toEqual(['7', '8']);
    for (const g of groups) {
      expect(g.floors.slice(0, 4).map((f) => f.floor)).toEqual([1, 2, 3, 4]);
      for (const f of g.floors) for (const r of f.rooms) expect(r.floor).toBe(f.floor);
    }
    const b8 = groups[1];
    expect(b8.floors[1].rooms.every((r) => r.room.startsWith('2'))).toBe(true);
    expect(b8.floors.at(-1)?.floor).toBeNull();
    expect(groups.flatMap((g) => g.floors.flatMap((f) => f.rooms))).toHaveLength(twin.rooms.length);
  });
});
