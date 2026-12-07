// Main loop: month counter, HP bar, forecast, fog, event and kill-switch prompts.

import { useMemo } from 'react';
import { EVENT_CARDS, QUESTS } from '../content';
import {
  advanceMonth,
  canAdvance,
  completeQuest,
  decideKillSwitch,
  gameForecast,
  resolveEvent,
} from '../engine/game';
import { runwayMonths } from '../engine/rules';
import type { GameState } from '../engine/types';
import { EventModal } from './EventModal';
import { FogPanel } from './FogPanel';
import { ForecastPanel } from './ForecastPanel';
import { KillSwitchModal } from './KillSwitchModal';
import { CATEGORY_ICON, money, num } from './format';

interface Props {
  game: GameState;
  setGame: (g: GameState) => void;
  onRestart: () => void;
}

const HP_MAX_MONTHS = 24;

export function GameScreen({ game, setGame, onRestart }: Props) {
  const { state, setup } = game;
  // Recompute only when the month or the evidence changes, not on every render.
  const forecast = useMemo(() => gameForecast(game), [game.state, game.assumptions, game.setup.seed]);
  const runway = runwayMonths(state);
  const hp = Math.max(0, Math.min(1, runway / HP_MAX_MONTHS));
  const card = EVENT_CARDS.find((c) => c.id === game.pendingEventId);
  const competitor = setup.competitors.length
    ? setup.competitors[state.month % setup.competitors.length]
    : 'A competitor';
  const lastEvent = [...game.log].reverse().find((e) => e.kind === 'event');

  return (
    <div className="game">
      <header className="top">
        <div>
          <h1>{setup.startupName}</h1>
          <span className="muted">Month {state.month}</span>
        </div>
        <div className="actions">
          <button className="primary" disabled={!canAdvance(game)} onClick={() => setGame(advanceMonth(game, EVENT_CARDS))}>
            Next month →
          </button>
          <button onClick={onRestart}>New game</button>
        </div>
      </header>

      <section>
        <div className="hp-label">
          <strong>Runway</strong>{' '}
          {state.month === 0
            ? 'starts counting after your first month'
            : runway >= HP_MAX_MONTHS
              ? `${HP_MAX_MONTHS}+ months at current burn`
              : `${num(runway, 1)} months at current burn`}
        </div>
        <div className="hp" aria-label="Runway">
          <div className="hp-fill" style={{ width: `${hp * 100}%`, background: hp < 0.25 ? '#c00' : '#111' }} />
        </div>
        <dl className="stats">
          <div><dt>Cash</dt><dd>{money(state.cash)}</dd></div>
          <div><dt>Customers</dt><dd>{num(Math.floor(state.customers))}</dd></div>
          <div><dt>Revenue / mo</dt><dd>{money(state.monthlyRevenue)}</dd></div>
          <div><dt>Burn / mo</dt><dd>{money(state.monthlyBurn)}</dd></div>
        </dl>
        {state.activeEffects.length > 0 && (
          <p className="small muted">
            Active effects:{' '}
            {state.activeEffects
              .map((e) => `${e.source}${e.remainingMonths === null ? '' : ` (${e.remainingMonths} mo left)`}`)
              .join(' · ')}
          </p>
        )}
        {lastEvent?.kind === 'event' && lastEvent.month === state.month && (
          <p className="notice">
            {lastEvent.choiceLabel}: {lastEvent.consequence}
          </p>
        )}
      </section>

      <ForecastPanel game={game} forecast={forecast} />

      <FogPanel
        game={game}
        quests={QUESTS}
        onCompleteQuest={(q, observed) => setGame(completeQuest(game, q, observed))}
      />

      <section>
        <h2>Log</h2>
        {game.log.length === 0 && <p className="muted">Nothing yet. Press “Next month”.</p>}
        <ul className="log">
          {[...game.log].reverse().map((e, i) => (
            <li key={i}>
              <span className="muted">M{e.month}</span>{' '}
              {e.kind === 'event' && (
                <>
                  {CATEGORY_ICON[e.category]} {e.title} → <em>{e.choiceLabel}</em>
                </>
              )}
              {e.kind === 'quest' && <>✓ Quest: {e.title}</>}
              {e.kind === 'killSwitch' && (
                <>
                  ⏸ Kill switch → <strong>{e.decision}</strong>: “{e.reason}”
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      {card && (
        <EventModal
          card={card}
          startup={setup.startupName}
          competitor={competitor}
          onChoose={(choiceId) => setGame(resolveEvent(game, EVENT_CARDS, choiceId))}
        />
      )}
      {!card && game.killSwitch.status === 'pending' && (
        <KillSwitchModal
          triggers={game.killSwitch.triggers}
          onDecide={(decision, reason) => setGame(decideKillSwitch(game, decision, reason))}
        />
      )}
    </div>
  );
}
