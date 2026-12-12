// Savings formulas – pure functions (unit tested in calc.test.ts).

/**
 * Hours per night a PC is off if it is shut down at `shutdownHour`
 * and turned on again at `workStartHour` next morning.
 * e.g. shutdown 18:00, start 08:00 → 14 h; shutdown 24:00 → 8 h.
 */
export function offHoursPerNight(shutdownHour: number, workStartHour: number): number {
  if (shutdownHour < 0 || shutdownHour > 24 || workStartHour < 0 || workStartHour > 24) {
    throw new RangeError('hour must be in 0..24');
  }
  const h = 24 - shutdownHour + workStartHour;
  return h > 24 ? h - 24 : h;
}

/** savedKwh = pcCount × idleWatts × offHours × days / 1000 */
export function savedKwh(pcCount: number, idleWatts: number, offHours: number, days: number): number {
  return (Math.max(0, pcCount) * Math.max(0, idleWatts) * Math.max(0, offHours) * Math.max(0, days)) / 1000;
}

/** savedMnt = savedKwh × tariff (₮/kWh) */
export function savedMnt(kwh: number, tariffMntPerKwh: number): number {
  return kwh * tariffMntPerKwh;
}

/** savedCo2 = savedKwh × emissionFactor (kg CO₂/kWh) */
export function savedCo2(kwh: number, emissionFactorKgPerKwh: number): number {
  return kwh * emissionFactorKgPerKwh;
}

/** Number of trees whose yearly CO₂ absorption equals `co2KgPerYear`. */
export function treeEquivalent(co2KgPerYear: number, kgCo2PerTreePerYear: number): number {
  if (kgCo2PerTreePerYear <= 0) return 0;
  return co2KgPerYear / kgCo2PerTreePerYear;
}

/** Percentage change from `previous` to `current` (e.g. +12.5). null if previous is 0. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

/** Reduction in % (positive = less consumption than the baseline). */
export function reductionPercent(current: number, baseline: number): number | null {
  const c = percentChange(current, baseline);
  return c === null ? null : -c;
}

/** Progress (0..1, clamped) of an actual reduction towards a target reduction. */
export function targetProgress(actualReductionPct: number, targetPct: number): number {
  if (targetPct <= 0) return actualReductionPct >= 0 ? 1 : 0;
  return Math.min(1, Math.max(0, actualReductionPct / targetPct));
}
