// Digital twin of buildings 7 & 8 (team notebook, see simulation/SOURCE.md).
//
//   simulation/building_8_equipments.csv          rooms + equipment counts
//   simulation/web_data/energy_dashboard_data.json  per-room kW / kWh, totals, savings scenarios
//
// The notebook's model: room_power_kw = PCs × W + projectors × W + lights × 15 W,
// daily_kwh = room_power_kw × avg_lights_on_hours_per_day (measured from light sensors),
// monthly = daily × 30, yearly = daily × 365.

import equipmentCsv from '../../simulation/building_8_equipments.csv?raw';
import dashboardJson from '../../simulation/web_data/energy_dashboard_data.json';

export interface TwinMeta {
  avgLightsOnHoursPerDay: number;
  co2FactorKgPerKwh: number;
  tariffMntPerKwh: number;
  lightWattageW: number;
  pcAvgWattageW: number;
  projectorWattageW: number;
}

export interface TwinRoom {
  /** "8-201" */
  id: string;
  /** "b8" – matches Building.id */
  buildingId: string;
  building: string;
  room: string;
  /** From the room number (201 → 2); null for named rooms like "Уншлагын танхим". */
  floor: number | null;
  isLab: boolean;
  isLecture: boolean;
  pcs: number;
  lights: number;
  projectors: number;
  /** Power of one PC, W (CSV total ÷ count, else the Dell average). */
  pcWatts: number;
  projectorWatts: number;
  pcKw: number;
  lightKw: number;
  projectorKw: number;
  powerKw: number;
  dailyKwh: number;
  monthlyKwh: number;
  yearlyKwh: number;
}

export interface TwinScenarioPart {
  dailyKwh: number;
  monthlyKwh: number;
  yearlyKwh: number;
}

export interface TwinScenario {
  reductionPct: number;
  savedHoursPerDay: number;
  lightsOnly: TwinScenarioPart;
  allEquipment: TwinScenarioPart;
}

export interface Twin {
  meta: TwinMeta;
  rooms: TwinRoom[];
  scenarios: TwinScenario[];
}

/** Minimal CSV parser (handles quoted fields). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

const num = (s: string | undefined) => {
  const v = Number((s ?? '').trim());
  return s !== undefined && s.trim() !== '' && Number.isFinite(v) ? v : null;
};

interface JsonRoom {
  'Хичээлийн байр': number | string;
  'Өрөөний дугаар': string | number;
  room_power_kw: number;
  daily_kwh: number;
  monthly_kwh: number;
  yearly_kwh: number;
}

interface JsonScenarioPart {
  daily_kwh: number;
  monthly_kwh: number;
  yearly_kwh: number;
}

export interface DashboardJson {
  room_consumption: {
    metadata: {
      avg_lights_on_hours_per_day: number;
      co2_factor_kg_per_kwh: number;
      tariff_mnt_per_kwh: number;
      light_wattage_w: number;
      dell_avg_wattage_w: number;
      projector_wattage_w: number;
    };
    rooms: JsonRoom[];
  };
  savings_simulation: {
    scenarios: {
      reduction_pct: number;
      saved_hours_per_day: number;
      lights_only: JsonScenarioPart;
      all_equipment: JsonScenarioPart;
    }[];
  };
}

const part = (p: JsonScenarioPart): TwinScenarioPart => ({
  dailyKwh: p.daily_kwh,
  monthlyKwh: p.monthly_kwh,
  yearlyKwh: p.yearly_kwh,
});

/** Merge the equipment CSV with the notebook's JSON output. */
export function buildTwin(csv: string, json: DashboardJson): Twin {
  const m = json.room_consumption.metadata;
  const meta: TwinMeta = {
    avgLightsOnHoursPerDay: m.avg_lights_on_hours_per_day,
    co2FactorKgPerKwh: m.co2_factor_kg_per_kwh,
    tariffMntPerKwh: m.tariff_mnt_per_kwh,
    lightWattageW: m.light_wattage_w,
    pcAvgWattageW: m.dell_avg_wattage_w,
    projectorWattageW: m.projector_wattage_w,
  };

  const consumption = new Map(
    json.room_consumption.rooms.map((r) => [`${r['Хичээлийн байр']}-${String(r['Өрөөний дугаар']).trim()}`, r]),
  );

  const [, ...lines] = parseCsv(csv);
  const rooms: TwinRoom[] = lines.map((c) => {
    const building = c[0].trim();
    const room = c[1].trim();
    const id = `${building}-${room}`;
    const pcs = num(c[4]) ?? 0;
    const pcTotalW = num(c[5]);
    const lights = num(c[6]) ?? 0;
    const projectors = num(c[7]) ?? 0;
    const pcWatts = pcTotalW !== null && pcs > 0 ? pcTotalW / pcs : meta.pcAvgWattageW;
    const projectorWatts = num(c[8]) ?? meta.projectorWattageW;
    const floorMatch = /^(\d)\d{2}$/.exec(room);
    const pcKw = (pcs * pcWatts) / 1000;
    const lightKw = (lights * meta.lightWattageW) / 1000;
    const projectorKw = (projectors * projectorWatts) / 1000;
    const j = consumption.get(id);
    const powerKw = j?.room_power_kw ?? pcKw + lightKw + projectorKw;
    const dailyKwh = j?.daily_kwh ?? powerKw * meta.avgLightsOnHoursPerDay;
    return {
      id,
      buildingId: `b${building}`,
      building,
      room,
      floor: floorMatch ? Number(floorMatch[1]) : null,
      isLab: num(c[2]) === 1,
      isLecture: num(c[3]) === 1,
      pcs,
      lights,
      projectors,
      pcWatts,
      projectorWatts,
      pcKw,
      lightKw,
      projectorKw,
      powerKw,
      dailyKwh,
      monthlyKwh: j?.monthly_kwh ?? dailyKwh * 30,
      yearlyKwh: j?.yearly_kwh ?? dailyKwh * 365,
    };
  });

  const scenarios = json.savings_simulation.scenarios.map((s) => ({
    reductionPct: s.reduction_pct,
    savedHoursPerDay: s.saved_hours_per_day,
    lightsOnly: part(s.lights_only),
    allEquipment: part(s.all_equipment),
  }));

  return { meta, rooms, scenarios };
}

