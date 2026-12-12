// Mongolian formatting helpers.

const nfCache = new Map<number, Intl.NumberFormat>();
function nf(digits: number) {
  let f = nfCache.get(digits);
  if (!f) {
    f = new Intl.NumberFormat('mn-MN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
    nfCache.set(digits, f);
  }
  return f;
}

export const fmtNum = (n: number, digits = 0) => nf(digits).format(n);
export const fmtKwh = (n: number, digits = 0) => `${fmtNum(n, digits)} кВт·ц`;
export const fmtMnt = (n: number) => `${fmtNum(n)} ₮`;
export const fmtCo2 = (n: number, digits = 0) => `${fmtNum(n, digits)} кг CO₂`;
export const fmtPct = (n: number, digits = 1) => `${fmtNum(n, digits)}%`;

/** Short axis label: 12 500 → "12.5 мян", 2 300 000 → "2.3 сая". */
export function fmtCompact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${fmtNum(n / 1e6, 1)} сая`;
  if (a >= 1e3) return `${fmtNum(n / 1e3, a >= 1e4 ? 0 : 1)} мян`;
  return fmtNum(n);
}

export const WEEKDAYS_MN = ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням'];
export const WEEKDAYS_MN_SHORT = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];

/** "2026-03" → "2026 оны 3-р сар" */
export function monthLabel(key: string): string {
  const [y, m] = key.split('-');
  return `${y} оны ${Number(m)}-р сар`;
}
/** "2026-03" → "2026.03" (axis ticks) */
export const monthShort = (key: string) => key.replace('-', '.');
/** "2026-03-05" → "2026.03.05" */
export const dateLabel = (key: string) => key.replaceAll('-', '.');

export function fmtDateTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 18.5 → "18:30" */
export function fmtHour(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export const FORECAST_METHOD_LABEL = {
  movingAverage: '3 сарын хөдөлгөөнт дундаж',
  linear: 'Шугаман регресс',
  seasonal: 'Улирлын (өнгөрсөн оны мөн сар × чиг хандлага)',
} as const;
