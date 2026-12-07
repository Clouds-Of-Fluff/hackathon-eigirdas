// Points and tiers. Rise/Dig use each option's score; Origins/Next rank options by year.

import { GAMES } from './games';
import type { Option, Question, Tier } from './types';

/** Points by year rank: best = 100, then 60, 30, 0. */
export const YEAR_RANK_POINTS = [100, 60, 30, 0] as const;

/** Points per option id for a year question. 'oldest' or 'newest' wins. */
export function yearRankPoints(options: Option[], rule: 'oldest' | 'newest'): Record<string, number> {
  const sorted = [...options].sort((a, b) =>
    rule === 'oldest' ? (a.year ?? 0) - (b.year ?? 0) : (b.year ?? 0) - (a.year ?? 0),
  );
  const out: Record<string, number> = {};
  sorted.forEach((o, i) => (out[o.id] = YEAR_RANK_POINTS[i] ?? 0));
  return out;
}

/** Points for every option of a question. */
export function optionPoints(q: Question): Record<string, number> {
  const rule = GAMES[q.game].rule;
  if (rule !== 'score') return yearRankPoints(q.options, rule);
  const out: Record<string, number> = {};
  for (const o of q.options) out[o.id] = o.score ?? 0;
  return out;
}

/** Points for picking optionId; null (timeout) or an unknown id scores 0. */
export function pointsFor(q: Question, optionId: string | null): number {
  if (optionId === null) return 0;
  return optionPoints(q)[optionId] ?? 0;
}

export function tierFor(points: number): Tier {
  if (points >= 100) return 'perfect';
  if (points >= 80) return 'excellent';
  if (points >= 60) return 'great';
  if (points >= 30) return 'ok';
  return 'weak';
}

export const TIERS: Record<Tier, { label: string; square: string; range: string }> = {
  perfect: { label: 'Perfect', square: '🟨', range: '100' },
  excellent: { label: 'Excellent', square: '🟩', range: '80–99' },
  great: { label: 'Great', square: '🟦', range: '60–79' },
  ok: { label: 'OK', square: '⬜', range: '30–59' },
  weak: { label: 'Weak', square: '⬛', range: '0–29' },
};

/** Options sorted best first. */
export function bestFirst(q: Question): Option[] {
  const pts = optionPoints(q);
  return [...q.options].sort((a, b) => pts[b.id] - pts[a.id]);
}
