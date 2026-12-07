import { describe, expect, it } from 'vitest';
import { isGameOver, killSwitchTriggers, runwayMonths } from './rules';
import { initialState } from './simulate';

const ks = { minRunwayMonths: 6, minPayingCustomers: 50, byMonth: 6 };

describe('rules', () => {
  it('is game over only when cash is below zero', () => {
    expect(isGameOver({ ...initialState(0) })).toBe(false);
    expect(isGameOver({ ...initialState(-1) })).toBe(true);
  });

  it('computes runway from net burn', () => {
    const s = { ...initialState(12000), monthlyBurn: 5000, monthlyRevenue: 2000 };
    expect(runwayMonths(s)).toBe(4);
  });

  it('does not divide by zero when profitable', () => {
    const s = { ...initialState(1000), monthlyBurn: 100, monthlyRevenue: 500 };
    expect(runwayMonths(s)).toBe(1000);
  });

  it('kill switch stays quiet before byMonth', () => {
    const s = { ...initialState(0), month: 5, customers: 0, monthlyBurn: 1000 };
    expect(killSwitchTriggers(s, ks)).toEqual([]);
  });

  it('kill switch fires on low runway or too few customers', () => {
    const s = { ...initialState(3000), month: 6, customers: 10, monthlyBurn: 1000 };
    expect(killSwitchTriggers(s, ks)).toHaveLength(2);
    const ok = { ...initialState(100000), month: 6, customers: 80, monthlyBurn: 1000 };
    expect(killSwitchTriggers(ok, ks)).toEqual([]);
  });
});
