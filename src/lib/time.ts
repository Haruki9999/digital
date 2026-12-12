// Date helpers. All bucketing uses the browser's local time zone
// (the dashboard is meant to run in Asia/Ulaanbaatar, UTC+8).

const pad = (n: number) => String(n).padStart(2, '0');

/** Local-time ISO string with offset, e.g. 2026-03-01T08:00:00+08:00 */
export function toLocalIso(d: Date): string {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const abs = Math.abs(off);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

export const startOfHour = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours());
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const addMonths = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth() + n, d.getDate(), d.getHours());
export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours());
export const daysInMonth = (year: number, month0: number) => new Date(year, month0 + 1, 0).getDate();

/** "YYYY-MM" key in local time. */
export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
/** "YYYY-MM-DD" key in local time. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Monday = 0 … Sunday = 6 */
export const weekdayMon0 = (d: Date) => (d.getDay() + 6) % 7;
