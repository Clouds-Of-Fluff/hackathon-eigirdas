import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { GAMES, MAX_GAME_POINTS, QUESTIONS_PER_GAME } from '../engine/games';
import { answerQuestion, gameProgress, gameTotal, resumeGame, startQuestion } from '../engine/progress';
import { optionPoints, tierFor, TIERS } from '../engine/score';
import type { DayProgress, GameId, Question } from '../engine/types';
import { Track } from './Track';

interface Props {
  game: GameId;
  questions: Question[];
  day: DayProgress;
  setDay: Dispatch<SetStateAction<DayProgress>>;
  onExit: () => void;
  onFinish: () => void;
}

export function GameScreen({ game, questions, day, setDay, onExit, onFinish }: Props) {
  const g = GAMES[game];
  const gp = gameProgress(day, game);
  /** Index of the question whose answers are revealed, or null while a question is live. */
  const [reveal, setReveal] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [msLeft, setMsLeft] = useState(g.seconds * 1000);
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
    setMsLeft(g.seconds * 1000);
    setReveal(null);
  }, [game, g.seconds, questions, setDay, onFinish]);

  // Timer for the live question.
  useEffect(() => {
    if (!live) return;
    const deadline = Date.now() + g.seconds * 1000;
    setMsLeft(g.seconds * 1000);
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
      if (live && n >= 1 && n <= 4) {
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

  if (!q) return null;

  const attempt = reveal !== null ? gp.attempts.find((a) => a.questionId === q.id) : undefined;
  const pts = optionPoints(q);
  const isYear = g.rule !== 'score';
  const secondsLeft = Math.ceil(msLeft / 1000);
  const chosen = attempt ? q.options.find((o) => o.id === attempt.optionId) : undefined;
  const tier = attempt ? tierFor(attempt.points) : null;
  const trackProps = { game, points: gameTotal(gp), flashKey: gp.attempts.length, perfect: attempt?.points === 100 };

  return (
    <div className="game-layout">
      <div className="game-main">
        <div className="topbar">
          <button className="link" onClick={onExit} aria-label="Back to today">
            ←
          </button>
          <span className="topbar-title">
            {g.icon} {g.name}
          </span>
          <span className="mono">
            {current + 1} / {QUESTIONS_PER_GAME}
          </span>
          <span className="mono topbar-score">
            {gameTotal(gp)}
            <span className="muted">/{MAX_GAME_POINTS}</span>
          </span>
        </div>

        <div className={`timer${live && secondsLeft <= 5 ? ' urgent' : ''}`} aria-hidden={!live}>
          <div className="timer-bar">
            <div
              className="timer-fill"
              style={{ width: `${reveal === null ? (msLeft / (g.seconds * 1000)) * 100 : 0}%` }}
            />
          </div>
          <span className="mono timer-text">{reveal === null ? `${secondsLeft}s` : '—'}</span>
        </div>

        <Track variant="horizontal" {...trackProps} />

        <h2 className="question">{q.prompt}</h2>

        <ol className="answers">
          {q.options.map((o, i) => {
            const p = pts[o.id];
            const isChosen = attempt?.optionId === o.id;
            const cls = attempt ? `answer revealed tier-${tierFor(p)}${isChosen ? ' chosen' : ''}` : 'answer';
            return (
              <li key={o.id}>
                <button className={cls} disabled={!live} onClick={() => answer(o.id)}>
                  <span className="answer-key mono">{i + 1}</span>
                  <span className="answer-text">{o.text}</span>
                  {attempt && <span className="answer-points mono">{isYear ? o.year : p}</span>}
                </button>
              </li>
            );
          })}
        </ol>

        {attempt && tier && (
          <div className="feedback" role="status">
            <p>
              <span className={`badge tier-${tier}`}>
                {attempt.timedOut ? "Time's up" : TIERS[tier].label} · +{attempt.points}
              </span>
            </p>
            {chosen && <p>{chosen.why}</p>}
            <button className="primary" onClick={next} autoFocus>
              {current + 1 >= QUESTIONS_PER_GAME ? 'See results' : 'Next'} <span className="muted-key">↵</span>
            </button>
          </div>
        )}
      </div>
      <Track variant="vertical" {...trackProps} />
    </div>
  );
}
