// After a flight answer: why the best answer is right, and the principle behind it.

import { DODGE_POINTS } from '../engine/games';
import { bestFirst } from '../engine/score';
import { theoryFor } from '../engine/theory';
import type { Attempt, Question } from '../engine/types';

interface Props {
  q: Question;
  attempt?: Attempt;
  /** Shorter version for the results review. */
  compact?: boolean;
}

export function TheoryNote({ q, attempt, compact }: Props) {
  const best = bestFirst(q)[0];
  const theory = theoryFor(q.theory);
  const pickedBest = attempt?.optionId === best.id;
  const missed = (attempt?.points ?? 0) < DODGE_POINTS;

  return (
    <aside className={`theory${compact ? ' theory-compact' : ''}`}>
      {!compact && (
        <>
          <p className="theory-label">{pickedBest ? '✓ You picked the best answer' : 'The best answer'}</p>
          {!pickedBest && (
            <p className="theory-best">
              <strong>{best.text}</strong>
            </p>
          )}
          <p className="small">{best.why}</p>
        </>
      )}
      {theory && (
        <div className="theory-card">
          <p className="theory-label">📘 Why it's right: {theory.name}</p>
          <p className="small">{theory.idea}</p>
          {missed && (
            <p className="small theory-missed">
              <strong>Test your venture:</strong> {theory.ifMissed}
            </p>
          )}
          <a className="small" href={theory.source.url} target="_blank" rel="noreferrer">
            Source: {theory.source.name} ↗
          </a>
        </div>
      )}
    </aside>
  );
}
