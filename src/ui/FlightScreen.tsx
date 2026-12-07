// The startup flight: each question is a comet. A good call dodges it and the rocket flies on
// to a new planet; a miss drops it back one planet, and a second miss in a row crashes it to Earth.

function outcomeText(step: FlightStep, dodged: boolean, timedOut: boolean): string {
  const at = PLANETS[step.level].name;
  if (dodged) {
    if (step.move === 'stay') return `Dodged it! Still at ${at}, the farthest you can go.`;
    return step.discovered ? `Dodged it! New planet: ${at}.` : `Dodged it! Back to ${at}.`;
  }
  const hit = timedOut ? 'Too slow, the comet hit.' : 'Hit by the comet.';
  if (step.move === 'crash') return `${hit} Second miss in a row: crashed back to Earth.`;
  if (step.move === 'down') return `${hit} You fell back to ${at}.`;
  return `${hit} Still on Earth. One more miss in a row and you crash.`;
}

import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { flightAsDay, flightPath, PLANETS, TOP_LEVEL, withFlightDay, type FlightStep } from '../engine/flight';
import { DODGE_POINTS, QUESTIONS_PER_GAME } from '../engine/games';
import { gameTotal } from '../engine/progress';
import { tierFor } from '../engine/score';
import type { DayProgress, FlightRun } from '../engine/types';
import { AnswerPanel, Timer } from './AnswerPanel';
import { SpaceScene, type ScenePhase } from './SpaceScene';
import { TheoryNote } from './TheoryNote';
import { useRound } from './useRound';

interface Props {
  run: FlightRun;
  setRun: Dispatch<SetStateAction<FlightRun | null>>;
  onExit: () => void;
  onFinish: () => void;
}

export function FlightScreen({ run, setRun, onExit, onFinish }: Props) {
  const day = useMemo(() => flightAsDay(run), [run]);
  const setDay = useCallback<Dispatch<SetStateAction<DayProgress>>>(
    (update) =>
      setRun((r) => (r ? withFlightDay(r, typeof update === 'function' ? update(flightAsDay(r)) : update) : r)),
    [setRun],
  );
  const r = useRound({ game: 'flight', questions: run.questions, day, setDay, onFinish });
  if (!r.q) return null;

  const total = gameTotal(r.gp);
  const path = flightPath(r.gp.attempts.map((a) => a.points));
  const step = r.attempt ? path.steps.at(-1) : undefined;
  const planet = PLANETS[path.level];
  const dodged = r.attempt ? r.attempt.points >= DODGE_POINTS : false;
  const phase: ScenePhase = r.attempt ? (dodged ? 'dodge' : 'hit') : r.live ? 'approach' : 'cruise';
  const approach = 1 - r.msLeft / (r.seconds * 1000);
  const outcome = step ? outcomeText(step, dodged, r.attempt?.timedOut ?? false) : undefined;

  return (
    <div className="flight">
      <SpaceScene
        phase={phase}
        approach={approach}
        level={path.level}
        move={step?.move}
        discovered={step?.discovered}
        dodgeSide={r.current % 2 === 0 ? 'left' : 'right'}
        cometKey={r.q.id}
        cometLabel={r.q.category}
      >
        <div className="hud">
          <button className="hud-back" onClick={onExit} aria-label="Back to today">
            ←
          </button>
          <ol className="segments" aria-label={`Question ${r.current + 1} of ${QUESTIONS_PER_GAME}`}>
            {run.questions.map((q, i) => {
              const a = r.gp.attempts.find((x) => x.questionId === q.id);
              const cls = a ? `seg tier-${tierFor(a.points)}` : i === r.current ? 'seg current' : 'seg';
              return <li key={q.id} className={cls} />;
            })}
          </ol>
          <span className="hud-score mono">{total}</span>
        </div>
        <div className="altimeter">
          <span className="alt-label">
            Planet {path.level} of {TOP_LEVEL}
          </span>
          <strong>
            {planet.icon} {planet.name}
          </strong>
          <span className="alt-stage">
            {path.found.length ? `Found: ${path.found.map((p) => p.icon).join(' ')}` : 'No planets yet'}
          </span>
        </div>
      </SpaceScene>

      <div className="flight-card">
        <p className="flight-meta muted small">
          <span className="chip">☄ {r.q.category}</span> Question {r.current + 1} of {QUESTIONS_PER_GAME}
          {run.startupName ? ` · ${run.startupName}` : ''}
        </p>
        <Timer live={r.live} revealed={r.reveal !== null} msLeft={r.msLeft} seconds={r.seconds} />
        <AnswerPanel
          game="flight"
          q={r.q}
          live={r.live}
          revealed={r.reveal !== null}
          msLeft={r.msLeft}
          seconds={r.seconds}
          attempt={r.attempt}
          isLast={r.isLast}
          onAnswer={r.answer}
          onNext={r.next}
          outcome={outcome}
          extra={r.attempt && <TheoryNote q={r.q} attempt={r.attempt} />}
        />
      </div>
    </div>
  );
}
