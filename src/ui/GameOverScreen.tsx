// Why you lost: month reached, worst events, remaining fog, plan vs reality.

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { stillFogged, worstEvents } from '../engine/game';
import type { GameState } from '../engine/types';
import { CATEGORY_ICON, EVIDENCE_LABEL, money, num } from './format';
import benchmarks from '../data/benchmarks.json';

interface Props {
  game: GameState;
  onRestart: () => void;
}

export function GameOverScreen({ game, onRestart }: Props) {
  const worst = worstEvents(game);
  const fogged = stillFogged(game);
  const decisions = game.log.filter((e) => e.kind === 'killSwitch');
  const months = Math.max(game.history.length, game.plannedPath.length);
  const rows = Array.from({ length: months }, (_, m) => ({
    month: m,
    plan: game.plannedPath[m],
    actual: game.history[m]?.cash,
  }));

  return (
    <div className="gameover">
      <h1>🪦 Out of cash</h1>
      <p className="headline">
        {game.setup.startupName} ran out of money in month {game.state.month}.
        {game.state.ownership < 1 && <> You owned {num(game.state.ownership * 100, 1)}% of it.</>}
      </p>
      <p className="small muted">
        For scale: {Math.round(benchmarks.survival.oneYear * 100)}% of new EU businesses survive their first year and{' '}
        {Math.round(benchmarks.survival.fiveYear * 100)}% survive five (all firms, not only startups).{' '}
        <a href={benchmarks.survival.sources[1].url} target="_blank" rel="noreferrer">Eurostat ↗</a>
      </p>

      <section>
        <h2>Your plan vs what actually happened</h2>
        <div className="chart">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="#f0f0f0" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(v: number) => `€${Math.round(v / 1000)}k`} width={56} />
              <Tooltip formatter={(v: unknown) => money(Number(v))} labelFormatter={(m) => `Month ${m}`} />
              <ReferenceLine y={0} stroke="#c00" />
              <Line dataKey="plan" name="Your plan" stroke="#9a9aa0" dot={false} isAnimationActive={false} />
              <Line dataKey="actual" name="Actual" stroke="#111" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="legend small">
          <span className="swatch" style={{ background: '#9a9aa0' }} /> Your plan (believed numbers, no events)
          <span className="swatch" style={{ background: '#111' }} /> Actual
        </p>
      </section>

      <section>
        <h2>Events that hurt most</h2>
        {worst.length === 0 ? (
          <p className="muted">No single event did much damage. The numbers themselves were the problem.</p>
        ) : (
          <ol>
            {worst.map((e, i) => (
              <li key={i}>
                {CATEGORY_ICON[e.category]} <strong>{e.title}</strong> (month {e.month}) → you chose “{e.choiceLabel}”.
                About {money(e.cashImpact)} over the next 6 months.
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2>Still in the fog</h2>
        {fogged.length === 0 ? (
          <p className="muted">You had evidence for every assumption.</p>
        ) : (
          <ul>
            {fogged.map((a) => (
              <li key={a.id}>
                {a.label}: you believed {a.believedValue}, evidence was “{EVIDENCE_LABEL[a.evidenceLevel]}”
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Your path</h2>
        <ul className="log">
          {game.log.length === 0 && <li className="muted">No events or decisions.</li>}
          {game.log.map((e, i) => (
            <li key={i}>
              <span className="muted">M{e.month}</span>{' '}
              {e.kind === 'event' && <>{e.title} → {e.choiceLabel}</>}
              {e.kind === 'quest' && <>✓ Quest: {e.title}</>}
              {e.kind === 'killSwitch' && <>⏸ Kill switch → {e.decision}: “{e.reason}”</>}
            </li>
          ))}
        </ul>
        {decisions.length === 0 && (
          <p className="muted small">Your kill switch never fired.</p>
        )}
      </section>

      <button className="primary" onClick={onRestart}>Play again</button>
    </div>
  );
}
