// Plain-language descriptions of the fog, for the map, the zone card and the Oracle.

import type { Assumption, AssumptionId, Quest } from './types';
import { fogRange } from './fog';

/** The question each fog zone hides, in plain words. */
export const FOG_QUESTION: Record<AssumptionId, string> = {
  monthlyVisitors: 'How many people will find you each month?',
  conversionRate: 'How many visitors will actually pay?',
  pricePerMonth: 'How much will customers really pay?',
  monthlyChurn: 'How many customers will leave each month?',
  monthlyFixedCosts: 'How much will running the company cost?',
  costPerNewCustomer: 'How much will each new customer cost to win?',
};

export const FOG_THICKNESS = ['Thick fog', 'Patchy fog', 'Light mist', 'Clear'] as const;

export function formatValue(a: Assumption, v: number): string {
  if (a.unit.startsWith('rate')) return `${+(v * 100).toFixed(v < 0.01 ? 2 : 1)}%`;
  if (a.unit === '€') return `€${Math.round(v).toLocaleString('en-US')}`;
  return Math.round(v).toLocaleString('en-US');
}

export interface FogSummary {
  question: string;
  thickness: string;
  guess: string;
  range: string;
  /** "could be 10x apart" style hint on how unsure this is. */
  spread: string;
  /** Short map label, e.g. "Guess 2% · could be 0.1%–1.4%". */
  short: string;
  quests: Quest[];
}

export function fogSummary(a: Assumption, quests: Quest[]): FogSummary {
  const r = fogRange(a);
  const guess = formatValue(a, a.observedValue ?? a.believedValue);
  const range = `${formatValue(a, r.min)}–${formatValue(a, r.max)}`;
  const ratio = r.min > 0 ? r.max / r.min : Infinity;
  const spread =
    a.evidenceLevel === 3
      ? 'You know this number.'
      : ratio >= 5
        ? `The high end is ${Number.isFinite(ratio) ? `${Math.round(ratio)}×` : 'many times'} the low end: a wild guess.`
        : `The high end is ${ratio.toFixed(1)}× the low end.`;
  return {
    question: FOG_QUESTION[a.id],
    thickness: FOG_THICKNESS[a.evidenceLevel],
    guess,
    range,
    spread,
    short: a.evidenceLevel === 3 ? `Known: ${guess}` : `${a.observedValue !== undefined ? 'Measured' : 'Guess'} ${guess} · really ${range}?`,
    quests: quests.filter((q) => q.targets.some((t) => t.assumptionId === a.id && t.toLevel > a.evidenceLevel)),
  };
}
