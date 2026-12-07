// The startup flight: seven questions about the player's own startup, written by Claude or
// picked from the built-in set when Claude is not available.

import { hashString, shuffle, shuffleOptions } from './daily';
import { GAMES, MAX_GAME_POINTS, MOON_KM, QUESTIONS_PER_GAME } from './games';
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

/** Altitude in km for a flight score; a perfect flight reaches the Moon. */
export function altitudeKm(points: number): number {
  const frac = Math.min(1, Math.max(0, points / MAX_GAME_POINTS));
  // Steep curve: early answers climb through the sky, the last ones cross deep space to the Moon.
  return Math.round(frac ** 4 * MOON_KM * 10) / 10;
}

/** Where the rocket is, by altitude (km). */
export const FLIGHT_STAGES: { km: number; label: string }[] = [
  { km: 0, label: 'Launch pad' },
  { km: 0.1, label: 'Clouds' },
  { km: 12, label: 'Stratosphere' },
  { km: 100, label: 'Kármán line' },
  { km: 160, label: 'Low orbit' },
  { km: 2_000, label: 'High orbit' },
  { km: 35_786, label: 'Geostationary orbit' },
  { km: 100_000, label: 'Deep space' },
  { km: MOON_KM, label: 'The Moon' },
];

export function stageFor(km: number): string {
  let label = FLIGHT_STAGES[0].label;
  for (const s of FLIGHT_STAGES) if (km >= s.km) label = s.label;
  return label;
}

export const FLIGHT = GAMES.flight;
