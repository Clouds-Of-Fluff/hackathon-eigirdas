// One month of the startup. Pure and deterministic: randomness lives in the params.

import type { ActiveEffect, Effect, Params, StartupState } from './types';
import { NEUTRAL_CONTEXT, MODEL_CONFIG, seasonFactor, type SimContext } from './model';

export function initialState(startingCash: number, teamSize = 0): StartupState {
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
    teamSize,
    receivables: [],
    costIndex: 1,
    ownership: 1,
    raise: null,
    spend: { team: 0, other: 0, acquisition: 0 },
    cashIn: 0,
    newCustomers: 0,
    oneOffs: [],
  };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Advance one month, then tick down active effects.
 * With the neutral context this is the plain formula:
 *   new customers = visitors x conversion; revenue = customers x price;
 *   burn = fixed costs + new customers x acquisition cost.
 * The real-world context adds seasons, VAT, inflation, payroll and late payment.
 */
export function step(s: StartupState, p: Params, ctx: SimContext = NEUTRAL_CONTEXT): StartupState {
  const churnRate = clamp01(p.monthlyChurn + s.churnDelta);
  const teamBoost = 1 + MODEL_CONFIG.demandPerExtraPerson * Math.max(0, s.teamSize - ctx.baseTeamSize);
  const newCustomers =
    p.monthlyVisitors * p.conversionRate * s.demandMultiplier * seasonFactor(ctx, s.month) * teamBoost;
  const churned = s.customers * churnRate;
  const customers = Math.max(0, s.customers + newCustomers - churned);
  // What customers pay, minus the VAT that goes to the state.
  const monthlyRevenue = (customers * p.pricePerMonth * s.priceMultiplier) / (1 + ctx.vatRate);
  const costIndex = s.costIndex * (1 + ctx.monthlyInflation);
  const spend = {
    team: s.teamSize * ctx.costPerPerson * costIndex * s.costMultiplier,
    other: p.monthlyFixedCosts * costIndex * s.costMultiplier,
    acquisition: newCustomers * p.costPerNewCustomer * s.costMultiplier,
  };
  const monthlyBurn = spend.team + spend.other + spend.acquisition;
  // B2B invoices are paid months later: cash in is revenue from `receivablesDelay` months ago.
  const queue = [...s.receivables, monthlyRevenue];
  const cashIn = queue.length > ctx.receivablesDelay ? queue.shift()! : 0;
  const cash = s.cash + cashIn - monthlyBurn;

  return tickEffects({
    ...s,
    month: s.month + 1,
    cash,
    customers,
    monthlyRevenue,
    monthlyBurn,
    costIndex,
    receivables: queue,
    spend,
    cashIn,
    newCustomers,
    oneOffs: [],
  });
}

/** Run several months with fixed params. Returns every state after month 0. */
export function project(
  s: StartupState,
  p: Params,
  months: number,
  ctx: SimContext = NEUTRAL_CONTEXT,
): StartupState[] {
  const out: StartupState[] = [];
  let cur = s;
  for (let i = 0; i < months; i++) {
    cur = step(cur, p, ctx);
    out.push(cur);
  }
  return out;
}

/** Apply an event or choice effect: cash now, multipliers as an active effect. */
export function applyEffect(s: StartupState, e: Effect, source: string): StartupState {
  let next: StartupState = {
    ...s,
    cash: s.cash + (e.cash ?? 0),
    oneOffs: e.cash ? [...(s.oneOffs ?? []), { source, amount: e.cash }] : s.oneOffs,
    ownership: e.dilution ? s.ownership * (1 - e.dilution) : s.ownership,
  };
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
