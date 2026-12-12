// Time windows used by the pages. Kept stable within the hour so that the
// in-memory API cache is hit when switching pages.

import { addDays, addMonths, dayKey, monthKey, startOfDay, startOfHour, startOfMonth, toLocalIso } from './time';

const nextHour = () => new Date(startOfHour(new Date()).getTime() + 3600e3);

/** Last 18 calendar months (incl. the current one) up to the current hour. */
export function fullWindow() {
  const to = nextHour();
  return { from: toLocalIso(startOfMonth(addMonths(to, -17))), to: toLocalIso(to) };
}

/** Last `weeks` full weeks of hourly data. */
export function recentWindow(weeks = 8) {
  const to = nextHour();
  return { from: toLocalIso(startOfDay(addDays(to, -7 * weeks))), to: toLocalIso(to) };
}

export const currentMonthKey = () => monthKey(new Date());
export const todayKey = () => dayKey(new Date());

/**
 * Current semester: fall = Sep 1 → Jan 31, spring = Feb 1 → Jun 30.
 * During summer (Jul–Aug) the last spring semester is used.
 * Returns the date range from semester start up to (excluding) today, capped at semester end.
 */
export function semesterRange(now = new Date()): { start: Date; end: Date; name: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = startOfDay(now);
  let start: Date;
  let semEnd: Date;
  let name: string;
  if (m >= 8) {
    start = new Date(y, 8, 1);
    semEnd = new Date(y + 1, 1, 1);
    name = `${y}–${y + 1} оны намрын улирал`;
  } else if (m === 0) {
    start = new Date(y - 1, 8, 1);
    semEnd = new Date(y, 1, 1);
    name = `${y - 1}–${y} оны намрын улирал`;
  } else {
    start = new Date(y, 1, 1);
    semEnd = new Date(y, 6, 1);
    name = `${y - 1}–${y} оны хаврын улирал`;
  }
  return { start, end: today < semEnd ? today : semEnd, name };
}
