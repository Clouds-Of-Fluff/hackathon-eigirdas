// The startup flight: seven questions about the player's own startup, written by Claude or
// picked from the built-in set when Claude is not available.

import { hashString, shuffle, shuffleOptions } from './daily';
import { DODGE_POINTS, GAMES, QUESTIONS_PER_GAME } from './games';
import { gameProgress } from './progress';
import { mulberry32 } from './rng';
import { CATEGORIES, type Category, type DayProgress, type FlightRun, type Question } from './types';
import { validateFlight } from './validate';

/** How many questions of each kind a flight has. */
export const FLIGHT_MIX: Record<Category, number> = { Crisis: 2, Competition: 2, 'Critical thinking': 3 };

export const SUMMARY_MIN = 40;
export const SUMMARY_MAX = 1500;

/** Put the startup's name into a built-in question. */
export function fillStartup(text: string, name: string): string {
  const n = name.trim();
  return text.replace(/\{startup\}/g, (_m, offset: number) => {
    if (n) return n;
    const startsSentence = /(^|[.?!]\s+)$/.test(text.slice(0, offset));
    return startsSentence ? 'Your startup' : 'your startup';
  });
}

/** Seven built-in questions in the flight mix, named for the startup. Deterministic for a seed. */
export function builtinFlight(templates: Question[], name: string, seed: string): Question[] {
  const rng = mulberry32(hashString(`flight:${seed}`));
  const picked: Question[] = [];
  for (const cat of CATEGORIES) {
    const pool = shuffle(
      templates.filter((q) => q.category === cat),
      rng,
    );
    picked.push(...pool.slice(0, FLIGHT_MIX[cat]));
  }
  const filled = picked.map((q) => ({
    ...q,
    prompt: fillStartup(q.prompt, name),
    options: q.options.map((o) => ({ ...o, text: fillStartup(o.text, name), why: fillStartup(o.why, name) })),
  }));
  return shuffle(filled, rng).map((q) => shuffleOptions(q, seed));
}

/** The shape Claude returns (see api/flight.ts). */
export interface AiFlight {
  startupName?: string;
  questions: {
    category: string;
    theory: string;
    prompt: string;
    options: { text: string; score: number; why: string }[];
  }[];
}

/** Turn Claude's reply into flight questions. Throws if anything is off, so the caller can fall back. */
export function fromAi(raw: AiFlight, seed: string): Question[] {
  if (!raw || !Array.isArray(raw.questions)) throw new Error('No questions in the reply.');
  const questions: Question[] = raw.questions.map((q, i) => ({
    id: `ai-${i + 1}`,
    game: 'flight',
    category: q.category as Category,
    theory: String(q.theory ?? ''),
    prompt: String(q.prompt ?? '').trim(),
    options: (q.options ?? []).map((o, j) => ({
      id: 'abcd'[j] ?? `x${j}`,
      text: String(o.text ?? '').trim(),
      score: Math.round(Number(o.score)),
      why: String(o.why ?? '').trim(),
    })),
  }));
  const errors = validateFlight(questions);
  if (errors.length) throw new Error(errors.join(' '));
  return questions.map((q) => shuffleOptions(q, seed));
}

export function newFlightRun(
  id: string,
  startupName: string,
  summary: string,
  origin: FlightRun['origin'],
  questions: Question[],
): FlightRun {
  if (questions.length !== QUESTIONS_PER_GAME) throw new Error('A flight needs seven questions.');
  return {
    id,
    startupName: startupName.trim(),
    summary: summary.trim(),
    origin,
    questions,
    progress: { attempts: [], openQuestion: null, finished: false },
  };
}

/** View a flight as a one-game day, so the shared progress functions work on it. */
export function flightAsDay(run: FlightRun): DayProgress {
  return { dateKey: run.id, games: { flight: run.progress } };
}

export function withFlightDay(run: FlightRun, day: DayProgress): FlightRun {
  return { ...run, progress: gameProgress(day, 'flight') };
}

export interface Planet {
  id: string;
  name: string;
  icon: string;
  blurb: string;
}

/** Level 0 is Earth; every good call flies on to the next planet. Seven questions, seven planets. */
export const PLANETS: Planet[] = [
  { id: 'earth', name: 'Earth', icon: '🌍', blurb: 'Home. Every startup starts here.' },
  { id: 'moon', name: 'The Moon', icon: '🌕', blurb: 'First stop: grey, quiet and full of craters.' },
  { id: 'mars', name: 'Mars', icon: '🔴', blurb: 'The red planet. Dusty, cold and worth the trip.' },
  { id: 'jupiter', name: 'Jupiter', icon: '🟠', blurb: 'A giant of storms, with a red spot bigger than Earth.' },
  { id: 'saturn', name: 'Saturn', icon: '🪐', blurb: 'Rings of ice and rock, wider than any planet.' },
  { id: 'neptune', name: 'Neptune', icon: '🔵', blurb: 'Deep blue, with the fastest winds in the solar system.' },
  { id: 'crystallis', name: 'Crystallis', icon: '💎', blurb: 'Beyond the solar system: a world of glowing crystal.' },
  { id: 'nova', name: 'Nova Prime', icon: '✨', blurb: 'The legend: a ringed rainbow world circling twin suns.' },
];

export const TOP_LEVEL = PLANETS.length - 1;

/** What one answer did to the rocket. */
export type Move = 'up' | 'down' | 'crash' | 'stay';

export interface FlightStep {
  move: Move;
  level: number;
  /** True the first time this planet is reached. */
  discovered: boolean;
}

export interface FlightPath {
  steps: FlightStep[];
  level: number;
  best: number;
  /** Planets reached, in the order they were first reached (Earth not included). */
  found: Planet[];
}

/**
 * Replay a flight's answers. A good call (DODGE_POINTS or more) flies up one planet.
 * A miss drops one planet; a second miss in a row crashes the rocket back to Earth.
 */
export function flightPath(points: number[]): FlightPath {
  let level = 0;
  let misses = 0;
  let best = 0;
  const steps: FlightStep[] = [];
  for (const p of points) {
    let move: Move;
    if (p >= DODGE_POINTS) {
      misses = 0;
      move = level < TOP_LEVEL ? 'up' : 'stay';
      level = Math.min(TOP_LEVEL, level + 1);
    } else {
      misses += 1;
      if (misses >= 2) {
        move = 'crash';
        level = 0;
      } else {
        move = level > 0 ? 'down' : 'stay';
        level = Math.max(0, level - 1);
      }
    }
    const discovered = level > best;
    best = Math.max(best, level);
    steps.push({ move, level, discovered });
  }
  return { steps, level, best, found: PLANETS.slice(1, best + 1) };
}

export const FLIGHT = GAMES.flight;
