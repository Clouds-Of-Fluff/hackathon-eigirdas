// Real-world quests: completing one raises evidence and narrows the fog.

import type { AssumptionId, Assumptions, EvidenceLevel, Quest } from './types';
import { ASSUMPTION_IDS } from './types';

/**
 * Apply a completed quest. Each target assumption moves up to the quest's level
 * (never down) and records the number the player observed.
 * Self-reported numbers count as "tested" at most (level 2). Level 3 needs
 * verified data from a connected source (see dataSources.ts).
 */
/** Highest evidence a number the player typed in can reach. */
export const SELF_REPORTED_MAX: EvidenceLevel = 2;

export function applyQuest(
  assumptions: Assumptions,
  quest: Quest,
  observed: Partial<Record<AssumptionId, number>>,
): Assumptions {
  const next = { ...assumptions };
  for (const t of quest.targets) {
    const a = next[t.assumptionId];
    const value = observed[t.assumptionId];
    next[t.assumptionId] = {
      ...a,
      evidenceLevel: Math.max(a.evidenceLevel, Math.min(t.toLevel, SELF_REPORTED_MAX)) as EvidenceLevel,
      observedValue: value !== undefined && Number.isFinite(value) ? value : a.observedValue,
    };
  }
  return next;
}

/** Validate quests.json. */
export function loadQuests(raw: unknown): Quest[] {
  if (!Array.isArray(raw)) throw new Error('quests.json must be an array');
  const ids = new Set<string>();
  return raw.map((q, i) => {
    const where = `quests.json quest ${q?.id ?? i}`;
    if (typeof q?.id !== 'string' || ids.has(q.id)) throw new Error(`${where}: missing or duplicate id`);
    ids.add(q.id);
    if (typeof q.title !== 'string' || typeof q.description !== 'string')
      throw new Error(`${where}: title and description are required`);
    if (!Array.isArray(q.targets) || q.targets.length === 0) throw new Error(`${where}: needs targets`);
    for (const t of q.targets) {
      if (!ASSUMPTION_IDS.includes(t.assumptionId)) throw new Error(`${where}: unknown assumption "${t.assumptionId}"`);
      if (![0, 1, 2, 3].includes(t.toLevel)) throw new Error(`${where}: toLevel must be 0-3`);
      if (typeof t.prompt !== 'string') throw new Error(`${where}: each target needs a prompt`);
    }
    return q as Quest;
  });
}
