import type { CSSProperties } from 'react';
import { GAMES, MAX_GAME_POINTS } from '../engine/games';
import type { GameId } from '../engine/types';

interface Props {
  game: GameId;
  points: number;
  /** Changes on every answer, restarting the marker's flash animation. */
  flashKey: number;
  /** Flash gold (a Perfect answer). */
  perfect: boolean;
  /** Vertical rail beside the question (desktop) or a compact bar above it (mobile). */
  variant: 'vertical' | 'horizontal';
}

/** The game's track: the marker moves along the stages as points add up. */
export function Track({ game, points, flashKey, perfect, variant }: Props) {
  const g = GAMES[game];
  const n = g.track.length;
  const frac = Math.min(1, Math.max(0, points / MAX_GAME_POINTS));
  const stage = Math.min(n - 1, Math.floor(frac * (n - 1) + 1e-9));
  const pct = `${frac * 100}%`;
  const marker = (style: CSSProperties) => (
    <span key={flashKey} className={`track-marker${perfect ? ' flash' : ''}`} style={style} aria-hidden>
      {g.marker}
    </span>
  );

  if (variant === 'horizontal') {
    return (
      <div className="track-h" aria-label={`Progress: ${g.track[stage]}`}>
        <div className="track-h-labels small muted">
          <span>{g.track[0]}</span>
          <strong className="track-now">{g.track[stage]}</strong>
          <span>{g.track[n - 1]}</span>
        </div>
        <div className="track-h-bar">
          <div className="track-h-fill" style={{ width: pct }} />
          {marker({ left: pct })}
        </div>
      </div>
    );
  }

  // Rising games start at the bottom; sinking games start at the top.
  const up = g.direction === 'up';
  const stages = g.track.map((label, i) => ({ label, i }));
  if (up) stages.reverse();

  return (
    <aside className="track-v" aria-label={`Progress: ${g.track[stage]}`}>
      <div className="track-v-rail">
        <div className={`track-v-fill ${up ? 'from-bottom' : 'from-top'}`} style={{ height: pct }} />
        {marker(up ? { bottom: pct } : { top: pct })}
      </div>
      <ol className="track-v-stages">
        {stages.map(({ label, i }) => (
          <li key={label} className={i === stage ? 'current' : i < stage ? 'passed' : ''}>
            {label}
          </li>
        ))}
      </ol>
    </aside>
  );
}
