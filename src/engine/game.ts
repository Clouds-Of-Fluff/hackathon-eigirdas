// The turn loop as pure functions: (game, input) -> new game.
// The UI only calls these and renders the result.

import type { AssumptionId, EventCard, GameSetup, GameState, Quest } from './types';
import { ASSUMPTION_IDS } from './types';
import { believedParams, sampleParams } from './fog';
import { deriveSeed, mulberry32 } from './rng';
import { applyEffect, initialState, project, step } from './simulate';
import { skillGaps } from './team';
import { applyEventChoice, cardsFor, drawEvent, estimateImpact, eventAllowed } from './events';
import { contextFor, MODEL_CONFIG } from './model';
import { isGameOver, killSwitchTriggers } from './rules';
import { applyQuest } from './quests';
import { forecast, FORECAST_HORIZON } from './forecast';
import benchmarks from '../data/benchmarks.json';

// Separate random streams so e.g. completing a quest never changes which events you get.
const STREAM_TRUTH = 1;
const STREAM_EVENTS = 2;
const STREAM_FORECAST = 3;
const STREAM_RAISE = 4;

export function newGame(setup: GameSetup): GameState {
  const truth = sampleParams(setup.assumptions, mulberry32(deriveSeed(setup.seed, STREAM_TRUTH)));
  let s0 = initialState(setup.startingCash, setup.team.size);
  for (const gap of skillGaps(setup.team.members))
    if (gap.effect) s0 = applyEffect(s0, gap.effect, `Missing skill: ${gap.skills.join(' / ')}`);
  // The founder's plan: their beliefs, no skill gaps, no events.
  const plan = project(
    initialState(setup.startingCash, setup.team.size),
    believedParams(setup.assumptions),
    FORECAST_HORIZON,
    contextFor(setup),
  );
  return {
    setup,
    assumptions: setup.assumptions,
    truth,
    state: s0,
    history: [s0],
    plannedPath: [s0.cash, ...plan.map((s) => s.cash)],
    pendingEventId: null,
    killSwitch: { status: 'armed', triggers: [] },
    completedQuests: [],
    log: [],
    status: 'playing',
  };
}

export function canAdvance(g: GameState): boolean {
  return g.status === 'playing' && g.pendingEventId === null && g.killSwitch.status !== 'pending';
}

/** Step the true world one month and maybe draw an event. */
export function advanceMonth(g: GameState, cards: EventCard[]): GameState {
  if (!canAdvance(g)) return g;
  let next = tickRaise({ ...g, state: step(g.state, g.truth, contextFor(g.setup)) });
  const state = next.state;
  next = { ...next, history: [...g.history, state] };
  if (isGameOver(state)) return { ...next, status: 'gameover' };

  const eventMonths = g.log.filter((e) => e.kind === 'event').map((e) => e.month);
  const card = eventAllowed(state.month, eventMonths)
    ? drawEvent(cardsFor(cards, g.setup.country), mulberry32(deriveSeed(g.setup.seed, STREAM_EVENTS, state.month)))
    : null;
  if (card) return { ...next, pendingEventId: card.id };
  next = checkKillSwitch(next);
  return next;
}

/** Apply the player's response to the pending event. */
export function resolveEvent(g: GameState, cards: EventCard[], choiceId: string): GameState {
  const card = cards.find((c) => c.id === g.pendingEventId);
  const choice = card?.choices.find((c) => c.id === choiceId);
  if (!card || !choice) return g;

  let state = applyEventChoice(g.state, card, choice);
  const cashImpact = estimateImpact(g.state, state, g.truth, 6, contextFor(g.setup));
  const killsRaise = (card.effects.failsRaise ?? 0) + (choice.effects.failsRaise ?? 0) > 0;
  const failed = killsRaise && state.raise ? state.raise : null;
  if (failed) state = { ...state, raise: null };
  let next: GameState = {
    ...g,
    state,
    history: [...g.history.slice(0, -1), state],
    pendingEventId: null,
    log: [
      ...g.log,
      {
        kind: 'event',
        month: state.month,
        cardId: card.id,
        title: card.title,
        category: card.category,
        choiceId: choice.id,
        choiceLabel: choice.label,
        consequence: choice.consequence,
        cashImpact,
      },
      ...(failed
        ? [raiseLog(state.month, 'failed', failed.amount, failed.dilution, `${card.title}: investors pulled out`)]
        : []),
    ],
  };
  if (isGameOver(state)) return { ...next, status: 'gameover' };
  next = checkKillSwitch(next);
  return next;
}

function checkKillSwitch(g: GameState): GameState {
  if (g.killSwitch.status !== 'armed') return g;
  const triggers = killSwitchTriggers(g.state, g.setup.killSwitch);
  if (triggers.length === 0) return g;
  return { ...g, killSwitch: { status: 'pending', triggers } };
}

