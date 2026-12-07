// The character sheet: the founder's startup and their beliefs about it.

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { drawPortrait } from '../world/render';
import { ASSUMPTION_DEFS, benchmarksFor, benchmarkWarnings, makeAssumptions } from '../engine/assumptions';
import { COUNTRY_CODES, countryInfo, type LiveInflation } from '../engine/countries';
import { businessType } from '../engine/model';
import { fetchLatestInflation, type CompetitorResult } from '../liveData';
import { CompetitorFinder, StrugglesPicker, TeamEditor } from './SetupExtras';
import { newGame } from '../engine/game';
import { randomSeed } from '../engine/rng';
import type { AssumptionId, BusinessType, GameState, Struggle, TeamMember } from '../engine/types';
import { ASSUMPTION_IDS } from '../engine/types';

interface Props {
  onStart: (g: GameState) => void;
}

const initialValues = Object.fromEntries(
  ASSUMPTION_IDS.map((id) => [id, String(ASSUMPTION_DEFS[id].defaultValue)]),
) as Record<AssumptionId, string>;

export function SetupScreen({ onStart }: Props) {
  const [startupName, setStartupName] = useState('My Startup');
  const [idea, setIdea] = useState('');
  const [startingCash, setStartingCash] = useState('50000');
  const [type, setType] = useState<BusinessType>('b2c-subscription');
  const [country, setCountry] = useState('LT');
  const [live, setLive] = useState<Record<string, LiveInflation | null | 'loading'>>({});
  const [members, setMembers] = useState<TeamMember[]>([
    { name: '', role: 'CEO', skills: ['Sales'] },
    { name: '', role: 'CTO', skills: ['Product & tech'] },
  ]);
  const [costPerPerson, setCostPerPerson] = useState('2500');
  const [competitors, setCompetitors] = useState('');
  const [found, setFound] = useState<CompetitorResult | null>(null);
  const [struggles, setStruggles] = useState<Struggle[]>([]);
  const [problems, setProblems] = useState('');
  const [values, setValues] = useState(initialValues);
  const [minRunway, setMinRunway] = useState('3');
  const [minCustomers, setMinCustomers] = useState('50');
  const [byMonth, setByMonth] = useState('6');
  const [seed, setSeed] = useState(() => String(randomSeed()));
  const [error, setError] = useState('');

  // Ask Eurostat for this month's inflation; fall back to the saved figure.
  useEffect(() => {
    if (live[country] !== undefined) return;
    const ctl = new AbortController();
    setLive((l) => ({ ...l, [country]: 'loading' }));
    fetchLatestInflation(country, ctl.signal).then((v) => setLive((l) => ({ ...l, [country]: v })));
    return () => ctl.abort();
  }, [country]);
  const liveNow = live[country];
  const info = countryInfo(country, liveNow && liveNow !== 'loading' ? liveNow : null);

  const warnings = useMemo(() => {
    const believed = Object.fromEntries(ASSUMPTION_IDS.map((id) => [id, Number(values[id])]));
    return benchmarkWarnings(makeAssumptions(believed, type));
  }, [values, type]);

  const useTypical = () => {
    const bm = benchmarksFor(type);
    const next = { ...values };
    for (const id of ASSUMPTION_IDS) if (bm[id]) next[id] = String(bm[id]!.typical);
    setValues(next);
  };

  const competitorNames = competitors.split(',').map((c) => c.trim()).filter(Boolean);
  const onFound = (r: CompetitorResult) => {
    setFound(r);
    setCompetitors([...r.direct, ...r.indirect].map((c) => c.name).join(', '));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = (s: string) => Number(s);
    const numbers = [startingCash, costPerPerson, minRunway, minCustomers, byMonth, seed, ...Object.values(values)];
    if (numbers.some((s) => s.trim() === '' || !Number.isFinite(n(s)) || n(s) < 0)) {
      setError('All numbers must be filled in and zero or more.');
      return;
    }
    if (n(values.conversionRate) > 1 || n(values.monthlyChurn) > 1) {
      setError('Conversion rate and churn are rates between 0 and 1 (e.g. 0.02 for 2%).');
      return;
    }
    const believed = Object.fromEntries(ASSUMPTION_IDS.map((id) => [id, n(values[id])]));
    onStart(
      newGame({
        startupName: startupName.trim() || 'My Startup',
        idea: idea.trim(),
        businessType: type,
        country: info,
        startCalendarMonth: new Date().getMonth(),
        team: {
          size: members.length,
          costPerPerson: n(costPerPerson),
          members: members.map((m, i) => ({ ...m, name: m.name.trim() || `Person ${i + 1}`, role: m.role.trim() })),
        },
        startingCash: n(startingCash),
        competitors: competitorNames.length ? competitorNames : ['A competitor'],
        ...(found ? { competitorDetails: found } : {}),
        struggles,
        problems: problems.trim(),
        killSwitch: { minRunwayMonths: n(minRunway), minPayingCustomers: n(minCustomers), byMonth: n(byMonth) },
        assumptions: makeAssumptions(believed, type),
        seed: Math.floor(n(seed)) >>> 0,
      }),
    );
  };

  return (
    <form className="setup" onSubmit={submit}>
      <div className="setup-head">
        <Portrait />
        <div>
          <h1>BizUp</h1>
          <p>Create your startup. It will walk out into a world full of market events.</p>
          <p className="muted small">Anything you haven't proven yet becomes fog.</p>
        </div>
      </div>

      <fieldset>
        <legend>Who are you?</legend>
        <label>
          Name
          <input value={startupName} onChange={(e) => setStartupName(e.target.value)} />
        </label>
        <label>
          Idea
          <textarea rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="What are you building, for whom?" />
        </label>
        <label>
          Starting cash (€)
          <input type="number" min="0" value={startingCash} onChange={(e) => setStartingCash(e.target.value)} />
        </label>
      </fieldset>

      <fieldset>
        <legend>Your competition</legend>
        <CompetitorFinder idea={idea} country={info.name} result={found} onResult={onFound} />
        <label>
          Competitors (comma-separated, edit freely)
          <input value={competitors} onChange={(e) => setCompetitors(e.target.value)} placeholder="Find them above, or type them" />
        </label>
      </fieldset>

      <fieldset>
        <legend>Your real world</legend>
        <label>
          What kind of business?
          <select value={type} onChange={(e) => setType(e.target.value as BusinessType)}>
            <option value="b2c-subscription">{businessType('b2c-subscription').label}</option>
            <option value="b2b-saas">{businessType('b2b-saas').label}</option>
          </select>
        </label>
        <label>
          Country
          <select value={country} onChange={(e) => setCountry(e.target.value)}>
            {COUNTRY_CODES.map((c) => (
              <option key={c} value={c}>{countryInfo(c).name}</option>
            ))}
          </select>
        </label>
        <p className="small muted">
          Inflation {liveNow === 'loading' ? '…' : `${(info.inflationAnnual * 100).toFixed(1)}%`} ({liveNow === 'loading' ? 'asking Eurostat' : info.inflationSource})
          {' · '}VAT {(info.vatRate * 100).toFixed(1)}%
          {businessType(type).pricesIncludeVat ? ' (comes out of your price)' : ' (added on top for businesses)'}
          {businessType(type).useRetailSeasonality ? ' · seasons from Eurostat retail sales' : ' · invoices paid ~2 months late'}
        </p>
      </fieldset>

      <fieldset>
        <legend>Your team ({members.length} {members.length === 1 ? 'person' : 'people'})</legend>
        <TeamEditor members={members} onChange={setMembers} />
        <label>
          Cost per person per month, salary and taxes (€)
          <input type="number" min="0" value={costPerPerson} onChange={(e) => setCostPerPerson(e.target.value)} />
        </label>
      </fieldset>

      <fieldset>
        <legend>What is hard right now?</legend>
        <StrugglesPicker struggles={struggles} problems={problems} onStruggles={setStruggles} onProblems={setProblems} />
      </fieldset>

      <fieldset>
        <legend>Your beliefs (all start as gut feeling, deep in the fog)</legend>
        <div className="fog-explainer small">
          <strong>🌫️ What is the fog?</strong> Each number below is a guess, so in the game it is hidden in fog. If you
          guess 2% of visitors will pay, the real number might be anywhere from 0.2% to 3%. The game secretly picks the
          real value from that range, and you find out by playing. Thick fog = a wide range = a forecast you can't trust.
          Quests (real-world tests like talking to customers) clear the fog and narrow the range.
        </div>
        <div className="grid">
        {ASSUMPTION_IDS.map((id) => (
          <label key={id}>
            {ASSUMPTION_DEFS[id].label} <span className="muted">({ASSUMPTION_DEFS[id].unit})</span>
            <input
              type="number"
              step="any"
              min="0"
              value={values[id]}
              onChange={(e) => setValues({ ...values, [id]: e.target.value })}
            />
          </label>
        ))}
        </div>
        {warnings.length > 0 && (
          <div className="warnings small">
            <p><strong>⚠ Reality check</strong></p>
            <ul>
              {warnings.map((w) => <li key={w.id}>{w.text}</li>)}
            </ul>
            <p className="muted">You can keep your guess. The fog will lean toward reality until you prove it.</p>
          </div>
        )}
        <button type="button" onClick={useTypical}>Use typical values for this kind of business</button>
      </fieldset>

      <fieldset>
        <legend>Your kill switch: decide now when you would stop or pivot</legend>
        <label>
          Check from month
          <input type="number" min="0" value={byMonth} onChange={(e) => setByMonth(e.target.value)} />
        </label>
        <label>
          Minimum runway (months)
          <input type="number" min="0" step="any" value={minRunway} onChange={(e) => setMinRunway(e.target.value)} />
        </label>
        <label>
          Minimum paying customers
          <input type="number" min="0" value={minCustomers} onChange={(e) => setMinCustomers(e.target.value)} />
        </label>
      </fieldset>

      <details>
        <summary>Advanced</summary>
        <label>
          Seed (same seed = same game)
          <input type="number" min="0" value={seed} onChange={(e) => setSeed(e.target.value)} />
        </label>
      </details>

      {error && <p className="error">{error}</p>}
      <button type="submit" className="primary">Start game →</button>
    </form>
  );
}

/** Your startup, idling happily. */
function Portrait() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = 120 * dpr;
    canvas.height = 140 * dpr;
    let raf = 0;
    const frame = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPortrait(ctx, 120, 140, now / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} aria-hidden />;
}
