import { describe, expect, it } from 'vitest';
import { makeAssumptions } from './assumptions';
import { countryInfo } from './countries';
import { explainFailure } from './explain';
import { advanceMonth, newGame } from './game';
import { skillGaps } from './team';
import type { GameSetup, GameState } from './types';

const setup: GameSetup = {
  startupName: 'Test Co',
  idea: 'A test',
  businessType: 'b2c-subscription',
  country: countryInfo('LT'),
  startCalendarMonth: 0,
  team: {
    size: 2,
    costPerPerson: 2500,
    members: [
      { name: 'A', role: 'CEO', skills: ['Sales'] },
      { name: 'B', role: 'CTO', skills: ['Product & tech'] },
    ],
  },
  startingCash: 30000,
  competitors: ['Rival'],
  killSwitch: { minRunwayMonths: 0, minPayingCustomers: 0, byMonth: 99 },
  assumptions: makeAssumptions({ conversionRate: 0.05 }, 'b2c-subscription'),
  seed: 11,
  struggles: ['Finding customers'],
};

function runOut(g: GameState): GameState {
  for (let i = 0; i < 60 && g.status === 'playing'; i++) g = advanceMonth(g, []);
  return g;
}

describe('skill gaps', () => {
  it('finds missing skills and only costs money for the ones that matter', () => {
    expect(skillGaps(setup.team.members).map((g) => g.skills[0])).toEqual(['Finance']);
    const noTech = skillGaps([{ name: 'A', role: '', skills: ['Design'] }]);
    expect(noTech.filter((g) => g.effect).length).toBe(2);
  });

  it('a team without tech starts with higher costs', () => {
    const g = newGame({ ...setup, team: { ...setup.team, members: [{ name: 'A', role: '', skills: ['Sales'] }, { name: 'B', role: '', skills: ['Sales'] }] } });
    expect(g.state.costMultiplier).toBeGreaterThan(1);
    expect(g.state.activeEffects[0].source).toContain('Product & tech');
  });
});

describe('explainFailure', () => {
  it('names the optimistic conversion guess as a big reason and links the struggle', () => {
    const g = runOut(newGame(setup));
    expect(g.status).toBe('gameover');
    const why = explainFailure(g);
    expect(why.actualCash).toBeLessThan(0);
    expect(why.planCash).toBeGreaterThan(why.actualCash);
    const conv = why.reasons.find((r) => r.id === 'conversionRate');
    expect(conv?.amount).toBeLessThan(0);
    expect(why.money.team).toBeGreaterThan(0);
    expect(why.money.breakEvenCustomers).toBeGreaterThan(0);
    expect(why.topStruggle).toBe('Finding customers');
    expect(why.sawItComing).toBe(true);
  });

  it('a perfect plan with no events has no assumption reasons', () => {
    let g = newGame(setup);
    g = { ...g, truth: Object.fromEntries(Object.entries(g.setup.assumptions).map(([k, a]) => [k, a.believedValue])) as GameState['truth'] };
    g = runOut(g);
    const why = explainFailure(g);
    expect(why.reasons.filter((r) => r.id !== 'skills' && r.id !== 'events')).toEqual([]);
  });
});