export function decideKillSwitch(
  g: GameState,
  decision: 'pivot' | 'persevere',
  reason: string,
): GameState {
  if (g.killSwitch.status !== 'pending') return g;
  return {
    ...g,
    killSwitch: { ...g.killSwitch, status: 'decided' },
    log: [
      ...g.log,
      { kind: 'killSwitch', month: g.state.month, decision, reason, triggers: g.killSwitch.triggers },
    ],
  };
}

export function completeQuest(
  g: GameState,
  quest: Quest,
  observed: Partial<Record<AssumptionId, number>>,
): GameState {
  if (g.completedQuests.includes(quest.id)) return g;
  return {
    ...g,
    assumptions: applyQuest(g.assumptions, quest, observed),
    completedQuests: [...g.completedQuests, quest.id],
    log: [...g.log, { kind: 'quest', month: g.state.month, questId: quest.id, title: quest.title }],
  };
}

/** Forecast from the current month, reproducible for a given game and month. */
export function gameForecast(g: GameState) {
  return forecast(
    g.state,
    g.assumptions,
    deriveSeed(g.setup.seed, STREAM_FORECAST, g.state.month),
    undefined,
    undefined,
    contextFor(g.setup),
  );
}

// ---- team -------------------------------------------------------------------

/** Hire or let people go. Costs change from next month. */
export function setTeamSize(g: GameState, size: number): GameState {
  const to = Math.max(1, Math.round(size));
  if (g.status !== 'playing' || to === g.state.teamSize) return g;
  const state = { ...g.state, teamSize: to };
  return {
    ...g,
    state,
    history: [...g.history.slice(0, -1), state],
    log: [...g.log, { kind: 'team', month: g.state.month, from: g.state.teamSize, to }],
  };
}

// ---- fundraising --------------------------------------------------------------

/** What a raise started now would ask for: enough for MODEL_CONFIG.raiseRunwayMonths of costs. */
export function raiseOffer(g: GameState): { amount: number; dilution: number; months: number } {
  const burn = Math.max(g.state.monthlyBurn, g.setup.team.size * g.setup.team.costPerPerson, 1000);
  return {
    amount: Math.round((burn * MODEL_CONFIG.raiseRunwayMonths) / 1000) * 1000,
    dilution: benchmarks.fundraising.dilution.typical,
    months: MODEL_CONFIG.raiseMonths,
  };
}

/** Chance the raise closes, from monthly revenue (traction) at closing time. Game assumption. */
export function raiseChance(monthlyRevenue: number): number {
  const t = Math.min(1, Math.max(0, monthlyRevenue) / MODEL_CONFIG.raiseRevenueForFullBonus);
  return MODEL_CONFIG.raiseBaseChance + MODEL_CONFIG.raiseRevenueBonus * t;
}

export function startRaise(g: GameState): GameState {
  if (g.status !== 'playing' || g.state.raise) return g;
  const o = raiseOffer(g);
  const state = { ...g.state, raise: { amount: o.amount, dilution: o.dilution, monthsLeft: o.months } };
  return {
    ...g,
    state,
    history: [...g.history.slice(0, -1), state],
    log: [...g.log, raiseLog(g.state.month, 'started', o.amount, o.dilution)],
  };
}

function raiseLog(
  month: number,
  outcome: 'started' | 'closed' | 'failed',
  amount: number,
  dilution: number,
  reason?: string,
) {
  return { kind: 'raise' as const, month, outcome, amount, dilution, ...(reason ? { reason } : {}) };
}

/** Count a raise down; when it ends, roll whether investors say yes. */
function tickRaise(g: GameState): GameState {
  const r = g.state.raise;
  if (!r) return g;
  if (r.monthsLeft > 1) return { ...g, state: { ...g.state, raise: { ...r, monthsLeft: r.monthsLeft - 1 } } };
  const roll = mulberry32(deriveSeed(g.setup.seed, STREAM_RAISE, g.state.month))();
  const closes = roll < raiseChance(g.state.monthlyRevenue);
  const state = closes
    ? {
        ...g.state,
        raise: null,
        cash: g.state.cash + r.amount,
        ownership: g.state.ownership * (1 - r.dilution),
        oneOffs: [...g.state.oneOffs, { source: 'Investment round closed', amount: r.amount }],
      }
    : { ...g.state, raise: null };
  const reason = closes ? undefined : 'Investors passed: not enough traction yet';
  return {
    ...g,
    state,
    log: [...g.log, raiseLog(g.state.month, closes ? 'closed' : 'failed', r.amount, r.dilution, reason)],
  };
}

// ---- game-over summary ----------------------------------------------------

export function worstEvents(g: GameState, n = 3) {
  return g.log
    .filter((e) => e.kind === 'event')
    .sort((a, b) => a.cashImpact - b.cashImpact)
    .filter((e) => e.cashImpact < 0)
    .slice(0, n);
}

/** Assumptions still on gut feeling or thin evidence. */
export function stillFogged(g: GameState) {
  return ASSUMPTION_IDS.map((id) => g.assumptions[id]).filter((a) => a.evidenceLevel < 2);
}
