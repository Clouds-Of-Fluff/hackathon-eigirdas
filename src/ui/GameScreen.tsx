import type { Dispatch, SetStateAction } from 'react';
import { GAMES, MAX_GAME_POINTS, QUESTIONS_PER_GAME } from '../engine/games';
import { gameTotal } from '../engine/progress';
import type { DayProgress, GameId, Question } from '../engine/types';
import { AnswerPanel, Timer } from './AnswerPanel';
import { Track } from './Track';
import { useRound } from './useRound';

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
  const r = useRound({ game, questions, day, setDay, onFinish });
  if (!r.q) return null;

  const trackProps = {
    game,
    points: gameTotal(r.gp),
    flashKey: r.gp.attempts.length,
    perfect: r.attempt?.points === 100,
  };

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
            {r.current + 1} / {QUESTIONS_PER_GAME}
          </span>
          <span className="mono topbar-score">
            {gameTotal(r.gp)}
            <span className="muted">/{MAX_GAME_POINTS}</span>
          </span>
        </div>

        <Timer live={r.live} revealed={r.reveal !== null} msLeft={r.msLeft} seconds={r.seconds} />
        <Track variant="horizontal" {...trackProps} />
        <AnswerPanel
          game={game}
          q={r.q}
          live={r.live}
          revealed={r.reveal !== null}
          msLeft={r.msLeft}
          seconds={r.seconds}
          attempt={r.attempt}
          isLast={r.isLast}
          onAnswer={r.answer}
          onNext={r.next}
        />
      </div>
      <Track variant="vertical" {...trackProps} />
    </div>
  );
}
