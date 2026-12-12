import { describe, expect, it } from 'vitest';
import {
  offHoursPerNight,
  percentChange,
  reductionPercent,
  savedCo2,
  savedKwh,
  savedMnt,
  targetProgress,
  treeEquivalent,
} from './calc';

describe('offHoursPerNight', () => {
  it('18:00 → 08:00 is 14 h', () => expect(offHoursPerNight(18, 8)).toBe(14));
  it('24:00 → 08:00 is 8 h', () => expect(offHoursPerNight(24, 8)).toBe(8));
  it('handles half hours', () => expect(offHoursPerNight(21.5, 8)).toBe(10.5));
  it('rejects invalid hours', () => expect(() => offHoursPerNight(25, 8)).toThrow(RangeError));
});

describe('savedKwh', () => {
  it('pcCount × W × h × days / 1000', () => {
    // 100 PCs × 60 W × 14 h × 30 days = 2520 kWh
    expect(savedKwh(100, 60, 14, 30)).toBe(2520);
  });
  it('is 0 when any factor is 0', () => {
    expect(savedKwh(0, 60, 14, 30)).toBe(0);
    expect(savedKwh(100, 60, 0, 30)).toBe(0);
  });
  it('never negative', () => expect(savedKwh(-5, 60, 10, 30)).toBe(0));
});

describe('money and CO₂', () => {
  it('savedMnt = kWh × tariff', () => expect(savedMnt(2520, 250)).toBe(630000));
  it('savedCo2 = kWh × factor', () => expect(savedCo2(1000, 0.9)).toBeCloseTo(900));
  it('tree equivalent', () => {
    expect(treeEquivalent(220, 22)).toBe(10);
    expect(treeEquivalent(220, 0)).toBe(0);
  });
});

describe('percent helpers', () => {
  it('percentChange', () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(90, 100)).toBeCloseTo(-10);
    expect(percentChange(5, 0)).toBeNull();
  });
  it('reductionPercent is the negated change', () => {
    expect(reductionPercent(90, 100)).toBeCloseTo(10);
  });
  it('targetProgress is clamped 0..1', () => {
    expect(targetProgress(5, 10)).toBe(0.5);
    expect(targetProgress(15, 10)).toBe(1);
    expect(targetProgress(-3, 10)).toBe(0);
  });
});
