import { useEffect, useState } from 'react';
import { msUntilNextDay } from '../engine/daily';
import { GAMES, MAX_DAY_POINTS, MAX_GAME_POINTS } from '../engine/games';
import { dayTotal, gameTotal, playedAny } from '../engine/progress';
import { GAME_IDS, type DayProgress, type FlightRun, type GameId } from '../engine/types';
import { loadNickname, saveNickname } from '../storage';

interface Props {
  day: DayProgress;
  flight: FlightRun | null;
  onOpen: (game: GameId) => void;
  onHowTo: () => void;
  onNewDay: () => void;
}

function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

function formatDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function HomeScreen({ day, flight, onOpen, onHowTo, onNewDay }: Props) {
  const [left, setLeft] = useState(() => msUntilNextDay());
  const [nickname, setNickname] = useState(() => loadNickname());

  useEffect(() => {
    const t = setInterval(() => {
      const ms = msUntilNextDay();
      setLeft(ms);
      if (ms < 1000) onNewDay();
    }, 1000);
    return () => clearInterval(t);
  }, [onNewDay]);

  return (
    <div className="column">
      <header className="home-head">
        <p className="muted">{formatDate(day.dateKey)}</p>
        <h1>BizUp</h1>
        <p className="lead">Daily startup decisions</p>
        <p className="muted small">
          New questions in <span className="mono">{formatCountdown(left)}</span>
        </p>
      </header>

      <button className="flight-hero" onClick={() => onOpen('flight')}>
        <span className="flight-hero-rocket" aria-hidden>
          🚀
        </span>
        <span className="flight-hero-text">
          <strong>Startup flight</strong>
          <span className="small">
            Describe your startup and get 7 questions about it: crises, competitors, tricky calls. Dodge the comets and discover new planets!
          </span>
        </span>
        <span className="game-status">
          {!flight
            ? 'Launch'
            : flight.progress.finished
              ? `${gameTotal(flight.progress)} / ${MAX_GAME_POINTS}`
              : 'Resume'}
        </span>
      </button>

      <h2 className="section-title">Today's four games</h2>
      <ul className="game-list">
        {GAME_IDS.map((id) => {
          const g = GAMES[id];
          const gp = day.games[id];
          const status = gp?.finished
            ? `${gameTotal(gp)} / ${MAX_GAME_POINTS}`
            : gp && (gp.attempts.length > 0 || gp.openQuestion)
              ? 'Resume'
              : 'Play';
          return (
            <li key={id}>
              <button className={`game-button${gp?.finished ? ' done' : ''}`} onClick={() => onOpen(id)}>
                <span className="game-icon" aria-hidden>
                  {g.icon}
                </span>
                <span className="game-text">
                  <strong>{g.name}</strong>
                  <span className="muted small">{g.goal}</span>
                </span>
                <span className="game-status">{status}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {playedAny(day) && (
        <p className="day-total">
          Today: <strong>{dayTotal(day)}</strong> / {MAX_DAY_POINTS.toLocaleString('en-US')}
        </p>
      )}

      <footer className="home-foot">
        <button className="link" onClick={onHowTo}>
          How to play
        </button>
        <label className="nickname">
          <span className="muted small">Nickname (optional)</span>
          <input
            value={nickname}
            maxLength={24}
            placeholder="Anonymous founder"
            onChange={(e) => {
              setNickname(e.target.value);
              saveNickname(e.target.value);
            }}
          />
        </label>
      </footer>
    </div>
  );
}
