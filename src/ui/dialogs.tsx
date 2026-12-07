// RPG-style dialog boxes that open over the world.

import { useState, type FormEvent, type ReactNode } from 'react';
import { renderText } from '../engine/events';
import { fogRange } from '../engine/fog';
import { runwayMonths } from '../engine/rules';
import type { AssumptionId, EventCard, ForecastResult, GameState, Quest } from '../engine/types';
import { ASSUMPTION_IDS } from '../engine/types';
import { zoneFor } from '../world/map';
import { ForecastPanel } from './ForecastPanel';
import { CATEGORY_ICON, describeEffect, EVIDENCE_LABEL, money, num } from './format';

export type DialogState =
  | { kind: 'event' }
  | { kind: 'quest'; questId: string }
  | { kind: 'oracle' }
  | { kind: 'hq' }
  | { kind: 'killswitch' }
  | { kind: 'pause' }
  | null;

function Box({ children, wide, label }: { children: ReactNode; wide?: boolean; label: string }) {
  return (
    <div className="dialog-layer" role="dialog" aria-modal="true" aria-label={label}>
      <div className={wide ? 'dialog wide' : 'dialog'}>{children}</div>
    </div>
  );
}

// ---- events ---------------------------------------------------------------

export function EventDialog({
  card,
  startup,
  competitor,
  onChoose,
}: {
  card: EventCard;
  startup: string;
  competitor: string;
  onChoose: (choiceId: string) => void;
}) {
  return (
    <Box label={card.title}>
      <p className="tag">
        {CATEGORY_ICON[card.category]} {card.category}
      </p>
      <h2>{card.title}</h2>
      <p>{renderText(card.description, { startup, competitor })}</p>
      <p className="small">
        <strong>It hits you:</strong> {describeEffect(card.effects)}
      </p>
      <p className="speaker">What do you do?</p>
      <div className="choices">
        {card.choices.map((c, i) => (
          <button key={c.id} className="choice" onClick={() => onChoose(c.id)} autoFocus={i === 0}>
            <span>▸ {c.label}</span>
            <span className="small muted">{describeEffect(c.effects)}</span>
          </button>
        ))}
      </div>
      {/* STUB: team mode will collect silent votes from co-founders before revealing them. */}
      <button className="stub" disabled title="Coming later: everyone votes silently, then votes are revealed">
        Team decision (coming soon)
      </button>
    </Box>
  );
}

// ---- quests ---------------------------------------------------------------

export function QuestDialog({
  quest,
  game,
  onComplete,
  onClose,
}: {
  quest: Quest;
  game: GameState;
  onComplete: (observed: Partial<Record<AssumptionId, number>>) => void;
  onClose: () => void;
}) {
  const done = game.completedQuests.includes(quest.id);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const observed: Partial<Record<AssumptionId, number>> = {};
    for (const t of quest.targets) {
      const raw = values[t.assumptionId] ?? '';
      const v = Number(raw);
      if (raw.trim() === '' || !Number.isFinite(v) || v < 0) {
        setError('Write a number of zero or more in each box.');
        return;
      }
      observed[t.assumptionId] = v;
    }
    onComplete(observed);
  };

  if (done) {
    return (
      <Box label={quest.title}>
        <p className="speaker">“Thanks again! The fog is thinner now, right?”</p>
        <p className="muted">✓ You already did: {quest.title}</p>
        <button onClick={onClose} autoFocus>Bye</button>
      </Box>
    );
  }

  return (
    <Box label={quest.title}>
      <p className="speaker">“Hey! Want to know what's really out there? Go do this in real life:”</p>
      <h2>{quest.title}</h2>
      <p>{quest.description}</p>
      <p className="small muted">
        Clears fog in:{' '}
        {quest.targets
          .map((t) => `${zoneFor(t.assumptionId).name} (${game.assumptions[t.assumptionId].label} → ${EVIDENCE_LABEL[t.toLevel]})`)
          .join(', ')}
      </p>
      <form onSubmit={submit}>
        <p className="speaker">“Done it? Tell me what you found.”</p>
        {quest.targets.map((t, i) => (
          <label key={t.assumptionId}>
            {t.prompt}
            <input
              type="number"
              step="any"
              min="0"
              autoFocus={i === 0}
              value={values[t.assumptionId] ?? ''}
              onChange={(e) => setValues({ ...values, [t.assumptionId]: e.target.value })}
            />
          </label>
        ))}
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button type="submit" className="primary">I did it!</button>
          <button type="button" onClick={onClose}>Not yet</button>
        </div>
      </form>
    </Box>
  );
}

// ---- the Oracle: forecast and fog -----------------------------------------

const fmt = (rate: boolean, v: number) => (rate ? `${num(v * 100, 1)}%` : num(v, v < 10 ? 2 : 0));

