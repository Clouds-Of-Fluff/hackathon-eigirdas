// The flight scene: a rocket climbing through the sky while a comet comes at it.
// Pure CSS and SVG, no canvas. The parent drives it with `phase` and `approach`.

import type { ReactNode } from 'react';
import { MOON_KM } from '../engine/games';

export type ScenePhase = 'pad' | 'cruise' | 'approach' | 'dodge' | 'hit';

interface Props {
  phase: ScenePhase;
  /** 0 = comet just appeared at the top, 1 = comet reaches the rocket (time's up). */
  approach: number;
  altitudeKm: number;
  /** Which way the rocket swerves when it dodges. */
  dodgeSide: 'left' | 'right';
  /** Changes for every comet so its animation restarts. */
  cometKey: string;
  cometLabel?: string;
  children?: ReactNode;
}

function Rocket() {
  return (
    <svg className="rocket-svg" viewBox="0 0 60 120" aria-hidden>
      <defs>
        <linearGradient id="hull" x1="0" x2="1">
          <stop offset="0" stopColor="#c9ced8" />
          <stop offset="0.5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#aab1be" />
        </linearGradient>
      </defs>
      <path d="M30 2 C46 18 48 46 46 78 L14 78 C12 46 14 18 30 2 Z" fill="url(#hull)" />
      <path d="M30 2 C38 10 42 18 44 26 L16 26 C18 18 22 10 30 2 Z" fill="var(--accent)" />
      <circle cx="30" cy="44" r="8" fill="#1e2a44" stroke="#8fa3c7" strokeWidth="3" />
      <path d="M14 58 L2 86 L14 80 Z" fill="var(--accent)" />
      <path d="M46 58 L58 86 L46 80 Z" fill="var(--accent)" />
      <rect x="20" y="78" width="20" height="8" rx="2" fill="#5b6475" />
      <g className="flame">
        <path d="M21 86 Q30 124 39 86 Z" fill="#ffb02e" />
        <path d="M25 86 Q30 108 35 86 Z" fill="#fff3b0" />
      </g>
    </svg>
  );
}

function Comet() {
  return (
    <svg className="comet-svg" viewBox="0 0 120 120" aria-hidden>
      <defs>
        <radialGradient id="cometHead">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#ffd27a" />
          <stop offset="0.7" stopColor="#ff7a3d" />
          <stop offset="1" stopColor="#ff7a3d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cometTail" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ffb36b" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffb36b" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Tail points up and to the right: where the comet came from. */}
      <path d="M44 66 L118 2 L106 0 L56 52 Z" fill="url(#cometTail)" />
      <path d="M54 76 L120 14 L120 4 L64 58 Z" fill="url(#cometTail)" opacity="0.6" />
      <circle cx="44" cy="76" r="22" fill="url(#cometHead)" />
      <circle cx="44" cy="76" r="9" fill="#5a4a3a" />
      <circle cx="41" cy="73" r="3" fill="#7a6650" />
    </svg>
  );
}

export function SpaceScene({ phase, approach, altitudeKm, dodgeSide, cometKey, cometLabel, children }: Props) {
  const frac = Math.min(1, altitudeKm / MOON_KM);
  // The sky darkens from blue to black as you climb; the Moon grows as you get closer.
  const skyFade = Math.min(1, altitudeKm / 120);
  const moonSize = 40 + Math.sqrt(frac) * 220;
  const showComet = phase === 'approach' || phase === 'dodge' || phase === 'hit';
  const a = Math.max(0, Math.min(1, approach));
  // Comet travels from top right toward the rocket.
  const cometStyle =
    phase === 'approach'
      ? { left: `${78 - a * 28}%`, top: `${-8 + a * 58}%` }
      : phase === 'hit'
        ? { left: '50%', top: '58%' }
        : { left: '30%', top: '115%' };

  return (
    <div
      className={`scene phase-${phase}`}
      style={{ ['--sky-fade' as string]: skyFade }}
      role="img"
      aria-label={`Rocket at ${altitudeKm.toLocaleString('en-US')} km`}
    >
      <div className="sky" />
      <div className="stars stars-far" />
      <div className="stars stars-near" />
      {altitudeKm < 60 && <div className="clouds" />}
      <div className="moon" style={{ width: moonSize, height: moonSize, opacity: 0.25 + frac * 0.75 }} />
      {phase === 'pad' && <div className="ground" />}

      {showComet && (
        <div key={cometKey} className={`comet comet-${phase}`} style={cometStyle}>
          <Comet />
          {cometLabel && phase === 'approach' && <span className="comet-label">{cometLabel}</span>}
        </div>
      )}

      <div className={`rocket rocket-${phase} dodge-${dodgeSide}`} key={`r-${cometKey}-${phase}`}>
        <Rocket />
        {phase === 'hit' && <div className="boom" />}
      </div>

      {children}
    </div>
  );
}
