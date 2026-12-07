import { describe, expect, it } from 'vitest';
import { makeAssumptions } from './assumptions';
import { forecast, forecastHeadline, percentile } from './forecast';
import { initialState } from './simulate';
import type { Assumptions, EvidenceLevel } from './types';
import { ASSUMPTION_IDS } from './types';

const assumptions = makeAssumptions();
const s0 = initialState(30000);

function atLevel(a: Assumptions, level: EvidenceLevel): Assumptions {
  const out = { ...a };
  for (const id of ASSUMPTION_IDS) out[id] = { ...a[id], evidenceLevel: level };
  return out;
}

describe('percentile', () => {
  it('interpolates', () => {
    expect(percentile([0, 10], 0.5)).toBe(5);
    expect(percentile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(percentile([7], 0.9)).toBe(7);
  });
});

describe('forecast', () => {
  const f = forecast(s0, assumptions, 123);

  it('covers today plus 24 months', () => {
    expect(f.months).toHaveLength(25);
    expect(f.p50[0]).toBe(30000);
  });

  it('orders percentiles P10 <= P50 <= P90 every month', () => {
    for (let i = 0; i < f.months.length; i++) {
      expect(f.p10[i]).toBeLessThanOrEqual(f.p50[i]);
      expect(f.p50[i]).toBeLessThanOrEqual(f.p90[i]);
    }
  });

  it('orders run-out months', () => {
    const { p10, p50, p90 } = f.runOut;
    const n = (v: number | null) => v ?? Infinity;
    expect(n(p10)).toBeLessThanOrEqual(n(p50));
    expect(n(p50)).toBeLessThanOrEqual(n(p90));
  });

  it('histogram counts every run once', () => {
    expect(f.runOutHistogram.reduce((a, b) => a + b, 0)).toBe(500);
  });

  it('gives the same result for the same seed', () => {
    expect(forecast(s0, assumptions, 123)).toEqual(f);
    expect(forecast(s0, assumptions, 124)).not.toEqual(f);
  });

  it('narrows when evidence improves', () => {
    const spread = (a: Assumptions) => {
      const r = forecast(s0, a, 9);
      return r.p90[12] - r.p10[12];
    };
    const s0Spread = spread(atLevel(assumptions, 0));
    const s2Spread = spread(atLevel(assumptions, 2));
    const s3Spread = spread(atLevel(assumptions, 3));
    expect(s2Spread).toBeLessThan(s0Spread);
    expect(s3Spread).toBeLessThan(s2Spread);
  });

  it('writes a readable headline', () => {
    expect(forecastHeadline(f)).toMatch(/^Cash (runs out|lasts)/);
  });
});
