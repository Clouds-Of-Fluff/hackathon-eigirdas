// Shared play logic for a round of seven questions: resume, timer, answer, next, keyboard.

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { GAMES, QUESTIONS_PER_GAME } from '../engine/games';
import { answerQuestion, gameProgress, resumeGame, startQuestion } from '../engine/progress';
import type { DayProgress, GameId, Question } from '../engine/types';

interface Args {
  game: GameId;
  questions: Question[];
  day: DayProgress;
  setDay: Dispatch<SetStateAction<DayProgress>>;
  onFinish: () => void;
}

export function useRound({ game, questions, day, setDay, onFinish }: Args) {
  const seconds = GAMES[game].seconds;
  const gp = gameProgress(day, game);
  /** Index of the question whose answers are revealed, or null while a question is live. */
  const [reveal, setReveal] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [msLeft, setMsLeft] = useState(seconds * 1000);
  const revealRef = useRef<number | null>(null);
  revealRef.current = reveal;

  // On entry: a question left open counts as a timeout; otherwise show the next question.
  useEffect(() => {
    const r = resumeGame(day, game, questions);
    if (r.timedOut) {
      setDay(r.day);
      setReveal(questions.findIndex((q) => q.id === r.timedOut));
    } else {
      const cur = gameProgress(day, game);
      if (cur.finished) return onFinish();
      setDay(startQuestion(day, game, questions[cur.attempts.length].id));
    }
    setReady(true);
    // Runs once per visit on purpose.
  }, []);

  const current = reveal ?? Math.min(gp.attempts.length, QUESTIONS_PER_GAME - 1);
  const q = questions[current];
  const live = ready && reveal === null && !gp.finished;

  const answer = useCallback(
    (optionId: string | null) => {
      if (revealRef.current !== null) return;
      const idx = gameProgress(day, game).attempts.length;
      const question = questions[idx];
      if (!question) return;
      revealRef.current = idx;
      setDay((d) => answerQuestion(d, game, question, optionId));
      setReveal(idx);
    },
    [day, game, questions, setDay],
  );

  const next = useCallback(() => {
    const idx = revealRef.current;
    if (idx === null) return;
    revealRef.current = null;
    if (idx + 1 >= QUESTIONS_PER_GAME) return onFinish();
    setDay((d) => startQuestion(d, game, questions[idx + 1].id));
    setMsLeft(seconds * 1000);
    setReveal(null);
  }, [game, seconds, questions, setDay, onFinish]);

  // Timer for the live question.
  useEffect(() => {
    if (!live) return;
    const deadline = Date.now() + seconds * 1000;
    setMsLeft(seconds * 1000);
    const t = setInterval(() => {
      const left = deadline - Date.now();
      setMsLeft(Math.max(0, left));
      if (left <= 0) {
        clearInterval(t);
        answer(null);
      }
    }, 100);
    return () => clearInterval(t);
    // Restart only when a new question goes live.
  }, [live, current]);

  // Keyboard: 1-4 to answer, Enter for Next.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const n = Number(e.key);
      if (live && q && n >= 1 && n <= 4) {
        e.preventDefault();
        answer(q.options[n - 1].id);
      } else if (e.key === 'Enter' && revealRef.current !== null) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [live, q, answer, next]);

  const attempt = reveal !== null && q ? gp.attempts.find((a) => a.questionId === q.id) : undefined;
  const isLast = current + 1 >= QUESTIONS_PER_GAME;
  return { gp, q, current, reveal, live, msLeft, seconds, answer, next, attempt, isLast };
}
