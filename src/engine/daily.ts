// The day's questions. Everyone gets the same set: all randomness is seeded by the date.

import { QUESTIONS_PER_GAME } from './games';
import { mulberry32, type Rng } from './rng';
import { GAME_IDS, type DailySet, type GameId, type Question } from './types';

/** New questions at midnight in this timezone. */
export const DAY_TIMEZONE = 'Europe/Vilnius';

/** Day 0 of the rotation. */
const EPOCH = Date.UTC(2026, 0, 1);

/** Today's date as YYYY-MM-DD in the given timezone. */
export function todayKey(timezone = DAY_TIMEZONE, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Milliseconds until the next midnight in the given timezone (ignores DST shifts on change days). */
export function msUntilNextDay(timezone = DAY_TIMEZONE, now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const elapsed = (get('hour') * 3600 + get('minute') * 60 + get('second')) * 1000 + now.getMilliseconds();
  return 86_400_000 - elapsed;
}

/** Days since the epoch for a YYYY-MM-DD key. */
export function dayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86_400_000);
}

/** FNV-1a hash of a string, as a 32-bit seed. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Fisher-Yates shuffle with a seeded RNG. Returns a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The question with its four buttons in the day's order (same for everyone). */
export function shuffleOptions(q: Question, dateKey: string): Question {
  return { ...q, options: shuffle(q.options, mulberry32(hashString(`${dateKey}:${q.id}`))) };
}

/**
 * Seven questions per game for the date. The bank of each game is split into whole days in a
 * fixed order; days cycle through them, so when the bank runs out the days repeat in order.
 */
export function pickDailySet(bank: Question[], dateKey: string): DailySet {
  const day = dayNumber(dateKey);
  const set = {} as DailySet;
  for (const game of GAME_IDS) {
    set[game] = pickGame(bank, game, day, dateKey);
  }
  return set;
}

function pickGame(bank: Question[], game: GameId, day: number, dateKey: string): Question[] {
  const pool = bank.filter((q) => q.game === game);
  const days = Math.max(1, Math.floor(pool.length / QUESTIONS_PER_GAME));
  const order = shuffle(pool, mulberry32(hashString(`bizup:${game}`)));
  const slot = ((day % days) + days) % days;
  const chunk = order.slice(slot * QUESTIONS_PER_GAME, (slot + 1) * QUESTIONS_PER_GAME);
  const ordered = shuffle(chunk, mulberry32(hashString(`${dateKey}:${game}`)));
  return ordered.map((q) => shuffleOptions(q, dateKey));
}
