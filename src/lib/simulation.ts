// Shared assumptions of the time-series simulation built on the digital twin.
// Pure functions – used by the simulated history (api/mock.ts) and by config defaults.

import { twin } from './twin';

/** Occupancy by hour (0..1) for a normal teaching day. Mon = 0 … Sun = 6. */
export function hourOccupancy(weekdayMon0: number, hour: number): number {
  if (weekdayMon0 === 6) return 0; // Sunday
  if (weekdayMon0 === 5) return hour >= 9 && hour < 14 ? 0.35 : 0; // Saturday
  if (hour >= 8 && hour < 18) return hour === 12 ? 0.75 : 0.95; // lunch dip
  if (hour === 7) return 0.25;
  if (hour >= 18 && hour < 21) return 0.4 - (hour - 18) * 0.1; // evening classes
  return 0;
}

/** Academic calendar: occupancy multiplier for breaks (summer, winter, New Year, exams). */
export function calendarFactor(d: Date): number {
  const m = d.getMonth();
  const day = d.getDate();
  if (m === 6 || m === 7) return 0.1; // summer break Jul–Aug
  if ((m === 0 && day >= 15) || (m === 1 && day <= 5)) return 0.2; // winter break
  if ((m === 11 && day >= 30) || (m === 0 && day <= 1)) return 0.1; // New Year
  if (m === 5 && day >= 20) return 0.5; // exam period
  return 1;
}

/**
 * Share of a room's equipment that stays on when nobody is there, chosen so that
 * a normal week averages `targetHours` full-power hours per day
 * (the twin's measured lights-on hours).
 */
export function calibrateBase(targetHours: number): number {
  let occHours = 0;
  for (let w = 0; w < 7; w++) for (let h = 0; h < 24; h++) occHours += hourOccupancy(w, h);
  occHours /= 7;
  return Math.min(0.9, Math.max(0, (targetHours - occHours) / (24 - occHours)));
}

/** Base-load share implied by the twin (≈ 0.54: about half the equipment stays on at night). */
export const BASE_SHARE = calibrateBase(twin.meta.avgLightsOnHoursPerDay);

/** Average power of one PC left on overnight, W = twin PC power × base-load share. */
export const NIGHT_PC_WATTS = Math.round(twin.meta.pcAvgWattageW * BASE_SHARE);

/** Average light power of a room that has lights in the twin, W. */
export const AVG_ROOM_LIGHT_WATTS = (() => {
  const lit = twin.rooms.filter((r) => r.lights > 0);
  return lit.length ? Math.round((lit.reduce((s, r) => s + r.lights, 0) / lit.length) * twin.meta.lightWattageW) : 0;
})();
