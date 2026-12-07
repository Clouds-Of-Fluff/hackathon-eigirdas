import { describe, expect, it } from 'vitest';
import rawQuests from '../data/quests.json';
import { makeAssumptions } from './assumptions';
import { fogSummary } from './fogText';
import { applyQuest, loadQuests } from './quests';

const quests = loadQuests(rawQuests);

describe('fogSummary', () => {
  it('explains a gut feeling as a wide range and points to quests', () => {
    const a = makeAssumptions({ conversionRate: 0.02 }).conversionRate;
    const s = fogSummary(a, quests);
    expect(s.thickness).toBe('Thick fog');
    expect(s.guess).toBe('2%');
    expect(s.short).toContain('Guess 2%');
    expect(s.quests.length).toBeGreaterThan(0);
  });

  it('gets narrower and stops suggesting done levels after a quest', () => {
    const before = makeAssumptions();
    const q = quests.find((x) => x.id === 'landing-page-waitlist')!;
    const after = applyQuest(before, q, { monthlyVisitors: 2000, conversionRate: 0.02 });
    const s = fogSummary(after.monthlyVisitors, quests);
    expect(s.thickness).toBe('Light mist');
    expect(s.short).toContain('Measured');
    expect(s.quests.find((x) => x.id === 'landing-page-waitlist')).toBeUndefined();
  });
});
