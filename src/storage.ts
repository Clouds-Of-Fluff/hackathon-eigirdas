// Daily progress and nickname in localStorage. Never let storage errors break the game.

import { newDay } from './engine/progress';
import type { DayProgress } from './engine/types';

const KEY = 'bizup.daily.v1';

interface Saved {
  day?: DayProgress;
  nickname?: string;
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
