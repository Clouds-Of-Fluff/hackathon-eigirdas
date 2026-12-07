// Daily progress, the current startup flight and the nickname in localStorage.
// Never let storage errors break the game.

import { newDay } from './engine/progress';
import type { DayProgress, FlightRun } from './engine/types';

const KEY = 'bizup.daily.v1';

interface Saved {
  day?: DayProgress;
  nickname?: string;
  flight?: FlightRun | null;
  /** Remembered so a new flight doesn't need the summary typed again. */
  lastSummary?: { name: string; summary: string };
}

function read(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? JSON.parse(raw) : {};
    return s && typeof s === 'object' ? s : {};
  } catch {
    return {};
  }
}

function write(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or disabled (e.g. private mode): keep playing without saving.
  }
}

/** Today's progress, or a fresh day if the saved one is from another date or unreadable. */
export function loadDay(dateKey: string): DayProgress {
  const d = read().day;
  if (!d || d.dateKey !== dateKey || typeof d.games !== 'object' || d.games === null) return newDay(dateKey);
  return d;
}

export function saveDay(day: DayProgress): void {
  write({ ...read(), day });
}

export function loadNickname(): string {
  const n = read().nickname;
  return typeof n === 'string' ? n : '';
}

export function saveNickname(nickname: string): void {
  write({ ...read(), nickname: nickname.slice(0, 24) });
}

export function loadFlight(): FlightRun | null {
  const f = read().flight;
  if (!f || !Array.isArray(f.questions) || !f.progress || !Array.isArray(f.progress.attempts)) return null;
  return f;
}

export function saveFlight(flight: FlightRun | null): void {
  const s = read();
  write({ ...s, flight, lastSummary: flight ? { name: flight.startupName, summary: flight.summary } : s.lastSummary });
}

export function loadLastSummary(): { name: string; summary: string } {
  const l = read().lastSummary;
  return { name: typeof l?.name === 'string' ? l.name : '', summary: typeof l?.summary === 'string' ? l.summary : '' };
}
