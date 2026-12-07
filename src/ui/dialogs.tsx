// RPG-style dialog boxes that open over the world.

import { useState, type FormEvent, type ReactNode } from 'react';
import { renderText } from '../engine/events';
import { fogRange } from '../engine/fog';
import { runwayMonths } from '../engine/rules';
import { raiseChance, raiseOffer } from '../engine/game';
import { businessType, MODEL_CONFIG } from '../engine/model';
import { inflationHistoryText } from '../engine/countries';
import { DATA_SOURCES } from '../engine/dataSources';
import { FOG_QUESTION, FOG_THICKNESS } from '../engine/fogText';
import { QUESTS } from '../content';
import { monthLedger, type ChoiceImpact, type Ledger } from '../engine/ledger';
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

const BASIS_LABEL = { data: 'Based on data', example: 'Real example', assumption: 'Game assumption' } as const;

export function EventDialog({
  card,
  startup,
  competitor,
  country,
  impact,
  onChoose,
}: {
  card: EventCard;
  startup: string;
  competitor: string;
  country: string;
  impact: ChoiceImpact;
  onChoose: (choiceId: string) => void;
}) {
  return (
    <Box label={card.title}>
      <p className="tag">
        {CATEGORY_ICON[card.category]} {card.category}
      </p>
      <h2>{card.title}</h2>
      <p>{renderText(card.description, { startup, competitor, country })}</p>
      <p className="small" hidden={describeEffect(card.effects) === 'No direct effect'}>
        <strong>{impact.eventAlone >= 0 ? 'What it does:' : 'It hits you:'}</strong> {describeEffect(card.effects)}
        {Math.abs(impact.eventAlone) >= 50 && (
          <>
            {' '}
            → <Impact amount={impact.eventAlone} /> cash over the next {impact.months} months.
          </>
        )}
      </p>
      {card.basis && (
        <p className="small basis">
          <span className={`basis-kind ${card.basis.kind}`}>{BASIS_LABEL[card.basis.kind]}</span> {card.basis.note}
          {card.basis.source && (
            <>
              {' '}
              <a href={card.basis.source.url} target="_blank" rel="noreferrer">
                {card.basis.source.name} ↗
              </a>
            </>
          )}
        </p>
      )}
      <p className="speaker">What do you do?</p>
      <div className="choices">
        {card.choices.map((c, i) => (
          <button key={c.id} className="choice" onClick={() => onChoose(c.id)} autoFocus={i === 0}>
            <span>▸ {c.label}</span>
            <span className="small muted">{describeEffect(c.effects)}</span>
            <span className="small">
              <Impact amount={impact.choices[c.id] ?? 0} /> over {impact.months} months, compared with doing nothing
            </span>
            <span className="small muted">{c.consequence}</span>
          </button>
        ))}
      </div>
      <p className="small muted">
        Cash estimates use your own numbers (beliefs and what quests measured), so they are only as good as your
        evidence.
      </p>
      {/* STUB: team mode will collect silent votes from co-founders before revealing them. */}
      <button className="stub" disabled title="Coming later: everyone votes silently, then votes are revealed">
        Team decision (coming soon)
      </button>
    </Box>
  );
}

function Impact({ amount }: { amount: number }) {
  if (Math.abs(amount) < 50) return <span className="impact zero">≈ no change in</span>;
  return (
    <span className={amount > 0 ? 'impact good' : 'impact bad'}>
      ≈ {amount > 0 ? '+' : ''}
      {money(amount)}
    </span>
  );
}

