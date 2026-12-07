// Persist the current game in localStorage. Never let storage errors break the game.

import type { GameState } from './engine/types';

const KEY = 'runway.game.v2';

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw);
    if (!g?.setup || !g?.state || !Array.isArray(g?.history)) return null;
    return g as GameState;
  } catch {
    return null;
  }
}

export function saveGame(g: GameState | null): void {
  try {
    if (g) localStorage.setItem(KEY, JSON.stringify(g));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage full or disabled (e.g. private mode): keep playing without saving.
  }
}
