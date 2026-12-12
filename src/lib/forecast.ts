// Monthly consumption forecasting – pure functions (unit tested).
//
// Input: an array of consecutive monthly totals (oldest first, complete months only).
// Each method returns forecasts for the next `h` months (null = not enough history).

export type ForecastMethod = 'movingAverage' | 'linear' | 'seasonal';

export const METHODS: ForecastMethod[] = ['seasonal', 'linear', 'movingAverage'];

/** Method 1: mean of the last 3 months (flat for every horizon step). */
export function forecastMovingAverage(history: number[], h = 1, window = 3): (number | null)[] {
  if (history.length === 0) return Array(h).fill(null);
  const last = history.slice(-window);
  const avg = last.reduce((s, v) => s + v, 0) / last.length;
  return Array(h).fill(avg);
}

/** Least-squares line y = a + b·t through the points (t = 0..n-1). */
export function linearFit(ys: number[]): { a: number; b: number } {
  const n = ys.length;
  if (n === 0) return { a: 0, b: 0 };
  if (n === 1) return { a: ys[0], b: 0 };
  const meanT = (n - 1) / 2;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let den = 0;
  ys.forEach((y, t) => {
    num += (t - meanT) * (y - meanY);
    den += (t - meanT) ** 2;
  });
  const b = num / den;
  return { a: meanY - b * meanT, b };
}

/** Method 2: linear regression on monthly totals, extrapolated (never below 0). */
export function forecastLinear(history: number[], h = 1): (number | null)[] {
  if (history.length < 2) return Array(h).fill(null);
  const { a, b } = linearFit(history);
  const n = history.length;
  return Array.from({ length: h }, (_, k) => Math.max(0, a + b * (n + k)));
}

/**
 * Method 3: seasonal – same month last year × recent trend ratio.
 * Trend ratio = Σ(last 3 months) / Σ(same 3 months one year earlier),
 * using only months that have a year-earlier value; 1 if none.
 */
export function forecastSeasonal(history: number[], h = 1): (number | null)[] {
  const n = history.length;
  let cur = 0;
  let prev = 0;
  for (let j = Math.max(0, n - 3); j < n; j++) {
    if (j - 12 >= 0) {
      cur += history[j];
      prev += history[j - 12];
    }
  }
  const ratio = prev > 0 ? cur / prev : 1;
  return Array.from({ length: h }, (_, k) => {
    const idx = n + k - 12;
    return idx >= 0 && idx < n ? history[idx] * ratio : null;
  });
}

export function forecastWith(method: ForecastMethod, history: number[], h = 1): (number | null)[] {
  switch (method) {
    case 'movingAverage':
      return forecastMovingAverage(history, h);
    case 'linear':
      return forecastLinear(history, h);
    case 'seasonal':
      return forecastSeasonal(history, h);
  }
}

/** Mean absolute percentage error as a fraction (0.08 = 8 %). Skips null forecasts and zero actuals. */
export function mape(actual: number[], predicted: (number | null)[]): number | null {
  let sum = 0;
  let count = 0;
  actual.forEach((a, i) => {
    const p = predicted[i];
    if (p === null || p === undefined || a === 0) return;
    sum += Math.abs((a - p) / a);
    count++;
  });
  return count ? sum / count : null;
}

export interface BacktestResult {
  method: ForecastMethod;
  /** Fraction, null if the method could not forecast any backtest month. */
  mape: number | null;
  /** Number of backtest months actually scored. */
  points: number;
}

/**
 * One-step-ahead backtest on the last `months` months:
 * for each target month, forecast it using only the data before it.
 */
export function backtest(method: ForecastMethod, series: number[], months = 6): BacktestResult {
  const actual: number[] = [];
  const predicted: (number | null)[] = [];
  for (let t = Math.max(1, series.length - months); t < series.length; t++) {
    actual.push(series[t]);
    predicted.push(forecastWith(method, series.slice(0, t), 1)[0]);
  }
  const points = predicted.filter((p, i) => p !== null && actual[i] !== 0).length;
  return { method, mape: mape(actual, predicted), points };
}

/** Backtest every method and return them sorted best (lowest MAPE) first. */
export function rankMethods(series: number[], months = 6): BacktestResult[] {
  return METHODS.map((m) => backtest(m, series, months)).sort(
    (x, y) => (x.mape ?? Infinity) - (y.mape ?? Infinity),
  );
}

export interface ForecastResult {
  method: ForecastMethod;
  mape: number | null;
  /** Forecast values for the next h months. */
  values: (number | null)[];
  /** Confidence band: value ± mape × value. */
  lower: (number | null)[];
  upper: (number | null)[];
}

/** Forecast `h` months with the given method (or the best by MAPE). */
export function forecast(series: number[], h: number, method?: ForecastMethod, months = 6): ForecastResult {
  const ranking = rankMethods(series, months);
  const chosen = method ?? ranking[0].method;
  const m = ranking.find((r) => r.method === chosen)!.mape;
  const values = forecastWith(chosen, series, h);
  const band = m ?? 0;
  return {
    method: chosen,
    mape: m,
    values,
    lower: values.map((v) => (v === null ? null : Math.max(0, v * (1 - band)))),
    upper: values.map((v) => (v === null ? null : v * (1 + band))),
  };
}
