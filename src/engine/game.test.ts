import { describe, expect, it } from 'vitest';
import rawEvents from '../data/events.json';
import rawQuests from '../data/quests.json';
import { makeAssumptions } from './assumptions';
import { loadEventCards } from './events';
import {
  advanceMonth,
  completeQuest,
  decideKillSwitch,
  gameForecast,
  newGame,
  resolveEvent,
} from './game';
import { loadQuests } from './quests';
import { countryInfo } from './countries';
import type { GameSetup, GameState } from './types';

const cards = loadEventCards(rawEvents);
const quests = loadQuests(rawQuests);

const setup: GameSetup = {
  startupName: 'Test Co',
  idea: 'A test',
  businessType: 'b2c-subscription',
  country: countryInfo('LT'),
  startCalendarMonth: 0,
  team: { size: 2, costPerPerson: 2500 },
  startingCash: 60000,
  competitors: ['Rival'],
  killSwitch: { minRunwayMonths: 3, minPayingCustomers: 10, byMonth: 6 },
  assumptions: makeAssumptions({}, 'b2c-subscription'),
  seed: 2024,
};

/** Play n months, always picking the first choice and persevering. */
function play(g: GameState, months: number): GameState {
  for (let i = 0; i < months && g.status === 'playing'; i++) {
    g = advanceMonth(g, cards);
    if (g.pendingEventId) g = resolveEvent(g, cards, cards.find((c) => c.id === g.pendingEventId)!.choices[0].id);
    if (g.killSwitch.status === 'pending') g = decideKillSwitch(g, 'persevere', 'test');
  }
  return g;
}

describe('game', () => {
  it('the same seed gives the same playthrough', () => {
    const a = play(newGame(setup), 12);
    const b = play(newGame(setup), 12);
    expect(a).toEqual(b);
  });

  it('different seeds give different hidden worlds', () => {
    expect(newGame(setup).truth).not.toEqual(newGame({ ...setup, seed: 1 }).truth);
  });

  it('plays 12 months, records history and draws events', () => {
    const g = play(newGame(setup), 12);
    expect(g.history.length).toBeGreaterThan(1);
    expect(g.history[0].month).toBe(0);
    if (g.status === 'playing') expect(g.state.month).toBe(12);
  });

  it('will not advance while an event is waiting for a choice', () => {
    let g = newGame(setup);
    for (let i = 0; i < 40 && !g.pendingEventId && g.status === 'playing'; i++) g = advanceMonth(g, cards);
    if (g.pendingEventId) expect(advanceMonth(g, cards)).toBe(g);
  });

  it('completing a quest raises evidence and narrows the forecast', () => {
    const g = newGame(setup);
    const quest = quests.find((q) => q.id === 'three-pre-orders')!;
    const after = completeQuest(g, quest, { pricePerMonth: 20, conversionRate: 0.006 });
    // Typed-in numbers stop at level 2: level 3 needs verified data.
    expect(after.assumptions.pricePerMonth.evidenceLevel).toBe(2);
    expect(after.assumptions.pricePerMonth.observedValue).toBe(20);
    const spread = (x: GameState) => {
      const f = gameForecast(x);
      return f.p90[12] - f.p10[12];
    };
    expect(spread(after)).toBeLessThan(spread(g));
  });

  it('pauses on the kill switch and logs the decision', () => {
    // Nobody will reach 1,000,000 customers by month 1, so it must fire.
    let g = newGame({ ...setup, killSwitch: { minRunwayMonths: 0, minPayingCustomers: 1e6, byMonth: 1 } });
    for (let i = 0; i < 3 && g.killSwitch.status !== 'pending'; i++) {
      g = advanceMonth(g, cards);
      if (g.pendingEventId) g = resolveEvent(g, cards, cards.find((c) => c.id === g.pendingEventId)!.choices[0].id);
    }
    expect(g.killSwitch.status).toBe('pending');
    expect(advanceMonth(g, cards)).toBe(g);
    g = decideKillSwitch(g, 'pivot', 'No traction');
    expect(g.killSwitch.status).toBe('decided');
    expect(g.log.at(-1)).toMatchObject({ kind: 'killSwitch', decision: 'pivot', reason: 'No traction' });
  });

  it('ends the game when cash goes negative', () => {
    const g = play(newGame({ ...setup, startingCash: 100 }), 24);
    expect(g.status).toBe('gameover');
    expect(g.state.cash).toBeLessThan(0);
  });
});