export const twin: Twin = buildTwin(equipmentCsv, dashboardJson as DashboardJson);

export const BUILDING_NAMES: Record<string, string> = {
  b7: 'Хичээлийн 7-р байр',
  b8: 'Хичээлийн 8-р байр',
};

/** "8-201" → "201 тоот", named rooms unchanged. */
export const roomLabel = (r: Pick<TwinRoom, 'room'>) => (/^\d+$/.test(r.room) ? `${r.room} тоот` : r.room);

export function sumRooms(rooms: TwinRoom[]) {
  const s = (f: (r: TwinRoom) => number) => rooms.reduce((acc, r) => acc + f(r), 0);
  return {
    rooms: rooms.length,
    pcs: s((r) => r.pcs),
    lights: s((r) => r.lights),
    projectors: s((r) => r.projectors),
    pcKw: s((r) => r.pcKw),
    lightKw: s((r) => r.lightKw),
    projectorKw: s((r) => r.projectorKw),
    powerKw: s((r) => r.powerKw),
    dailyKwh: s((r) => r.dailyKwh),
    monthlyKwh: s((r) => r.monthlyKwh),
    yearlyKwh: s((r) => r.yearlyKwh),
  };
}

/** Floors shown for every building, even when no room on them is in the data yet. */
export const FLOORS = [1, 2, 3, 4] as const;

export interface FloorGroup {
  /** 1–4, or null for named rooms without a number ("Уншлагын танхим"). */
  floor: number | null;
  rooms: TwinRoom[];
}

export interface BuildingGroup {
  building: string;
  rooms: TwinRoom[];
  floors: FloorGroup[];
}

/** "1-р давхар", or "Бусад өрөө" for rooms without a floor. */
export const floorLabel = (floor: number | null) => (floor === null ? 'Бусад өрөө' : `${floor}-р давхар`);

/**
 * Group rooms by building (7, 8), then by floor 1–4 (101–199 → 1, 201–299 → 2, …).
 * Every floor 1–4 is listed, empty or not; named rooms go into a trailing "other" group.
 * Within a floor, rooms keep the order of `rooms`, so callers sort first.
 */
export function groupByBuildingFloor(rooms: TwinRoom[]): BuildingGroup[] {
  const buildings = [...new Set(rooms.map((r) => r.building))].sort((a, b) => Number(a) - Number(b));
  return buildings.map((building) => {
    const inBuilding = rooms.filter((r) => r.building === building);
    const floors: FloorGroup[] = FLOORS.map((floor) => ({
      floor,
      rooms: inBuilding.filter((r) => r.floor === floor),
    }));
    const other = inBuilding.filter((r) => r.floor === null || !FLOORS.includes(r.floor as 1));
    if (other.length) floors.push({ floor: null, rooms: other });
    return { building, rooms: inBuilding, floors };
  });
}
