// The startup flight: each question is a comet. A good call dodges it and the rocket climbs;
// a weak call or running out of time and the comet hits.

import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { altitudeKm, flightAsDay, stageFor, withFlightDay } from '../engine/flight';
import { DODGE_POINTS, QUESTIONS_PER_GAME } from '../engine/games';
import { gameTotal } from '../engine/progress';
import { tierFor } from '../engine/score';
import type { DayProgress, FlightRun } from '../engine/types';
import { AnswerPanel, Timer } from './AnswerPanel';
import { SpaceScene, type ScenePhase } from './SpaceScene';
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
  const km = altitudeKm(total);
  const dodged = r.attempt ? r.attempt.points >= DODGE_POINTS : false;
  const phase: ScenePhase = r.attempt ? (dodged ? 'dodge' : 'hit') : r.live ? 'approach' : 'cruise';
  const approach = 1 - r.msLeft / (r.seconds * 1000);
  const stage = stageFor(km);
  const outcome = r.attempt ? (dodged ? 'Dodged it!' : r.attempt.timedOut ? 'The comet hit.' : 'Hit by the comet.') : undefined;

  return (
    <div className="flight">
      <SpaceScene
        phase={phase}
        approach={approach}
        altitudeKm={km}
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
          <span className="alt-label">Altitude</span>
          <strong className="mono">{km.toLocaleString('en-US')} km</strong>
          <span className="alt-stage">{stage}</span>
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
        />
      </div>
    </div>
  );
}
