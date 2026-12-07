// Plain-language accounts: where last month's cash came from and went,
// and what each choice in an event would do to cash.

import type { EventCard, GameState } from './types';
import { believedParams } from './fog';
import { businessType, contextFor } from './model';
import { applyEffect, project } from './simulate';

export interface LedgerLine {
  label: string;
  amount: number;
  /** Why this number is what it is. */
  why: string;
}

export interface Ledger {
  month: number;
  start: number;
  end: number;
  lines: LedgerLine[];
}

const eur = (n: number) => `€${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
const pct = (m: number) => `${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%`;

/** The cash story of game month `month` (default: the latest). Lines add up to end − start. */
export function monthLedger(g: GameState, month = g.state.month): Ledger | null {
  if (month < 1 || month >= g.history.length) return null;
  const prev = g.history[month - 1];
  const s = g.history[month];
  const bt = businessType(g.setup.businessType);
  const ctx = contextFor(g.setup);
  const inflation = s.costIndex > 1.0005 ? `, ${pct(s.costIndex)} since you started because of inflation` : '';
  const effects = prev.activeEffects.filter((e) => e.costMultiplier !== 1);
  const effectNote = effects.length ? ` Event effects on costs: ${effects.map((e) => `${e.source} ${pct(e.costMultiplier)}`).join(', ')}.` : '';

  const customersWhy =
    s.receivables.length > 0 || ctx.receivablesDelay > 0
      ? `Businesses pay invoices about ${ctx.receivablesDelay} months late, so this is money earned in month ${Math.max(0, month - ctx.receivablesDelay)}. Earned this month: ${eur(s.monthlyRevenue)} from ${Math.floor(s.customers)} customers.`
      : `${Math.floor(s.customers)} paying customers${bt.pricesIncludeVat ? `, after ${Math.round(ctx.vatRate * 100)}% VAT goes to the state` : ''}.`;

  const lines: LedgerLine[] = [
    { label: 'From customers', amount: s.cashIn, why: customersWhy },
    {
      label: 'Team',
      amount: -s.spend.team,
      why: `${prev.teamSize} ${prev.teamSize === 1 ? 'person' : 'people'} × ${eur(g.setup.team.costPerPerson)}${inflation}.${effectNote}`,
    },
    { label: 'Other costs', amount: -s.spend.other, why: `Tools, rent and services${inflation}.${effectNote}` },
    {
      label: 'Winning new customers',
      amount: -s.spend.acquisition,
      why:
        s.newCustomers >= 0.5
          ? `${Math.round(s.newCustomers)} new customers, about ${eur(s.spend.acquisition / s.newCustomers)} each in ads and sales time.`
          : 'No new customers this month.',
    },
    ...s.oneOffs.map((o) => ({ label: o.source, amount: o.amount, why: 'A one-off payment from an event or a decision.' })),
  ];
  return { month, start: prev.cash, end: s.cash, lines: lines.filter((l) => Math.abs(l.amount) >= 0.5) };
}

export interface ChoiceImpact {
  /** Cash change over the next 6 months from the event alone, vs no event. */
  eventAlone: number;
  /** Per choice: extra cash over 6 months vs taking the event and doing nothing else. */
  choices: Record<string, number>;
  months: number;
}

/**
 * Estimates use the founder's own numbers (believed or measured), not the hidden truth,
 * so they are as good as the evidence behind them.
 */
export function choiceImpacts(g: GameState, card: EventCard, months = 6): ChoiceImpact {
  const p = believedParams(g.assumptions);
  const ctx = contextFor(g.setup);
  const cashAfter = (st: typeof g.state) => project(st, p, months, ctx).at(-1)!.cash;
  const without = cashAfter(g.state);
  const base = applyEffect(g.state, card.effects, card.title);
  const withEvent = cashAfter(base);
  const choices: Record<string, number> = {};
  for (const ch of card.choices) choices[ch.id] = cashAfter(applyEffect(base, ch.effects, ch.label)) - withEvent;
  return { eventAlone: withEvent - without, choices, months };
}
