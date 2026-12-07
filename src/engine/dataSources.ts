// Verified evidence: numbers pulled from a connected system instead of typed in.
// Only verified numbers reach evidence level 3 ("Paying data").
// STUB: no source is connected yet. A real one would use OAuth and read e.g.
// Stripe subscriptions (price, churn) or Google Analytics (visitors).

import type { AssumptionId, Assumptions } from './types';

export interface DataSource {
  id: string;
  name: string;
  /** Which assumptions this source can verify. */
  provides: AssumptionId[];
  /** Not connected in this build. */
  available: false;
}

export const DATA_SOURCES: DataSource[] = [
  { id: 'stripe', name: 'Stripe', provides: ['pricePerMonth', 'monthlyChurn', 'conversionRate'], available: false },
  { id: 'google-analytics', name: 'Google Analytics', provides: ['monthlyVisitors', 'conversionRate'], available: false },
  { id: 'bank', name: 'Bank account (open banking)', provides: ['monthlyFixedCosts', 'costPerNewCustomer'], available: false },
];

/** Record a verified value. The only way to reach evidence level 3. */
export function applyVerified(
  assumptions: Assumptions,
  id: AssumptionId,
  value: number,
  sourceName: string,
): Assumptions {
  return {
    ...assumptions,
    [id]: { ...assumptions[id], observedValue: value, evidenceLevel: 3, verifiedBy: sourceName },
  };
}
