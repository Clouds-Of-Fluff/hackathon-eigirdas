// Assumption definitions and defaults used by the setup form.

import type { Assumption, AssumptionId, Assumptions } from './types';

type Def = Omit<Assumption, 'believedValue' | 'evidenceLevel' | 'observedValue'> & {
  defaultValue: number;
};

export const ASSUMPTION_DEFS: Record<AssumptionId, Def> = {
  monthlyVisitors: { id: 'monthlyVisitors', label: 'Monthly visitors', unit: 'people', higherIsWorse: false, defaultValue: 2000 },
  conversionRate: { id: 'conversionRate', label: 'Visitor → paying customer', unit: 'rate (0-1)', higherIsWorse: false, maxValue: 1, defaultValue: 0.02 },
  pricePerMonth: { id: 'pricePerMonth', label: 'Price per month', unit: '€', higherIsWorse: false, defaultValue: 20 },
  monthlyChurn: { id: 'monthlyChurn', label: 'Monthly churn', unit: 'rate (0-1)', higherIsWorse: true, maxValue: 1, defaultValue: 0.08 },
  monthlyFixedCosts: { id: 'monthlyFixedCosts', label: 'Monthly fixed costs', unit: '€', higherIsWorse: true, defaultValue: 4000 },
  costPerNewCustomer: { id: 'costPerNewCustomer', label: 'Cost per new customer', unit: '€', higherIsWorse: true, defaultValue: 30 },
};

/** Build assumptions from believed values. Everything starts as a gut feeling. */
export function makeAssumptions(values: Partial<Record<AssumptionId, number>> = {}): Assumptions {
  const out = {} as Assumptions;
  for (const def of Object.values(ASSUMPTION_DEFS)) {
    const { defaultValue, ...rest } = def;
    out[def.id] = { ...rest, believedValue: values[def.id] ?? defaultValue, evidenceLevel: 0 };
  }
  return out;
}
