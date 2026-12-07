// Shared types for the daily decision game. Pure data, no React.

/** The four daily games plus the personal startup flight. */
export type GameId = 'rise' | 'dig' | 'origins' | 'next' | 'flight';

/** The four daily games (the flight is separate: its questions are about the player's own startup). */
export type DailyGameId = Exclude<GameId, 'flight'>;
export const GAME_IDS: readonly DailyGameId[] = ['rise', 'dig', 'origins', 'next'];

export function isDailyGame(g: unknown): g is DailyGameId {
  return (GAME_IDS as readonly unknown[]).includes(g);
}

/** What a flight question tests. */
export const CATEGORIES = ['Crisis', 'Competition', 'Critical thinking'] as const;
export type Category = (typeof CATEGORIES)[number];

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
  /** Flight questions only. */
  category?: Category;
  /** Flight only: id of the principle in src/data/theory.json that explains the best answer. */
  theory?: string;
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

/** Today's questions: seven per daily game, options already in the day's shuffled order. */
export type DailySet = Record<DailyGameId, Question[]>;

/** One startup flight: seven questions written for the player's startup. */
export interface FlightRun {
  id: string;
  startupName: string;
  summary: string;
  /** 'ai' when Claude wrote the questions, 'builtin' when the fallback questions were used. */
  origin: 'ai' | 'builtin';
  questions: Question[];
  progress: GameProgress;
}
