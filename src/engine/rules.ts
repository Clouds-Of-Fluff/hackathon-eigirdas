// Game over and the founder's own pre-committed kill switch.

import type { KillSwitch, StartupState } from './types';

export function isGameOver(s: StartupState): boolean {
  return s.cash < 0;
}

/** Months of cash left at the current net burn. Used as the HP bar. */
export function runwayMonths(s: StartupState): number {
  return s.cash / Math.max(s.monthlyBurn - s.monthlyRevenue, 1);
}

/** Returns the reasons the kill switch fires, or an empty list if it does not. */
export function killSwitchTriggers(s: StartupState, ks: KillSwitch): string[] {
  if (s.month < ks.byMonth) return [];
  const reasons: string[] = [];
  const runway = runwayMonths(s);
  if (runway < ks.minRunwayMonths)
    reasons.push(`Runway is ${runway.toFixed(1)} months (your minimum: ${ks.minRunwayMonths})`);
  if (s.customers < ks.minPayingCustomers)
    reasons.push(
      `${Math.floor(s.customers)} paying customers (your minimum by month ${ks.byMonth}: ${ks.minPayingCustomers})`,
    );
  return reasons;
}
