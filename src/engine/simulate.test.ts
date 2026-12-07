import { describe, expect, it } from 'vitest';
import { applyEffect, initialState, step } from './simulate';
import type { Params } from './types';

const params: Params = {
  monthlyVisitors: 1000,
  conversionRate: 0.02,
  pricePerMonth: 50,
  monthlyChurn: 0.1,
  monthlyFixedCosts: 5000,
  costPerNewCustomer: 100,
};

describe('step', () => {
  it('computes one month exactly from known inputs', () => {
    const s = { ...initialState(10000), customers: 100 };
    const next = step(s, params);
    // newCustomers = 1000 * 0.02 = 20, churned = 100 * 0.1 = 10
    expect(next.month).toBe(1);
    expect(next.customers).toBeCloseTo(110);
    expect(next.monthlyRevenue).toBeCloseTo(5500); // 110 * 50
    expect(next.monthlyBurn).toBeCloseTo(7000); // 5000 + 20 * 100
    expect(next.cash).toBeCloseTo(8500); // 10000 + 5500 - 7000
  });

  it('applies the cost and demand multipliers', () => {
    const s = applyEffect(initialState(0), { costMultiplier: 2, demandMultiplier: 0.5 }, 'test');
    const next = step(s, params);
    expect(next.customers).toBeCloseTo(10);
    expect(next.monthlyBurn).toBeCloseTo((5000 + 10 * 100) * 2);
  });

  it('ticks down timed effects and removes them when they expire', () => {
    let s = applyEffect(initialState(0), { costMultiplier: 1.5, durationMonths: 2 }, 'test');
    expect(s.costMultiplier).toBe(1.5);
    s = step(s, params);
    expect(s.activeEffects[0].remainingMonths).toBe(1);
    s = step(s, params);
    expect(s.activeEffects).toHaveLength(0);
    expect(s.costMultiplier).toBe(1);
  });

  it('keeps permanent effects', () => {
    let s = applyEffect(initialState(0), { priceMultiplier: 0.7 }, 'test');
    for (let i = 0; i < 12; i++) s = step(s, params);
    expect(s.priceMultiplier).toBe(0.7);
  });

  it('applies one-off cash immediately without adding an active effect', () => {
    const s = applyEffect(initialState(1000), { cash: -400 }, 'test');
    expect(s.cash).toBe(600);
    expect(s.activeEffects).toHaveLength(0);
  });
});
