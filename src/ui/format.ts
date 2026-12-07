import type { Effect, EventCategory, EvidenceLevel } from '../engine/types';

export function money(n: number): string {
  const sign = n < 0 ? '−' : '';
  return `${sign}€${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
}

export function num(n: number, digits = 0): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits });
}

/** Placeholder icon per category. */
export const CATEGORY_ICON: Record<EventCategory, string> = {
  'PESTEL-Political': '🏛️',
  'PESTEL-Economic': '💶',
  'PESTEL-Social': '📱',
  'PESTEL-Technological': '🤖',
  'PESTEL-Environmental': '🌱',
  'PESTEL-Legal': '⚖️',
  'FiveForces-Rivalry': '⚔️',
  'FiveForces-NewEntrants': '🚪',
  'FiveForces-Substitutes': '🔁',
  'FiveForces-BuyerPower': '🧾',
  'FiveForces-SupplierPower': '🏭',
  Internal: '🧠',
};

export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  0: 'Gut feeling',
  1: 'Talked to people',
  2: 'Tested',
  3: 'Paying data',
};

const pct = (m: number) => `${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%`;

/** Human summary of an effect, e.g. "Costs +20%, demand −10% for 6 months". */
export function describeEffect(e: Effect): string {
  const parts: string[] = [];
  if (e.cash) parts.push(`${e.cash > 0 ? '+' : ''}${money(e.cash)} cash`);
  if (e.costMultiplier !== undefined) parts.push(`costs ${pct(e.costMultiplier)}`);
  if (e.demandMultiplier !== undefined) parts.push(`demand ${pct(e.demandMultiplier)}`);
  if (e.priceMultiplier !== undefined) parts.push(`price ${pct(e.priceMultiplier)}`);
  if (e.churn !== undefined) parts.push(`churn ${e.churn > 0 ? '+' : '−'}${Math.round(Math.abs(e.churn) * 100)} pts`);
  if (parts.length === 0) return 'No direct effect';
  const lasting = e.costMultiplier ?? e.demandMultiplier ?? e.priceMultiplier ?? e.churn;
  const tail =
    lasting === undefined ? '' : e.durationMonths ? ` for ${e.durationMonths} month${e.durationMonths === 1 ? '' : 's'}` : ' (permanent)';
  const s = parts.join(', ') + tail;
  return s[0].toUpperCase() + s.slice(1);
}
