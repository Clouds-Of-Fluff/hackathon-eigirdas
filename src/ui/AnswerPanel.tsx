// The question, four answer buttons, timer bar and the reveal after answering.

import type { ReactNode } from 'react';
import { GAMES } from '../engine/games';
import { optionPoints, tierFor, TIERS } from '../engine/score';
import type { Attempt, GameId, Question } from '../engine/types';

interface Props {
  game: GameId;
  q: Question;
  live: boolean;
  revealed: boolean;
  msLeft: number;
  seconds: number;
  attempt?: Attempt;
  isLast: boolean;
  onAnswer: (optionId: string) => void;
  onNext: () => void;
  /** Extra line shown above the why, e.g. "Dodged!" in the flight. */
  outcome?: string;
  /** Shown under the why after answering, e.g. the theory behind the best answer. */
  extra?: ReactNode;
}

export function Timer({ live, revealed, msLeft, seconds }: Pick<Props, 'live' | 'revealed' | 'msLeft' | 'seconds'>) {
  const secondsLeft = Math.ceil(msLeft / 1000);
  return (
    <div className={`timer${live && secondsLeft <= 5 ? ' urgent' : ''}`} aria-hidden={!live}>
      <div className="timer-bar">
        <div className="timer-fill" style={{ width: `${revealed ? 0 : (msLeft / (seconds * 1000)) * 100}%` }} />
      </div>
      <span className="mono timer-text">{revealed ? '—' : `${secondsLeft}s`}</span>
    </div>
  );
}

export function AnswerPanel({ game, q, live, attempt, isLast, onAnswer, onNext, outcome, extra }: Props) {
  const pts = optionPoints(q);
  const isYear = GAMES[game].rule !== 'score';
  const chosen = attempt ? q.options.find((o) => o.id === attempt.optionId) : undefined;
  const tier = attempt ? tierFor(attempt.points) : null;

  return (
    <>
      <h2 className="question">{q.prompt}</h2>

      <ol className="answers">
        {q.options.map((o, i) => {
          const p = pts[o.id];
          const isChosen = attempt?.optionId === o.id;
          const cls = attempt ? `answer revealed tier-${tierFor(p)}${isChosen ? ' chosen' : ''}` : 'answer';
          return (
            <li key={o.id}>
              <button className={cls} disabled={!live} onClick={() => onAnswer(o.id)}>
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
            {outcome && <strong className="outcome"> {outcome}</strong>}
          </p>
          {chosen && <p>{chosen.why}</p>}
          {extra}
          <button className="primary" onClick={onNext} ref={(el) => el?.focus({ preventScroll: true })}>
            {isLast ? 'See results' : 'Next'} <span className="muted-key">↵</span>
          </button>
        </div>
      )}
    </>
  );
}
