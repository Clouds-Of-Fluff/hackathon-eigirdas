// One month of the startup. Pure and deterministic: randomness lives in the params.

import type { ActiveEffect, Effect, Params, StartupState } from './types';

export function initialState(startingCash: number): StartupState {
  return {
    month: 0,
    cash: startingCash,
    customers: 0,
    monthlyRevenue: 0,
    monthlyBurn: 0,
    costMultiplier: 1,
    demandMultiplier: 1,
    priceMultiplier: 1,
    churnDelta: 0,
    activeEffects: [],
  };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Advance one month, then tick down active effects. */
export function step(s: StartupState, p: Params): StartupState {
  const churnRate = clamp01(p.monthlyChurn + s.churnDelta);
  const newCustomers = p.monthlyVisitors * p.conversionRate * s.demandMultiplier;
  const churned = s.customers * churnRate;
  const customers = Math.max(0, s.customers + newCustomers - churned);
  const monthlyRevenue = customers * p.pricePerMonth * s.priceMultiplier;
  const monthlyBurn = (p.monthlyFixedCosts + newCustomers * p.costPerNewCustomer) * s.costMultiplier;
  const cash = s.cash + monthlyRevenue - monthlyBurn;

  return tickEffects({
    ...s,
    month: s.month + 1,
    cash,
    customers,
    monthlyRevenue,
    monthlyBurn,
  });
}

/** Run several months with fixed params. Returns every state after month 0. */
export function project(s: StartupState, p: Params, months: number): StartupState[] {
  const out: StartupState[] = [];
  let cur = s;
  for (let i = 0; i < months; i++) {
    cur = step(cur, p);
    out.push(cur);
  }
  return out;
}

/** Apply an event or choice effect: cash now, multipliers as an active effect. */
export function applyEffect(s: StartupState, e: Effect, source: string): StartupState {
  let next: StartupState = { ...s, cash: s.cash + (e.cash ?? 0) };
  const lasting =
    e.costMultiplier !== undefined ||
    e.demandMultiplier !== undefined ||
    e.priceMultiplier !== undefined ||
    e.churn !== undefined;
  if (lasting) {
    const active: ActiveEffect = {
      source,
      costMultiplier: e.costMultiplier ?? 1,
      demandMultiplier: e.demandMultiplier ?? 1,
      priceMultiplier: e.priceMultiplier ?? 1,
      churnDelta: e.churn ?? 0,
      remainingMonths: e.durationMonths ?? null,
    };
    next = withEffects(next, [...s.activeEffects, active]);
  }
  return next;
}

function tickEffects(s: StartupState): StartupState {
  const effects = s.activeEffects
    .map((e) => (e.remainingMonths === null ? e : { ...e, remainingMonths: e.remainingMonths - 1 }))
    .filter((e) => e.remainingMonths === null || e.remainingMonths > 0);
  return withEffects(s, effects);
}

/** Recompute the combined multipliers from the list of active effects. */
function withEffects(s: StartupState, activeEffects: ActiveEffect[]): StartupState {
  let costMultiplier = 1;
  let demandMultiplier = 1;
  let priceMultiplier = 1;
  let churnDelta = 0;
  for (const e of activeEffects) {
    costMultiplier *= e.costMultiplier;
    demandMultiplier *= e.demandMultiplier;
    priceMultiplier *= e.priceMultiplier;
    churnDelta += e.churnDelta;
  }
  return { ...s, activeEffects, costMultiplier, demandMultiplier, priceMultiplier, churnDelta };
}
