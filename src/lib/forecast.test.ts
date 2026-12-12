import { describe, expect, it } from 'vitest';
import {
  backtest,
  forecast,
  forecastLinear,
  forecastMovingAverage,
  forecastSeasonal,
  linearFit,
  mape,
  rankMethods,
} from './forecast';

describe('moving average', () => {
  it('averages the last 3 months', () => {
    expect(forecastMovingAverage([1, 2, 3, 4, 5, 6], 2)).toEqual([5, 5]);
  });
  it('uses what is available for short history', () => {
    expect(forecastMovingAverage([4, 8])).toEqual([6]);
    expect(forecastMovingAverage([])).toEqual([null]);
  });
});

describe('linear regression', () => {
  it('fits a perfect line', () => {
    const { a, b } = linearFit([10, 12, 14, 16]);
    expect(a).toBeCloseTo(10);
    expect(b).toBeCloseTo(2);
  });
  it('extrapolates', () => {
    const f = forecastLinear([10, 12, 14, 16], 2);
    expect(f[0]).toBeCloseTo(18);
    expect(f[1]).toBeCloseTo(20);
  });
  it('never forecasts negative values', () => {
    expect(forecastLinear([30, 20, 10, 0], 3).every((v) => v! >= 0)).toBe(true);
  });
  it('needs at least 2 points', () => expect(forecastLinear([5])).toEqual([null]));
});

describe('seasonal', () => {
  const year = [120, 115, 100, 90, 85, 70, 20, 20, 90, 100, 110, 125];
  it('returns null without a year of history', () => {
    expect(forecastSeasonal(year.slice(0, 11))).toEqual([null]);
  });
  it('same month last year × trend ratio', () => {
    // second year is exactly 10 % lower
    const series = [...year, ...year.map((v) => v * 0.9)].slice(0, 20);
    const [next] = forecastSeasonal(series, 1);
    expect(next).toBeCloseTo(year[20 - 12] * 0.9);
  });
  it('ratio defaults to 1 when the last 3 months have no year-ago pair', () => {
    expect(forecastSeasonal(year, 1)).toEqual([year[0]]);
  });
});

describe('MAPE and backtesting', () => {
  it('computes MAPE as a fraction, skipping nulls and zeros', () => {
    expect(mape([100, 200, 0, 50], [110, 180, null, 55])).toBeCloseTo(0.1);
    expect(mape([1], [null])).toBeNull();
  });

  it('linear backtest on a perfect line has ~0 error', () => {
    const line = Array.from({ length: 12 }, (_, i) => 100 + 5 * i);
    const r = backtest('linear', line, 6);
    expect(r.points).toBe(6);
    expect(r.mape!).toBeLessThan(1e-9);
  });

  it('picks seasonal for strongly seasonal data', () => {
    const base = [120, 115, 100, 90, 85, 70, 20, 20, 90, 100, 110, 125];
    const series = Array.from({ length: 18 }, (_, i) => base[i % 12] * (1 - 0.05 * Math.floor(i / 12)));
    expect(rankMethods(series)[0].method).toBe('seasonal');
    const f = forecast(series, 1);
    expect(f.method).toBe('seasonal');
  });

  it('picks linear for a trend without seasonality', () => {
    const line = Array.from({ length: 18 }, (_, i) => 200 + 10 * i);
    expect(rankMethods(line)[0].method).toBe('linear');
  });

  it('confidence band = ± MAPE × forecast', () => {
    const series = [100, 110, 90, 105, 95, 100, 120, 80, 100];
    const f = forecast(series, 1, 'movingAverage');
    const v = f.values[0]!;
    expect(f.upper[0]).toBeCloseTo(v * (1 + f.mape!));
    expect(f.lower[0]).toBeCloseTo(v * (1 - f.mape!));
  });

  it('honours an explicitly chosen method', () => {
    const series = Array.from({ length: 18 }, (_, i) => 200 + 10 * i);
    expect(forecast(series, 1, 'movingAverage').method).toBe('movingAverage');
  });
});
