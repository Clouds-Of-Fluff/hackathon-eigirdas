// The founding team: who covers which skill, and what a missing skill costs.

import type { Effect, Skill, TeamMember } from './types';
import { MODEL_CONFIG } from './model';

export interface SkillGap {
  skills: Skill[];
  text: string;
  /** Permanent effect on the game, if any (game assumption, see MODEL_CONFIG). */
  effect?: Effect;
}

export function coveredSkills(members: TeamMember[]): Set<Skill> {
  return new Set(members.flatMap((m) => m.skills));
}

/** Gaps in the founding team. Empty when no members were entered. */
export function skillGaps(members: TeamMember[] | undefined): SkillGap[] {
  if (!members || members.length === 0) return [];
  const has = coveredSkills(members);
  const gaps: SkillGap[] = [];
  if (!has.has('Product & tech'))
    gaps.push({
      skills: ['Product & tech'],
      text: 'Nobody can build the product. You will pay freelancers or agencies: costs +15%.',
      effect: { costMultiplier: MODEL_CONFIG.noTechCostMultiplier },
    });
  if (!has.has('Sales') && !has.has('Marketing'))
    gaps.push({
      skills: ['Sales', 'Marketing'],
      text: 'Nobody sells or markets. Fewer people find you: new customers −20%.',
      effect: { demandMultiplier: MODEL_CONFIG.noSalesDemandMultiplier },
    });
  if (!has.has('Finance'))
    gaps.push({ skills: ['Finance'], text: 'Nobody owns the numbers. Watch the runway yourself.' });
  return gaps;
}
