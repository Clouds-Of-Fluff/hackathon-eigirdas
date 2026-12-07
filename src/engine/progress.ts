// Daily progress: start, answer, time out and finish games. Pure functions returning new objects.

import { GAMES, MAX_GAME_POINTS, QUESTIONS_PER_GAME } from './games';
import { pointsFor, tierFor, TIERS } from './score';
import { GAME_IDS, type Attempt, type DayProgress, type GameId, type GameProgress, type Question } from './types';

export function newDay(dateKey: string): DayProgress {
  return { dateKey, games: {} };
}

export function gameProgress(day: DayProgress, game: GameId): GameProgress {
  return day.games[game] ?? { attempts: [], openQuestion: null, finished: false };
}

function withGame(day: DayProgress, game: GameId, gp: GameProgress): DayProgress {
  return { ...day, games: { ...day.games, [game]: gp } };
}

/** Mark a question as on screen. If the player leaves now, it counts as a timeout. */
export function startQuestion(day: DayProgress, game: GameId, questionId: string): DayProgress {
  const gp = gameProgress(day, game);
  if (gp.finished || gp.attempts.some((a) => a.questionId === questionId)) return day;
  return withGame(day, game, { ...gp, openQuestion: questionId });
}

/** Lock in an answer (optionId null = timeout). A question can be answered once; a finished game not at all. */
export function answerQuestion(
  day: DayProgress,
  game: GameId,
  question: Question,
  optionId: string | null,
): DayProgress {
  const gp = gameProgress(day, game);
  if (gp.finished || gp.attempts.some((a) => a.questionId === question.id)) return day;
  const attempt: Attempt = {
    questionId: question.id,
    optionId,
    points: pointsFor(question, optionId),
    timedOut: optionId === null,
  };
  const attempts = [...gp.attempts, attempt];
  return withGame(day, game, {
    attempts,
    openQuestion: null,
    finished: attempts.length >= QUESTIONS_PER_GAME,
  });
}

export function timeoutQuestion(day: DayProgress, game: GameId, question: Question): DayProgress {
  return answerQuestion(day, game, question, null);
}

/**
 * Coming back to a game: a question that was on screen when the player left counts as a timeout,
 * so nobody can leave to look up the answer. Returns the id of that question, if any.
 */
export function resumeGame(
  day: DayProgress,
  game: GameId,
  questions: Question[],
): { day: DayProgress; timedOut: string | null } {
  const gp = gameProgress(day, game);
  if (!gp.openQuestion || gp.finished) return { day, timedOut: null };
  const q = questions.find((x) => x.id === gp.openQuestion);
  if (!q) return { day: withGame(day, game, { ...gp, openQuestion: null }), timedOut: null };
  return { day: timeoutQuestion(day, game, q), timedOut: q.id };
}

export function gameTotal(gp: GameProgress | undefined): number {
  return gp ? gp.attempts.reduce((s, a) => s + a.points, 0) : 0;
}

export function dayTotal(day: DayProgress): number {
  return GAME_IDS.reduce((s, g) => s + gameTotal(day.games[g]), 0);
}

export function playedAny(day: DayProgress): boolean {
  return GAME_IDS.some((g) => (day.games[g]?.attempts.length ?? 0) > 0);
}

/** The first game not finished today, or null when all four are done. */
export function nextUnplayed(day: DayProgress, after?: GameId): GameId | null {
  const start = after ? (GAME_IDS as readonly GameId[]).indexOf(after) + 1 : 0;
  const order = [...GAME_IDS.slice(start), ...GAME_IDS.slice(0, start)];
  return order.find((g) => !day.games[g]?.finished) ?? null;
}

export function tierSquares(attempts: Attempt[]): string {
  return attempts.map((a) => TIERS[tierFor(a.points)].square).join('');
}

/** Text the Share button copies. */
export function shareText(game: GameId, dateKey: string, attempts: Attempt[]): string {
  const g = GAMES[game];
  const total = attempts.reduce((s, a) => s + a.points, 0);
  return `BizUp ${g.icon} ${g.name} ${dateKey}\n${total}/${MAX_GAME_POINTS}\n${tierSquares(attempts)}`;
}
