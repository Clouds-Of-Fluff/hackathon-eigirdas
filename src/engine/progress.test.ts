import { describe, expect, it } from 'vitest';
import {
  answerQuestion,
  dayTotal,
  gameProgress,
  gameTotal,
  newDay,
  nextUnplayed,
  playedAny,
  resumeGame,
  shareText,
  startQuestion,
  timeoutQuestion,
} from './progress';
import type { DayProgress, Question } from './types';

function q(n: number): Question {
  return {
    id: `q${n}`,
    game: 'rise',
    prompt: `Question ${n}`,
    options: [
      { id: 'best', text: 'A', score: 100, why: '' },
      { id: 'good', text: 'B', score: 70, why: '' },
      { id: 'meh', text: 'C', score: 40, why: '' },
      { id: 'bad', text: 'D', score: 0, why: '' },
    ],
  };
}
const QS = Array.from({ length: 7 }, (_, i) => q(i + 1));

function playAll(day: DayProgress, picks: (string | null)[]): DayProgress {
  return picks.reduce((d, pick, i) => answerQuestion(startQuestion(d, 'rise', QS[i].id), 'rise', QS[i], pick), day);
}

describe('progress', () => {
  it('records points and finishes after seven answers', () => {
    const day = playAll(newDay('2026-12-07'), ['best', 'good', 'meh', 'bad', null, 'best', 'best']);
    const gp = gameProgress(day, 'rise');
    expect(gp.finished).toBe(true);
    expect(gp.attempts.map((a) => a.points)).toEqual([100, 70, 40, 0, 0, 100, 100]);
    expect(gp.attempts[4].timedOut).toBe(true);
    expect(gameTotal(gp)).toBe(410);
    expect(dayTotal(day)).toBe(410);
  });

  it('lets each question be answered only once', () => {
    let day = answerQuestion(newDay('d'), 'rise', QS[0], 'bad');
    day = answerQuestion(day, 'rise', QS[0], 'best');
    expect(gameProgress(day, 'rise').attempts).toHaveLength(1);
    expect(gameTotal(day.games.rise)).toBe(0);
  });

  it('plays each game only once per day', () => {
    const day = playAll(newDay('d'), Array(7).fill('bad'));
    const again = answerQuestion(startQuestion(day, 'rise', 'q-extra'), 'rise', { ...QS[0], id: 'q-extra' }, 'best');
    expect(again).toBe(day);
    expect(gameTotal(again.games.rise)).toBe(0);
  });

  it('counts a question left on screen as a timeout on resume', () => {
    let day = answerQuestion(startQuestion(newDay('d'), 'rise', 'q1'), 'rise', QS[0], 'best');
    day = startQuestion(day, 'rise', 'q2');
    const { day: resumed, timedOut } = resumeGame(day, 'rise', QS);
    expect(timedOut).toBe('q2');
    const gp = gameProgress(resumed, 'rise');
    expect(gp.attempts).toHaveLength(2);
    expect(gp.attempts[1]).toMatchObject({ questionId: 'q2', optionId: null, points: 0, timedOut: true });
    expect(gp.openQuestion).toBeNull();
  });

  it('does nothing on resume when no question is open', () => {
    const day = answerQuestion(startQuestion(newDay('d'), 'rise', 'q1'), 'rise', QS[0], 'good');
    expect(resumeGame(day, 'rise', QS)).toEqual({ day, timedOut: null });
  });

  it('times out with zero points', () => {
    const day = timeoutQuestion(newDay('d'), 'rise', QS[0]);
    expect(gameProgress(day, 'rise').attempts[0]).toMatchObject({ points: 0, timedOut: true });
  });

  it('adds up the day across games', () => {
    let day = playAll(newDay('d'), Array(7).fill('best'));
    const dig = { ...QS[0], id: 'dig1', game: 'dig' as const };
    day = answerQuestion(day, 'dig', dig, 'good');
    expect(dayTotal(day)).toBe(770);
    expect(playedAny(day)).toBe(true);
    expect(playedAny(newDay('d'))).toBe(false);
  });

  it('finds the next unplayed game', () => {
    const day = playAll(newDay('d'), Array(7).fill('best'));
    expect(nextUnplayed(newDay('d'))).toBe('rise');
    expect(nextUnplayed(day)).toBe('dig');
    expect(nextUnplayed(day, 'origins')).toBe('next');
  });
});

describe('shareText', () => {
  it('shows game, date, score and tier squares', () => {
    const day = playAll(newDay('2026-12-07'), ['best', 'good', 'meh', 'bad', null, 'best', 'good']);
    expect(shareText('rise', '2026-12-07', gameProgress(day, 'rise').attempts)).toBe(
      'BizUp ▲ Rise 2026-12-07\n380/700\n🟨🟦⬜⬛⬛🟨🟦',
    );
  });
});
