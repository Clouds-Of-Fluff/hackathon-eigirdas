import { describe, expect, it } from 'vitest';
import rawEvents from '../data/events.json';
import rawQuests from '../data/quests.json';
import { applyEventChoice, drawEvent, loadEventCards, renderText } from './events';
import { loadQuests } from './quests';
import { mulberry32 } from './rng';
import { applyEffect, initialState, step } from './simulate';
import type { Params } from './types';

const cards = loadEventCards(rawEvents);

const params: Params = {
  monthlyVisitors: 1000,
  conversionRate: 0.02,
  pricePerMonth: 50,
  monthlyChurn: 0.1,
  monthlyFixedCosts: 5000,
  costPerNewCustomer: 0, // isolate fixed costs so the multiplier is exact
};

describe('event content', () => {
  it('loads all event cards from JSON', () => {
    expect(cards.length).toBeGreaterThanOrEqual(10);
    for (const c of cards) expect(c.choices.length).toBeGreaterThanOrEqual(2);
  });

  it('loads all quests from JSON', () => {
    expect(loadQuests(rawQuests).length).toBeGreaterThanOrEqual(3);
  });

  it('rejects a card with an unknown effect', () => {
    const bad = [{ ...cards[0], effects: { costMultplier: 2 } }];
    expect(() => loadEventCards(bad)).toThrow(/unknown effect/);
  });
});

describe('inflation card', () => {
  it('raises burn by 15%', () => {
    const inflation = cards.find((c) => c.id === 'inflation-spike')!;
    const base = { ...initialState(50000), customers: 100 };
    const normal = step(base, params);
    const hit = step(applyEffect(base, inflation.effects, inflation.title), params);
    expect(hit.monthlyBurn / normal.monthlyBurn).toBeCloseTo(1.15);
  });

  it('wears off after its duration', () => {
    const inflation = cards.find((c) => c.id === 'inflation-spike')!;
    let s = applyEffect(initialState(50000), inflation.effects, inflation.title);
    for (let i = 0; i < 12; i++) s = step(s, params);
    expect(s.costMultiplier).toBe(1);
  });
});

describe('drawEvent', () => {
  it('is reproducible for the same seed', () => {
    const a = Array.from({ length: 20 }, (_, i) => drawEvent(cards, mulberry32(i))?.id ?? null);
    const b = Array.from({ length: 20 }, (_, i) => drawEvent(cards, mulberry32(i))?.id ?? null);
    expect(a).toEqual(b);
  });

  it('never draws a card with probability 0 and always draws one with probability 1', () => {
    const never = cards.map((c) => ({ ...c, probability: 0 }));
    expect(drawEvent(never, mulberry32(1))).toBeNull();
    const always = [{ ...cards[0], probability: 1 }];
    expect(drawEvent(always, mulberry32(1))?.id).toBe(cards[0].id);
  });
});

describe('applyEventChoice and renderText', () => {
  it('applies base effects and choice effects', () => {
    const card = cards.find((c) => c.id === 'funding-winter')!;
    const loan = card.choices.find((c) => c.id === 'angel-loan')!;
    const s = applyEventChoice(initialState(10000), card, loan);
    expect(s.cash).toBe(10000 - 2000 + 15000);
    expect(s.costMultiplier).toBeCloseTo(1.08);
  });

  it('fills placeholders', () => {
    expect(renderText('{competitor} vs {startup}', { startup: 'A', competitor: 'B' })).toBe('B vs A');
  });
});
