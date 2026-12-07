// Why the startup ran out of cash: compare the founder's plan with what really happened,
// one cause at a time. Each amount is "cash at this month with only this difference
// minus cash in the plan", so causes overlap a little and need not add up exactly.

import type { AssumptionId, GameState, Params, Struggle } from './types';
import { ASSUMPTION_IDS } from './types';
import { believedParams } from './fog';
import { contextFor } from './model';
import { applyEffect, initialState, project } from './simulate';
import { skillGaps } from './team';

export interface Reason {
  id: AssumptionId | 'skills' | 'events' | 'raise';
  title: string;
  detail: string;
  /** Effect on cash by now vs the plan. Negative = cost you money. */
  amount: number;
}

export interface FailureExplanation {
  month: number;
  planCash: number;
  actualCash: number;
  reasons: Reason[];
  money: {
    team: number;
    other: number;
    acquisition: number;
    cashIn: number;
    lastBurn: number;
    lastCashIn: number;
    customers: number;
    breakEvenCustomers: number | null;
  };
  /** The problem area that cost the most (causes grouped, e.g. visitors + conversion + CAC = finding customers). */
  topStruggle: Struggle | null;
  /** True when the founder named topStruggle at the start. */
  sawItComing: boolean;
}

const WORSE: Record<AssumptionId, string> = {
  monthlyVisitors: 'Fewer people found you than you planned',
  conversionRate: 'Fewer visitors turned into paying customers',
  pricePerMonth: 'Customers paid less than you planned',
  monthlyChurn: 'Customers left faster than you planned',
  monthlyFixedCosts: 'Running costs were higher than you planned',
  costPerNewCustomer: 'Each new customer cost more to win',
};
const BETTER: Record<AssumptionId, string> = {
  monthlyVisitors: 'More people found you than you planned',
  conversionRate: 'More visitors became customers than you planned',
  pricePerMonth: 'Customers paid more than you planned',
  monthlyChurn: 'Customers stayed longer than you planned',
  monthlyFixedCosts: 'Running costs were lower than you planned',
  costPerNewCustomer: 'New customers were cheaper to win',
};
const STRUGGLE_FOR: Partial<Record<Reason['id'], Struggle>> = {
  monthlyVisitors: 'Finding customers',
  conversionRate: 'Finding customers',
  costPerNewCustomer: 'Finding customers',
  pricePerMonth: 'Pricing',
  monthlyChurn: 'Building the product',
  skills: 'Team or co-founder issues',
};

function show(id: AssumptionId, v: number, unit: string): string {
  if (unit.startsWith('rate')) return `${+(v * 100).toFixed(2)}%`;
  if (unit === '€') return `€${Math.round(v).toLocaleString('en-US')}`;
  return Math.round(v).toLocaleString('en-US') + (id === 'monthlyVisitors' ? ' a month' : '');
}

export function explainFailure(g: GameState): FailureExplanation {
  const m = g.state.month;
  const ctx = contextFor(g.setup);
  const believed = believedParams(g.setup.assumptions);
  const clean = initialState(g.setup.startingCash, g.setup.team.size);
  const cashAt = (start: typeof clean, p: Params) => (m === 0 ? start.cash : project(start, p, m, ctx)[m - 1].cash);

  const planCash = cashAt(clean, believed);
  const reasons: Reason[] = [];

  for (const id of ASSUMPTION_IDS) {
    const a = g.setup.assumptions[id];
    const amount = cashAt(clean, { ...believed, [id]: g.truth[id] }) - planCash;
    reasons.push({
      id,
      title: amount < 0 ? WORSE[id] : BETTER[id],
      detail: `${a.label}: you planned ${show(id, believed[id], a.unit)}, reality was ${show(id, g.truth[id], a.unit)}.`,
      amount,
    });
  }

  let withGaps = clean;
  const gaps = skillGaps(g.setup.team.members).filter((x) => x.effect);
  for (const gap of gaps) withGaps = applyEffect(withGaps, gap.effect!, gap.skills.join(' / '));
  const realNoEvents = cashAt(withGaps, g.truth);
  if (gaps.length)
    reasons.push({
      id: 'skills',
      title: 'Your team was missing skills',
      detail: gaps.map((x) => x.text).join(' '),
      amount: realNoEvents - cashAt(clean, g.truth),
    });

  const raised = g.log.reduce((t, e) => t + (e.kind === 'raise' && e.outcome === 'closed' ? e.amount : 0), 0);
  if (raised > 0)
    reasons.push({ id: 'raise', title: 'You raised money', detail: `Investors put in €${raised.toLocaleString('en-US')}.`, amount: raised });

  const events = g.log.filter((e) => e.kind === 'event');
  const eventsAmount = g.state.cash - realNoEvents - raised;
  if (events.length || Math.abs(eventsAmount) > 1)
    reasons.push({
      id: 'events',
      title: eventsAmount < 0 ? 'Market events and your choices cost you' : 'Market events and your choices helped',
      detail: events.length
        ? `${events.length} event${events.length === 1 ? '' : 's'}: ${events.map((e) => e.title).join(', ')}. Team changes count here too.`
        : 'Team changes you made.',
      amount: eventsAmount,
    });

  reasons.sort((a, b) => a.amount - b.amount);
  const significant = reasons.filter((r) => Math.abs(r.amount) >= g.setup.startingCash * 0.02);

  const hist = g.history.slice(1);
  const sum = (f: (h: (typeof hist)[number]) => number) => hist.reduce((t, h) => t + f(h), 0);
  const last = g.state;
  const vat = ctx.vatRate;
  const perCustomer = (g.truth.pricePerMonth * last.priceMultiplier) / (1 + vat);
  const fixedPart = last.spend.team + last.spend.other;

  const byStruggle = new Map<Struggle, number>();
  for (const r of reasons) {
    const st = STRUGGLE_FOR[r.id];
    if (st && r.amount < 0) byStruggle.set(st, (byStruggle.get(st) ?? 0) + r.amount);
  }
  const topStruggle = [...byStruggle].sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;

  return {
    month: m,
    planCash,
    actualCash: g.state.cash,
    reasons: significant,
    money: {
      team: sum((h) => h.spend?.team ?? 0),
      other: sum((h) => h.spend?.other ?? 0),
      acquisition: sum((h) => h.spend?.acquisition ?? 0),
      cashIn: sum((h) => h.cashIn ?? 0),
      lastBurn: last.monthlyBurn,
      lastCashIn: last.cashIn ?? 0,
      customers: last.customers,
      breakEvenCustomers: perCustomer > 0 ? Math.ceil(fixedPart / perCustomer) : null,
    },
    topStruggle,
    sawItComing: !!topStruggle && !!g.setup.struggles?.includes(topStruggle),
  };
}
