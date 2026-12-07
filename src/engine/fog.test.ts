import { describe, expect, it } from 'vitest';
import { fogRange, sampleAssumption } from './fog';
import { mulberry32 } from './rng';
import type { Assumption, EvidenceLevel } from './types';

function assumption(level: EvidenceLevel, extra: Partial<Assumption> = {}): Assumption {
  return {
    id: 'pricePerMonth',
    label: 'Price',
    unit: '€',
    believedValue: 100,
    evidenceLevel: level,
    higherIsWorse: false,
    ...extra,
  };
}

describe('fogRange', () => {
  it.each([
    [0, 10, 150],
    [1, 40, 130],
    [2, 70, 115],
    [3, 90, 110],
  ] as const)('level %i maps to %i..%i%% of believed', (level, min, max) => {
    const r = fogRange(assumption(level));
    expect(r.min).toBeCloseTo(min);
    expect(r.max).toBeCloseTo(max);
  });

  it('peaks slightly below the believed value', () => {
    const r = fogRange(assumption(0));
    expect(r.mode).toBeCloseTo(95);
  });

  it('narrows as evidence rises', () => {
    const widths = ([0, 1, 2, 3] as const).map((l) => {
      const r = fogRange(assumption(l));
      return r.max - r.min;
    });
    for (let i = 1; i < widths.length; i++) expect(widths[i]).toBeLessThan(widths[i - 1]);
  });

  it('mirrors the range for costs so the skew stays pessimistic', () => {
    const r = fogRange(assumption(0, { higherIsWorse: true }));
    expect(r.min).toBeCloseTo(50);
    expect(r.max).toBeCloseTo(190);
    expect(r.mode).toBeCloseTo(105);
  });

  it('centres on the observed value when there is one', () => {
    const r = fogRange(assumption(3, { observedValue: 60 }));
    expect(r.min).toBeCloseTo(54);
    expect(r.max).toBeCloseTo(66);
  });

  it('respects maxValue for rates', () => {
    const r = fogRange(assumption(0, { believedValue: 0.9, maxValue: 1 }));
    expect(r.max).toBe(1);
  });

  it('samples stay inside the range', () => {
    const rng = mulberry32(1);
    const a = assumption(0);
    const { min, max } = fogRange(a);
    for (let i = 0; i < 500; i++) {
      const v = sampleAssumption(a, rng);
      expect(v).toBeGreaterThanOrEqual(min);
      expect(v).toBeLessThanOrEqual(max);
    }
  });
});
