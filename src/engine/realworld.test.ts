import { describe, expect, it } from 'vitest';
import rawEvents from '../data/events.json';
import { benchmarkWarnings, makeAssumptions } from './assumptions';
import { countryInfo, COUNTRY_CODES } from './countries';
import { applyVerified } from './dataSources';
import { cardsFor, loadEventCards } from './events';
import { fogAnchor, sampleParams } from './fog';
import { forecast } from './forecast';
import { advanceMonth, newGame, raiseChance, setTeamSize, startRaise, resolveEvent } from './game';
import { annualToMonthly, contextFor, NEUTRAL_CONTEXT, type SimContext } from './model';
import { applyQuest } from './quests';
import { deriveSeed, mulberry32 } from './rng';
import { initialState, project, step } from './simulate';
import type { GameSetup, Params } from './types';

const params: Params = {
  monthlyVisitors: 1000,
  conversionRate: 0.02,
  pricePerMonth: 50,
  monthlyChurn: 0.1,
  monthlyFixedCosts: 5000,
  costPerNewCustomer: 100,
};
const ctx = (over: Partial<SimContext>): SimContext => ({ ...NEUTRAL_CONTEXT, ...over });
const cards = loadEventCards(rawEvents);

const setup: GameSetup = {
  startupName: 'Test Co',
  idea: 'A test',
  businessType: 'b2c-subscription',
  country: countryInfo('LT'),
  startCalendarMonth: 0,
  team: { size: 2, costPerPerson: 2500 },
  startingCash: 60000,
  competitors: ['Rival'],
  killSwitch: { minRunwayMonths: 0, minPayingCustomers: 0, byMonth: 99 },
  assumptions: makeAssumptions({}, 'b2c-subscription'),
  seed: 7,
};

describe('real-world model', () => {
  it('takes VAT out of consumer prices', () => {
    const s = { ...initialState(0), customers: 100 };
    const next = step(s, params, ctx({ vatRate: 0.21 }));
    expect(next.monthlyRevenue).toBeCloseTo(5500 / 1.21);
  });

  it('scales new customers by the calendar month', () => {
    const season = Array(12).fill(1);
    season[11] = 1.5; // December
    const dec = step(initialState(0), params, ctx({ seasonality: season, startCalendarMonth: 11 }));
    const jan = step(initialState(0), params, ctx({ seasonality: season, startCalendarMonth: 0 }));
    expect(dec.customers).toBeCloseTo(30);
    expect(jan.customers).toBeCloseTo(20);
  });

  it('pays B2B revenue two months late', () => {
    const c = ctx({ receivablesDelay: 2 });
    const noCost = { ...params, monthlyFixedCosts: 0, costPerNewCustomer: 0 };
    const [m1, m2, m3] = project({ ...initialState(0), customers: 100 }, noCost, 3, c);
    expect(m1.cash).toBe(0);
    expect(m2.cash).toBe(0);
    expect(m3.cash).toBeCloseTo(m1.monthlyRevenue);
  });

  it('grows costs with inflation', () => {
    const c = ctx({ monthlyInflation: annualToMonthly(0.12) });
    const path = project(initialState(0), { ...params, costPerNewCustomer: 0 }, 12, c);
    expect(path[11].monthlyBurn).toBeCloseTo(5000 * 1.12);
  });

  it('pays every person on the team', () => {
    const next = step(initialState(0, 3), params, ctx({ costPerPerson: 2000, baseTeamSize: 3 }));
    expect(next.monthlyBurn).toBeCloseTo(5000 + 3 * 2000 + 20 * 100);
  });

  it('hiring costs money and brings some growth', () => {
    const g = setTeamSize(newGame(setup), 3);
    expect(g.state.teamSize).toBe(3);
    expect(g.log.at(-1)).toMatchObject({ kind: 'team', from: 2, to: 3 });
    const c = contextFor(setup);
    const two = step(initialState(0, 2), params, c);
    const three = step(initialState(0, 3), params, c);
    expect(three.monthlyBurn).toBeGreaterThan(two.monthlyBurn);
    expect(three.customers).toBeGreaterThan(two.customers);
  });
});

describe('benchmarks', () => {
  it('pulls an optimistic guess toward what similar businesses see', () => {
    const a = makeAssumptions({ conversionRate: 0.05 }, 'b2c-subscription').conversionRate;
    const anchor = fogAnchor(a);
    expect(anchor).toBeLessThan(0.05);
    expect(anchor).toBeGreaterThan(a.benchmark!.typical);
  });

  it('never pulls a measured value', () => {
    const a = { ...makeAssumptions({}, 'b2c-subscription').conversionRate, observedValue: 0.05, evidenceLevel: 2 as const };
    expect(fogAnchor(a)).toBe(0.05);
  });

  it('warns about guesses better than the benchmark range', () => {
    const w = benchmarkWarnings(makeAssumptions({ conversionRate: 0.05, monthlyChurn: 0.01 }, 'b2c-subscription'));
    expect(w.map((x) => x.id).sort()).toEqual(['conversionRate', 'monthlyChurn']);
  });
});

