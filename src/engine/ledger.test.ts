import { describe, expect, it } from 'vitest';
import rawEvents from '../data/events.json';
import { makeAssumptions } from './assumptions';
import { countryInfo } from './countries';
import { loadEventCards } from './events';
import { advanceMonth, newGame, resolveEvent } from './game';
import { choiceImpacts, monthLedger } from './ledger';
import type { GameSetup } from './types';

const cards = loadEventCards(rawEvents);
const base: GameSetup = {
  startupName: 'T',
  idea: '',
  businessType: 'b2b-saas',
  country: countryInfo('LT'),
  startCalendarMonth: 0,
  team: { size: 2, costPerPerson: 2500 },
  startingCash: 80000,
  competitors: ['R'],
  killSwitch: { minRunwayMonths: 0, minPayingCustomers: 0, byMonth: 99 },
  assumptions: makeAssumptions({}, 'b2b-saas'),
  seed: 3,
};

describe('monthLedger', () => {
  it('lines add up to the cash change, including events', () => {
    let g = newGame(base);
    for (let i = 0; i < 12 && g.status === 'playing'; i++) {
      g = advanceMonth(g, cards);
      if (g.pendingEventId) g = resolveEvent(g, cards, cards.find((c) => c.id === g.pendingEventId)!.choices[0].id);
      const l = monthLedger(g)!;
      const sum = l.lines.reduce((t, x) => t + x.amount, 0);
      expect(sum).toBeCloseTo(l.end - l.start, 0);
      expect(l.lines.every((x) => x.why.length > 0)).toBe(true);
    }
  });
});

describe('choiceImpacts', () => {
  it('a bad event costs money and a cash choice shows up as cash', () => {
    const g = newGame(base);
    const card = cards.find((c) => c.id === 'funding-winter')!;
    const r = choiceImpacts(g, card);
    expect(r.eventAlone).toBeLessThan(0);
    expect(r.choices['angel-loan']).toBeGreaterThan(10000);
  });
});
