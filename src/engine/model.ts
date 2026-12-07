// Real-world facts the monthly step needs, separate from the founder's assumptions.
// Built once from the setup; the neutral context turns every real-world effect off.

import type { BusinessType, GameSetup } from './types';
import benchmarks from '../data/benchmarks.json';

/** Game-design numbers that are NOT from data. Kept in one place and listed in the README. */
export const MODEL_CONFIG = {
  /** Extra demand per person hired beyond the starting team (+10%). Game assumption. */
  demandPerExtraPerson: 0.1,
  /** Months from starting a raise to money in the bank. Game assumption. */
  raiseMonths: 4,
  /** A raise asks for this many months of current costs. Common advice, not data. */
  raiseRunwayMonths: 18,
  /** Chance a raise closes: base plus a bonus that grows with monthly revenue. Game assumption. */
  raiseBaseChance: 0.25,
  raiseRevenueBonus: 0.55,
  /** Monthly revenue at which the full bonus applies (€). */
  raiseRevenueForFullBonus: 10000,
  /**
   * How far a gut-feeling guess is pulled toward the benchmark, by evidence level.
   * 0.5 = halfway (on a log scale). Measured values are never pulled.
   */
  benchmarkPull: [0.5, 0.3, 0.1, 0] as const,
  /** Nobody can build the product: you pay outsiders (+15% costs). Game assumption. */
  noTechCostMultiplier: 1.15,
  /** Nobody sells or markets: fewer new customers (−20%). Game assumption. */
  noSalesDemandMultiplier: 0.8,
};

export interface SimContext {
  /** VAT taken out of what customers pay (0 when prices are quoted without VAT). */
  vatRate: number;
  /** Demand by calendar month (Jan..Dec), or null for none. */
  seasonality: number[] | null;
  /** Calendar month of game month 0 (0 = January). */
  startCalendarMonth: number;
  /** Cost growth per month from inflation. */
  monthlyInflation: number;
  /** Months between earning revenue and getting paid. */
  receivablesDelay: number;
  /** Monthly cost of one person, salary and taxes. */
  costPerPerson: number;
  /** Team size at the start; hires above it add demand. */
  baseTeamSize: number;
}

/** No VAT, no seasons, no inflation, no payroll: the plain textbook formula. */
export const NEUTRAL_CONTEXT: SimContext = {
  vatRate: 0,
  seasonality: null,
  startCalendarMonth: 0,
  monthlyInflation: 0,
  receivablesDelay: 0,
  costPerPerson: 0,
  baseTeamSize: 0,
};

export interface BusinessTypeInfo {
  label: string;
  pricesIncludeVat: boolean;
  receivablesDelayMonths: number;
  useRetailSeasonality: boolean;
}

export function businessType(t: BusinessType): BusinessTypeInfo {
  return benchmarks.businessTypes[t];
}

export const annualToMonthly = (annual: number) => Math.pow(1 + annual, 1 / 12) - 1;

export function contextFor(setup: GameSetup): SimContext {
  const bt = businessType(setup.businessType);
  return {
    vatRate: bt.pricesIncludeVat ? setup.country.vatRate : 0,
    seasonality: bt.useRetailSeasonality ? setup.country.seasonality : null,
    startCalendarMonth: setup.startCalendarMonth,
    monthlyInflation: annualToMonthly(setup.country.inflationAnnual),
    receivablesDelay: bt.receivablesDelayMonths,
    costPerPerson: setup.team.costPerPerson,
    baseTeamSize: setup.team.size,
  };
}

/** Demand factor for game month `month` (the month being simulated). */
export function seasonFactor(ctx: SimContext, month: number): number {
  if (!ctx.seasonality) return 1;
  return ctx.seasonality[(ctx.startCalendarMonth + month) % 12] ?? 1;
}