describe('evidence', () => {
  it('caps typed-in numbers at level 2 and lets verified data reach 3', () => {
    const a = makeAssumptions();
    const q = { id: 'q', title: 'Q', description: '', targets: [{ assumptionId: 'pricePerMonth' as const, toLevel: 3 as const, prompt: '' }] };
    expect(applyQuest(a, q, { pricePerMonth: 9 }).pricePerMonth.evidenceLevel).toBe(2);
    const v = applyVerified(a, 'pricePerMonth', 9, 'Stripe').pricePerMonth;
    expect(v).toMatchObject({ evidenceLevel: 3, verifiedBy: 'Stripe', observedValue: 9 });
  });
});

describe('events from data', () => {
  it('uses the country inflation history for the inflation card odds', () => {
    const lt = cardsFor(cards, countryInfo('LT')).find((c) => c.id === 'inflation-spike')!;
    const de = cardsFor(cards, countryInfo('DE')).find((c) => c.id === 'inflation-spike')!;
    expect(lt.probability).toBeGreaterThan(de.probability);
    expect(lt.probability).toBeLessThan(0.05);
  });

  it('every card says what it is based on', () => {
    for (const c of cards) expect(c.basis?.note, c.id).toBeTruthy();
  });

  it('a funding winter kills a raise in progress', () => {
    let g = startRaise(newGame(setup));
    expect(g.state.raise).not.toBeNull();
    g = { ...g, pendingEventId: 'funding-winter' };
    g = resolveEvent(g, cards, 'focus-revenue');
    expect(g.state.raise).toBeNull();
    expect(g.log.at(-1)).toMatchObject({ kind: 'raise', outcome: 'failed' });
  });
});

describe('fundraising', () => {
  it('ends in money and dilution, or a no, after the raise period', () => {
    let closed = 0;
    for (let seed = 0; seed < 40; seed++) {
      let g = startRaise(newGame({ ...setup, seed }));
      for (let i = 0; i < 4; i++) {
        g = advanceMonth(g, []);
      }
      const end = g.log.find((e) => e.kind === 'raise' && e.outcome !== 'started');
      expect(end, `seed ${seed}`).toBeDefined();
      if (end?.kind === 'raise' && end.outcome === 'closed') {
        closed++;
        expect(g.state.ownership).toBeCloseTo(1 - end.dilution);
      }
    }
    // With no revenue the chance is the base rate (25%): some close, most do not.
    expect(closed).toBeGreaterThan(2);
    expect(closed).toBeLessThan(25);
  });

  it('traction raises the odds', () => {
    expect(raiseChance(20000)).toBeGreaterThan(raiseChance(0));
  });
});

describe('calibration', () => {
  // If the forecast is honest, the true outcome should land inside its P10-P90
  // band about 80% of the time. Truth is drawn from the same fog, so this checks
  // that sampling, percentiles and the model agree.
  it('the P10-P90 band holds the real outcome about 80% of the time', () => {
    const c = contextFor(setup);
    const s0 = initialState(setup.startingCash, setup.team.size);
    let inside = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      const truth = sampleParams(setup.assumptions, mulberry32(deriveSeed(i, 1)));
      const real = project(s0, truth, 12, c)[11].cash;
      const f = forecast(s0, setup.assumptions, deriveSeed(i, 3), 300, 12, c);
      if (real >= f.p10[12] && real <= f.p90[12]) inside++;
    }
    expect(inside / N).toBeGreaterThan(0.72);
    expect(inside / N).toBeLessThan(0.88);
  });

  it('every bundled country builds and plays a year', () => {
    for (const code of COUNTRY_CODES) {
      let g = newGame({ ...setup, country: countryInfo(code) });
      for (let i = 0; i < 12 && g.status === 'playing'; i++) g = advanceMonth(g, []);
      expect(Number.isFinite(g.state.cash), code).toBe(true);
    }
  });
});

describe('event pacing', () => {
  it('gives a quiet start and a breather after each event', async () => {
    const { eventAllowed, EVENT_CONFIG } = await import('./events');
    expect(eventAllowed(EVENT_CONFIG.graceMonths - 1, [])).toBe(false);
    expect(eventAllowed(EVENT_CONFIG.graceMonths, [])).toBe(true);
    expect(eventAllowed(6, [5])).toBe(false);
    expect(eventAllowed(5 + EVENT_CONFIG.cooldownMonths, [5])).toBe(true);
  });

  it('every card has at least one choice with an upside', () => {
    for (const c of cards) {
      const good = c.choices.some(
        (ch) =>
          (ch.effects.cash ?? 0) > 0 ||
          (ch.effects.demandMultiplier ?? 1) > 1 ||
          (ch.effects.priceMultiplier ?? 1) > 1 ||
          (ch.effects.costMultiplier ?? 1) < 1 ||
          (ch.effects.churn ?? 0) < 0,
      );
      expect(good, c.id).toBe(true);
    }
  });
});
