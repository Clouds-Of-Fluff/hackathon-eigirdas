// Shared types for the daily decision game. Pure data, no React.

export type GameId = 'rise' | 'dig' | 'origins' | 'next';

export const GAME_IDS: readonly GameId[] = ['rise', 'dig', 'origins', 'next'];

export interface Source {
  name: string;
  url: string;
}

/** One of the four answer buttons. Rise/Dig options carry `score`, Origins/Next carry `year`. */
export interface Option {
  id: string;
  text: string;
  score?: number;
  year?: number;
  why: string;
}

export interface Question {
  id: string;
  game: GameId;
  prompt: string;
  source?: Source;
  options: Option[];
}

export type Tier = 'perfect' | 'excellent' | 'great' | 'ok' | 'weak';

/** The player's answer to one question. optionId is null on a timeout. */
export interface Attempt {
  questionId: string;
  optionId: string | null;
  points: number;
  timedOut: boolean;
}

export interface GameProgress {
  attempts: Attempt[];
  /** Id of the question on screen and not yet answered. Counts as a timeout on resume. */
  openQuestion: string | null;
  finished: boolean;
}

export interface DayProgress {
  dateKey: string;
  games: Partial<Record<GameId, GameProgress>>;
}

/** Today's questions: seven per game, options already in the day's shuffled order. */
export type DailySet = Record<GameId, Question[]>;
