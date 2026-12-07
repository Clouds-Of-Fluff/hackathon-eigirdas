// Leaderboard: interface only. The game has no backend; plug a real service in here later.

import type { GameId } from './engine/types';

export interface LeaderboardEntry {
  nickname: string;
  dateKey: string;
  game: GameId | 'day';
  points: number;
}

export interface Leaderboard {
  submit(entry: LeaderboardEntry): Promise<void>;
  top(dateKey: string, game: GameId | 'day', limit?: number): Promise<LeaderboardEntry[]>;
}

/** Does nothing and returns no entries. */
export const leaderboard: Leaderboard = {
  async submit() {},
  async top() {
    return [];
  },
};