/** Where last month's cash came from and went, with the reason for each line. */
export function LedgerView({ ledger, detailed }: { ledger: Ledger; detailed?: boolean }) {
  const net = ledger.end - ledger.start;
  return (
    <div className="ledger-view">
      <table className="ledger small">
        <tbody>
          {ledger.lines.map((l, i) => (
            <tr key={i} title={l.why}>
              <td>
                {l.label}
                {detailed && <div className="muted why">{l.why}</div>}
              </td>
              <td className={l.amount >= 0 ? 'good' : 'bad'}>
                {l.amount >= 0 ? '+' : ''}
                {money(l.amount)}
              </td>
            </tr>
          ))}
          <tr className="total">
            <td>Month {ledger.month}: {money(ledger.start)} → {money(ledger.end)}</td>
            <td className={net >= 0 ? 'good' : 'bad'}>
              {net >= 0 ? '+' : ''}
              {money(net)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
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
      <p className="small muted">Money from a raise that has not closed is not counted.</p>
      <h3>What the fog hides</h3>
      <p className="small">
        <strong>Fog = a number you have not proven yet.</strong> For each one, the real value could be anywhere in
        “Could really be”. I play out 500 futures, each with random values from those ranges. That is why the forecast is
        a wide band and not one line. Thick fog → wide band → you can't tell when the money runs out. Do quests to
        clear the fog and the band gets narrower.
      </p>
      <table className="fog">
        <thead>
          <tr className="small muted">
            <td>Zone</td>
            <td>Assumption</td>
            <td>Fog</td>
            <td>Could really be</td>
            <td>Similar businesses</td>
            <td>Clear it with</td>
          </tr>
        </thead>
        <tbody>
          {ASSUMPTION_IDS.map((id) => {
            const a = game.assumptions[id];
            const r = fogRange(a);
            const rate = a.maxValue === 1;
            const b = a.benchmark;
            return (
              <tr key={id}>
                <td>{zoneFor(id).name}</td>
                <td title={FOG_QUESTION[id]}>{a.label}</td>
                <td>
                  {'●'.repeat(a.evidenceLevel)}
                  {'○'.repeat(3 - a.evidenceLevel)} {FOG_THICKNESS[a.evidenceLevel]}
                  <div className="small muted">{EVIDENCE_LABEL[a.evidenceLevel]}</div>
                  {a.verifiedBy && <span className="small muted"> ({a.verifiedBy})</span>}
                </td>
                <td>
                  {fmt(rate, r.min)} – {fmt(rate, r.max)}
                </td>
                <td title={b?.note}>
                  {b ? (
                    <>
                      {fmt(rate, b.low)} – {fmt(rate, b.high)}{' '}
                      {b.sources.map((src, i) => (
                        <a key={src.url} href={src.url} target="_blank" rel="noreferrer" title={src.name}>
                          [{i + 1}]
                        </a>
                      ))}
                    </>
                  ) : (
                    <span className="muted">your input</span>
                  )}
                </td>
                <td className="small">
                  {QUESTS.find((q) => q.targets.some((t) => t.assumptionId === id && t.toLevel > a.evidenceLevel))?.title ??
                    (a.evidenceLevel === 3 ? '✓ clear' : 'real data (soon)')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="small muted">
        Guesses with little evidence are pulled toward what similar businesses really see. Founders are usually
        optimistic.
      </p>
      <h3>Your world: {game.setup.country.name}</h3>
      <ul className="small">
        <li>
          Inflation {num(game.setup.country.inflationAnnual * 100, 1)}% a year ({game.setup.country.inflationSource}).
          Your costs grow with it. {inflationHistoryText(game.setup.country.code)}.
        </li>
        {businessType(game.setup.businessType).pricesIncludeVat ? (
          <li>VAT {num(game.setup.country.vatRate * 100, 1)}% is taken out of what consumers pay you.</li>
        ) : (
          <li>Business customers pay invoices about {businessType(game.setup.businessType).receivablesDelayMonths} months after you earn the money (Atradius, Intrum).</li>
        )}
        {businessType(game.setup.businessType).useRetailSeasonality && (
          <li>Demand follows the retail calendar in {game.setup.country.name} (Eurostat retail sales).</li>
        )}
      </ul>
      <p className="small muted">
        Numbers you type in count as “Tested” at most. “Paying data” needs proof from a connected system (
        {DATA_SOURCES.map((d) => d.name).join(', ')}): coming soon.
      </p>
      <p className="speaker">“Clear the fog and I will see more clearly.”</p>
      <button onClick={onClose} autoFocus>Thank you, Oracle</button>
    </Box>
  );
}

// ---- HQ: the numbers ------------------------------------------------------

export function HqDialog({
  game,
  onClose,
  onTeam,
  onRaise,
}: {
  game: GameState;
  onClose: () => void;
  onTeam: (size: number) => void;
  onRaise: () => void;
}) {
  const s = game.state;
  const runway = runwayMonths(s);
  const offer = raiseOffer(game);
  const owed = s.receivables.reduce((a, b) => a + b, 0);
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
        <div><dt>You own</dt><dd>{num(s.ownership * 100, 1)}%</dd></div>
        {owed > 0 && <div><dt>Invoices not paid yet</dt><dd>{money(owed)}</dd></div>}
      </dl>
      {s.month > 0 && monthLedger(game) && (
        <>
          <h3>Where last month's money went</h3>
          <LedgerView ledger={monthLedger(game)!} detailed />
          <RecentMonths game={game} />
        </>
      )}
      <h3>Team</h3>
      {game.setup.team.members && (
        <ul className="small">
          {game.setup.team.members.map((m, i) => (
            <li key={i}>
              <strong>{m.name}</strong>
              {m.role && ` (${m.role})`}: {m.skills.join(', ') || <span className="muted">no skills ticked</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="row team-row">
        <button onClick={() => onTeam(s.teamSize - 1)} disabled={s.teamSize <= 1} title="Let one person go">−</button>
        <span>
          {s.teamSize} {s.teamSize === 1 ? 'person' : 'people'} × {money(game.setup.team.costPerPerson)} ={' '}
          {money(s.teamSize * game.setup.team.costPerPerson * s.costIndex)}/month
        </span>
        <button onClick={() => onTeam(s.teamSize + 1)} title="Hire one person">+</button>
      </div>
      <p className="small muted">
        Each hire beyond your starting team adds about {Math.round(MODEL_CONFIG.demandPerExtraPerson * 100)}% growth
        (game assumption). Salaries rise with inflation.
      </p>
      <h3>Fundraising</h3>
      {s.raise ? (
        <p className="small">
          Pitching investors for {money(s.raise.amount)} ({Math.round(s.raise.dilution * 100)}% of the company).{' '}
          {s.raise.monthsLeft} month{s.raise.monthsLeft === 1 ? '' : 's'} until they decide.
        </p>
      ) : (
        <>
          <p className="small">
            Raise {money(offer.amount)} ({MODEL_CONFIG.raiseRunwayMonths} months of costs) for{' '}
            {Math.round(offer.dilution * 100)}% of the company. Takes {offer.months} months. Chance it closes at your
            current revenue: about {Math.round(raiseChance(s.monthlyRevenue) * 100)}%.
          </p>
          <button onClick={onRaise} disabled={game.status !== 'playing'}>Start raising</button>
          <p className="small muted">
            Dilution: Carta median for seed rounds (19.5%). Timing and odds are game assumptions.
          </p>
        </>
      )}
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
      {(game.setup.competitorDetails || game.setup.struggles?.length || game.setup.problems) && (
        <details className="small">
          <summary>Your notes from the start</summary>
          {game.setup.struggles?.length ? <p>Struggles: {game.setup.struggles.join(', ')}</p> : null}
          {game.setup.problems && <p>Biggest problem: “{game.setup.problems}”</p>}
          {game.setup.competitorDetails && (
            <p>
              Direct competitors: {game.setup.competitorDetails.direct.map((c) => c.name).join(', ') || '—'}. Indirect:{' '}
              {game.setup.competitorDetails.indirect.map((c) => c.name).join(', ') || '—'}.
            </p>
          )}
        </details>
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
              {e.kind === 'team' && <>👥 Team {e.from} → {e.to}</>}
              {e.kind === 'raise' && (
                <>
                  💰 Raise {money(e.amount)} {e.outcome}
                  {e.reason ? `: ${e.reason}` : ''}
                </>
              )}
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

function RecentMonths({ game }: { game: GameState }) {
  const months = Array.from({ length: Math.min(6, game.state.month) }, (_, i) => game.state.month - i)
    .map((m) => monthLedger(game, m))
    .filter((l): l is Ledger => l !== null);
  if (months.length < 2) return null;
  const sumOf = (l: Ledger, f: (amount: number) => boolean) => l.lines.filter((x) => f(x.amount)).reduce((t, x) => t + x.amount, 0);
  return (
    <table className="ledger small recent">
      <thead>
        <tr className="muted">
          <td>Month</td>
          <td>In</td>
          <td>Out</td>
          <td>Net</td>
        </tr>
      </thead>
      <tbody>
        {months.map((l) => (
          <tr key={l.month}>
            <td>{l.month}</td>
            <td className="good">{money(sumOf(l, (a) => a > 0))}</td>
            <td className="bad">{money(sumOf(l, (a) => a < 0))}</td>
            <td className={l.end - l.start >= 0 ? 'good' : 'bad'}>{money(l.end - l.start)}</td>
          </tr>
        ))}
      </tbody>
    </table>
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
        <li>Fog covers numbers you have only guessed. Walk into it to see what it hides; quests clear it.</li>
        <li>Your customers follow you around. Market events come hunting.</li>
      </ul>
      <div className="row">
        <button className="primary" onClick={onResume} autoFocus>Resume</button>
        <button onClick={onRestart}>New game</button>
      </div>
    </Box>
  );
}
