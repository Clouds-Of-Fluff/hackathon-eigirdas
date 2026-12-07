// Drawing event cards and applying their effects.

import type { CountryInfo, EventCard, EventChoice, Effect, Params, StartupState } from './types';
import { EVENT_CATEGORIES } from './types';
import { applyEffect, project } from './simulate';
import type { Rng } from './rng';
import { NEUTRAL_CONTEXT, type SimContext } from './model';

/**
 * Draw at most one event. Cards are checked in a random order and each
 * rolls against its own probability; the first hit wins.
 */
export function drawEvent(cards: EventCard[], rng: Rng): EventCard | null {
  const order = cards.map((c) => ({ c, k: rng() })).sort((a, b) => a.k - b.k);
  for (const { c } of order) {
    if (rng() < c.probability) return c;
  }
  return null;
}

/** Apply the card's base effects plus the chosen response. */
export function applyEventChoice(s: StartupState, card: EventCard, choice: EventChoice): StartupState {
  const afterBase = applyEffect(s, card.effects, card.title);
  return applyEffect(afterBase, choice.effects, `${card.title}: ${choice.label}`);
}

/**
 * Rough cost of an event: cash after `months` with it, minus cash without it,
 * assuming the true world and no other events. Negative = it hurt.
 */
export function estimateImpact(
  before: StartupState,
  after: StartupState,
  truth: Params,
  months = 6,
  ctx: SimContext = NEUTRAL_CONTEXT,
): number {
  const withIt = project(after, truth, months, ctx).at(-1)!.cash;
  const without = project(before, truth, months, ctx).at(-1)!.cash;
  return withIt - without;
}

/** Fill {startup}, {competitor} and {country} placeholders in card text. */
export function renderText(text: string, ctx: { startup: string; competitor: string; country?: string }): string {
  return text
    .replaceAll('{startup}', ctx.startup)
    .replaceAll('{competitor}', ctx.competitor)
    .replaceAll('{country}', ctx.country ?? 'your country');
}

// ---- loading JSON content -------------------------------------------------

const EFFECT_KEYS: (keyof Effect)[] = [
  'costMultiplier',
  'demandMultiplier',
  'priceMultiplier',
  'churn',
  'cash',
  'durationMonths',
  'failsRaise',
  'dilution',
];

/** Pacing: no events in the first months, and a breather after each one. */
export const EVENT_CONFIG = {
  /** No events before this month. */
  graceMonths: 3,
  /** At least this many months between two events. */
  cooldownMonths: 3,
};

/** Whether an event may be drawn this month, given the months of earlier events. */
export function eventAllowed(month: number, eventMonths: number[]): boolean {
  if (month < EVENT_CONFIG.graceMonths) return false;
  const lastEvent = eventMonths.length ? Math.max(...eventMonths) : -Infinity;
  return month - lastEvent >= EVENT_CONFIG.cooldownMonths;
}

function checkEffect(e: unknown, where: string): Effect {
  if (typeof e !== 'object' || e === null) throw new Error(`${where}: effects must be an object`);
  for (const [k, v] of Object.entries(e)) {
    if (!EFFECT_KEYS.includes(k as keyof Effect)) throw new Error(`${where}: unknown effect "${k}"`);
    if (typeof v !== 'number') throw new Error(`${where}: effect "${k}" must be a number`);
  }
  return e as Effect;
}

/** Validate events.json so a broken card fails loudly with a useful message. */
export function loadEventCards(raw: unknown): EventCard[] {
  if (!Array.isArray(raw)) throw new Error('events.json must be an array');
  const ids = new Set<string>();
  return raw.map((c, i) => {
    const where = `events.json card ${c?.id ?? i}`;
    if (typeof c?.id !== 'string' || ids.has(c.id)) throw new Error(`${where}: missing or duplicate id`);
    ids.add(c.id);
    if (typeof c.title !== 'string' || typeof c.description !== 'string')
      throw new Error(`${where}: title and description are required`);
    if (!EVENT_CATEGORIES.includes(c.category)) throw new Error(`${where}: unknown category "${c.category}"`);
    if (typeof c.probability !== 'number' || c.probability < 0 || c.probability > 1)
      throw new Error(`${where}: probability must be between 0 and 1`);
    checkEffect(c.effects, where);
    if (c.basis !== undefined && !['data', 'example', 'assumption'].includes(c.basis.kind))
      throw new Error(`${where}: basis.kind must be data, example or assumption`);
    if (c.probabilityFrom !== undefined && c.probabilityFrom !== 'inflationEpisodes')
      throw new Error(`${where}: unknown probabilityFrom "${c.probabilityFrom}"`);
    if (!Array.isArray(c.choices) || c.choices.length < 1)
      throw new Error(`${where}: needs at least one choice`);
    for (const ch of c.choices) {
      if (typeof ch.id !== 'string' || typeof ch.label !== 'string' || typeof ch.consequence !== 'string')
        throw new Error(`${where}: each choice needs id, label and consequence`);
      checkEffect(ch.effects, `${where} choice ${ch.id}`);
    }
    return c as EventCard;
  });
}

/** Resolve odds that come from country data, e.g. how often inflation took off there. */
export function cardsFor(cards: EventCard[], country: CountryInfo): EventCard[] {
  return cards.map((c) =>
    c.probabilityFrom === 'inflationEpisodes' ? { ...c, probability: country.inflationEpisodesPerMonth } : c,
  );
}
