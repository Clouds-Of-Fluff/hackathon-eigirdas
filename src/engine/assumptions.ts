// Assumption definitions and defaults used by the setup form.

import type { Assumption, AssumptionId, Assumptions, Benchmark, BusinessType } from './types';
import { ASSUMPTION_IDS } from './types';
import benchmarks from '../data/benchmarks.json';

type Def = Omit<Assumption, 'believedValue' | 'evidenceLevel' | 'observedValue' | 'benchmark' | 'verifiedBy'> & {
  defaultValue: number;
};

export const ASSUMPTION_DEFS: Record<AssumptionId, Def> = {
  monthlyVisitors: { id: 'monthlyVisitors', label: 'Monthly visitors', unit: 'people', higherIsWorse: false, defaultValue: 2000 },
  conversionRate: { id: 'conversionRate', label: 'Visitor → paying customer', unit: 'rate (0-1)', higherIsWorse: false, maxValue: 1, defaultValue: 0.02 },
  pricePerMonth: { id: 'pricePerMonth', label: 'Price per month', unit: '€', higherIsWorse: false, defaultValue: 20 },
  monthlyChurn: { id: 'monthlyChurn', label: 'Monthly churn', unit: 'rate (0-1)', higherIsWorse: true, maxValue: 1, defaultValue: 0.08 },
  monthlyFixedCosts: { id: 'monthlyFixedCosts', label: 'Other monthly costs (tools, rent, services)', unit: '€', higherIsWorse: true, defaultValue: 1500 },
  costPerNewCustomer: { id: 'costPerNewCustomer', label: 'Cost per new customer', unit: '€', higherIsWorse: true, defaultValue: 30 },
};

/** Real-world ranges for a business type, by assumption. */
export function benchmarksFor(type: BusinessType): Partial<Record<AssumptionId, Benchmark>> {
  return benchmarks.businessTypes[type].benchmarks as Partial<Record<AssumptionId, Benchmark>>;
}

/**
 * Build assumptions from believed values. Everything starts as a gut feeling.
 * With a business type, each assumption carries its real-world benchmark.
 */
export function makeAssumptions(
  values: Partial<Record<AssumptionId, number>> = {},
  type?: BusinessType,
): Assumptions {
  const bm = type ? benchmarksFor(type) : {};
  const out = {} as Assumptions;
  for (const def of Object.values(ASSUMPTION_DEFS)) {
    const { defaultValue, ...rest } = def;
    out[def.id] = {
      ...rest,
      believedValue: values[def.id] ?? defaultValue,
      evidenceLevel: 0,
      ...(bm[def.id] ? { benchmark: bm[def.id] } : {}),
    };
  }
  return out;
}

/** Guesses more optimistic than what most similar businesses see. */
export function benchmarkWarnings(assumptions: Assumptions): { id: AssumptionId; text: string }[] {
  const out: { id: AssumptionId; text: string }[] = [];
  for (const id of ASSUMPTION_IDS) {
    const a = assumptions[id];
    const b = a.benchmark;
    if (!b || a.observedValue !== undefined) continue;
    const tooGood = a.higherIsWorse ? a.believedValue < b.low : a.believedValue > b.high;
    if (tooGood)
      out.push({
        id,
        text: `${a.label}: you guessed ${fmt(a.believedValue, a.unit)}, but most similar businesses see ${fmt(b.low, a.unit)}–${fmt(b.high, a.unit)} (typical ${fmt(b.typical, a.unit)}).`,
      });
  }
  return out;
}

function fmt(v: number, unit: string): string {
  if (unit.startsWith('rate')) return `${+(v * 100).toFixed(2)}%`;
  if (unit === '€') return `€${Math.round(v).toLocaleString('en-US')}`;
  return Math.round(v).toLocaleString('en-US');
}
