// The turn loop as pure functions: (game, input) -> new game.
// The UI only calls these and renders the result.

import type { AssumptionId, EventCard, GameSetup, GameState, Quest } from './types';
import { ASSUMPTION_IDS } from './types';
import { believedParams, sampleParams } from './fog';
import { deriveSeed, mulberry32 } from './rng';
import { initialState, project, step } from './simulate';
import { applyEventChoice, drawEvent, estimateImpact } from './events';
import { isGameOver, killSwitchTriggers } from './rules';
import { applyQuest } from './quests';
import { forecast, FORECAST_HORIZON } from './forecast';

// Separate random streams so e.g. completing a quest never changes which events you get.
const STREAM_TRUTH = 1;
const STREAM_EVENTS = 2;
const STREAM_FORECAST = 3;

export function newGame(setup: GameSetup): GameState {
  const truth = sampleParams(setup.assumptions, mulberry32(deriveSeed(setup.seed, STREAM_TRUTH)));
  const s0 = initialState(setup.startingCash);
  const plan = project(s0, believedParams(setup.assumptions), FORECAST_HORIZON);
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
  const state = step(g.state, g.truth);
  let next: GameState = { ...g, state, history: [...g.history, state] };
  if (isGameOver(state)) return { ...next, status: 'gameover' };

  const card = drawEvent(cards, mulberry32(deriveSeed(g.setup.seed, STREAM_EVENTS, state.month)));
  if (card) return { ...next, pendingEventId: card.id };
  next = checkKillSwitch(next);
  return next;
}

/** Apply the player's response to the pending event. */
export function resolveEvent(g: GameState, cards: EventCard[], choiceId: string): GameState {
  const card = cards.find((c) => c.id === g.pendingEventId);
  const choice = card?.choices.find((c) => c.id === choiceId);
  if (!card || !choice) return g;

  const state = applyEventChoice(g.state, card, choice);
  const cashImpact = estimateImpact(g.state, state, g.truth);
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
  return forecast(g.state, g.assumptions, deriveSeed(g.setup.seed, STREAM_FORECAST, g.state.month));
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