export function OracleDialog({ game, forecast, onClose }: { game: GameState; forecast: ForecastResult; onClose: () => void }) {
  return (
    <Box wide label="The Oracle">
      <p className="speaker">“I have seen 500 futures for {game.setup.startupName}…”</p>
      <ForecastPanel game={game} forecast={forecast} />
      <h3>What the fog hides</h3>
      <table className="fog">
        <tbody>
          {ASSUMPTION_IDS.map((id) => {
            const a = game.assumptions[id];
            const r = fogRange(a);
            const rate = a.maxValue === 1;
            return (
              <tr key={id}>
                <td>{zoneFor(id).name}</td>
                <td>{a.label}</td>
                <td>
                  {'●'.repeat(a.evidenceLevel)}
                  {'○'.repeat(3 - a.evidenceLevel)} {EVIDENCE_LABEL[a.evidenceLevel]}
                </td>
                <td>
                  {fmt(rate, r.min)} – {fmt(rate, r.max)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="speaker">“Clear the fog and I will see more clearly.”</p>
      <button onClick={onClose} autoFocus>Thank you, Oracle</button>
    </Box>
  );
}

// ---- HQ: the numbers ------------------------------------------------------

export function HqDialog({ game, onClose }: { game: GameState; onClose: () => void }) {
  const s = game.state;
  const runway = runwayMonths(s);
  return (
    <Box label="HQ">
      <h2>{game.setup.startupName} HQ</h2>
      {game.setup.idea && <p className="muted">{game.setup.idea}</p>}
      <dl className="stats">
        <div><dt>Cash</dt><dd>{money(s.cash)}</dd></div>
        <div><dt>Customers</dt><dd>{num(Math.floor(s.customers))}</dd></div>
        <div><dt>Revenue / month</dt><dd>{money(s.monthlyRevenue)}</dd></div>
        <div><dt>Burn / month</dt><dd>{money(s.monthlyBurn)}</dd></div>
        <div><dt>Runway</dt><dd>{s.month === 0 ? '—' : runway > 99 ? '99+ months' : `${num(runway, 1)} months`}</dd></div>
        <div><dt>Month</dt><dd>{s.month}</dd></div>
      </dl>
      {s.activeEffects.length > 0 && (
        <>
          <h3>Still affecting you</h3>
          <ul className="small">
            {s.activeEffects.map((e, i) => (
              <li key={i}>
                {e.source}
                {e.remainingMonths === null ? ' (permanent)' : ` (${e.remainingMonths} more months)`}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>Journal</h3>
      {game.log.length === 0 ? (
        <p className="muted small">Nothing has happened yet.</p>
      ) : (
        <ul className="journal small">
          {[...game.log].reverse().map((e, i) => (
            <li key={i}>
              <span className="muted">M{e.month}</span>{' '}
              {e.kind === 'event' && <>{CATEGORY_ICON[e.category]} {e.title} → {e.choiceLabel}</>}
              {e.kind === 'quest' && <>✓ {e.title}</>}
              {e.kind === 'killSwitch' && <>⏸ Kill switch → {e.decision}: “{e.reason}”</>}
            </li>
          ))}
        </ul>
      )}
      <p className="small muted">
        Kill switch: from month {game.setup.killSwitch.byMonth}, stop or pivot if runway &lt;{' '}
        {game.setup.killSwitch.minRunwayMonths} months or customers &lt; {game.setup.killSwitch.minPayingCustomers}.
      </p>
      <button onClick={onClose} autoFocus>Back outside</button>
    </Box>
  );
}

// ---- kill switch ----------------------------------------------------------

export function KillSwitchDialog({
  triggers,
  onDecide,
}: {
  triggers: string[];
  onDecide: (decision: 'pivot' | 'persevere', reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const ok = reason.trim().length >= 3;
  return (
    <Box label="Kill switch">
      <p className="tag">⏸ A stone with your own handwriting on it blocks the path</p>
      <h2>Your own rule says pivot or stop.</h2>
      <ul>
        {triggers.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <label>
        Explain your decision (it goes in your journal)
        <textarea rows={3} value={reason} autoFocus onChange={(e) => setReason(e.target.value)} />
      </label>
      <div className="row">
        <button disabled={!ok} onClick={() => onDecide('pivot', reason.trim())}>Pivot</button>
        <button disabled={!ok} onClick={() => onDecide('persevere', reason.trim())}>Persevere</button>
      </div>
    </Box>
  );
}

// ---- pause ----------------------------------------------------------------

export function PauseDialog({ onResume, onRestart }: { onResume: () => void; onRestart: () => void }) {
  return (
    <Box label="Paused">
      <h2>Paused</h2>
      <ul className="small">
        <li>Walk: WASD, arrow keys, or click where you want to go</li>
        <li>Talk: E or Space near someone (or click them)</li>
        <li>A month passes every few seconds. N skips ahead.</li>
        <li>Hearts are your runway: each heart is about 4 months of cash.</li>
        <li>Your customers follow you around. Market events come hunting.</li>
      </ul>
      <div className="row">
        <button className="primary" onClick={onResume} autoFocus>Resume</button>
        <button onClick={onRestart}>New game</button>
      </div>
    </Box>
  );
}
