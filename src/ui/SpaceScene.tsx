// The flight scene: a rocket hopping from planet to planet while a comet comes at it.
// Pure CSS and SVG, no canvas. The parent drives it with `phase` and `approach`.

import type { ReactNode } from 'react';
import { PLANETS, type Move, type Planet } from '../engine/flight';

export type ScenePhase = 'pad' | 'cruise' | 'approach' | 'dodge' | 'hit';

interface Props {
  phase: ScenePhase;
  /** 0 = comet just appeared at the top, 1 = comet reaches the rocket (time's up). */
  approach: number;
  /** Index into PLANETS: 0 is Earth. */
  level: number;
  /** What the last answer did; drives the fly-up, fall and crash animations. */
  move?: Move;
  /** The planet was reached for the first time. */
  discovered?: boolean;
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

/** A planet drawn with CSS gradients; each one has its own look in styles.css. */
function PlanetBody({ planet, move }: { planet: Planet; move?: Move }) {
  return (
    <div className={`planet planet-${planet.id}${move ? ` planet-in-${move}` : ''}`}>
      <div className="planet-ball" />
      {(planet.id === 'saturn' || planet.id === 'nova') && <div className="planet-ring" />}
      {planet.id === 'nova' && (
        <>
          <span className="twin-sun sun-a" />
          <span className="twin-sun sun-b" />
        </>
      )}
      {planet.id === 'crystallis' && (
        <>
          <span className="sparkle s1" />
          <span className="sparkle s2" />
          <span className="sparkle s3" />
        </>
      )}
    </div>
  );
}

export function SpaceScene({ phase, approach, level, move, discovered, dodgeSide, cometKey, cometLabel, children }: Props) {
  const planet = PLANETS[level];
  const onEarth = level === 0;
  const revealed = phase === 'dodge' || phase === 'hit';
  const banner = !revealed
    ? null
    : move === 'crash'
      ? { cls: 'banner-crash', text: 'Crashed back to Earth 💥' }
      : move === 'up' && discovered
        ? { cls: 'banner-new', text: `New planet: ${planet.icon} ${planet.name}` }
        : move === 'up'
          ? { cls: 'banner-back', text: `Back to ${planet.name}` }
          : move === 'down'
            ? { cls: 'banner-down', text: `Fell back to ${planet.name}` }
            : null;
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
      className={`scene phase-${phase}${move && revealed ? ` move-${move}` : ''}`}
      style={{ ['--sky-fade' as string]: onEarth ? 0 : 1 }}
      role="img"
      aria-label={phase === 'pad' ? 'Rocket on the launch pad' : `Rocket near ${planet.name}`}
    >
      <div className="sky" />
      <div className="stars stars-far" />
      <div className="stars stars-near" />
      {onEarth && <div className="clouds" />}
      {phase === 'pad' ? <div className="ground" /> : onEarth ? <div className="earth" key="earth" /> : (
        <PlanetBody key={planet.id} planet={planet} move={revealed ? move : undefined} />
      )}
      {banner && (
        <div className={`planet-banner ${banner.cls}`} key={`${cometKey}-${banner.cls}`}>
          {banner.text}
        </div>
      )}

      {showComet && (
        <div key={cometKey} className={`comet comet-${phase}`} style={cometStyle}>
          <Comet />
          {cometLabel && phase === 'approach' && <span className="comet-label">{cometLabel}</span>}
        </div>
      )}

      <div
        className={`rocket rocket-${phase} dodge-${dodgeSide}${phase === 'hit' && move === 'crash' ? ' rocket-crash' : ''}`}
        key={`r-${cometKey}-${phase}`}
      >
        <Rocket />
        {phase === 'hit' && <div className="boom" />}
      </div>

      {children}
    </div>
  );
}
