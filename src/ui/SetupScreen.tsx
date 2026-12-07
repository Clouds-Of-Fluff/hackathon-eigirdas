// The character sheet: the founder's startup and their beliefs about it.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { drawPortrait } from '../world/render';
import { ASSUMPTION_DEFS, makeAssumptions } from '../engine/assumptions';
import { newGame } from '../engine/game';
import { randomSeed } from '../engine/rng';
import type { AssumptionId, GameState } from '../engine/types';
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
  const [competitors, setCompetitors] = useState('BigCo, CheapApp');
  const [values, setValues] = useState(initialValues);
  const [minRunway, setMinRunway] = useState('3');
  const [minCustomers, setMinCustomers] = useState('50');
  const [byMonth, setByMonth] = useState('6');
  const [seed, setSeed] = useState(() => String(randomSeed()));
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = (s: string) => Number(s);
    const numbers = [startingCash, minRunway, minCustomers, byMonth, seed, ...Object.values(values)];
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
        startingCash: n(startingCash),
        competitors: competitors.split(',').map((c) => c.trim()).filter(Boolean),
        killSwitch: { minRunwayMonths: n(minRunway), minPayingCustomers: n(minCustomers), byMonth: n(byMonth) },
        assumptions: makeAssumptions(believed),
        seed: Math.floor(n(seed)) >>> 0,
      }),
    );
  };

  return (
    <form className="setup" onSubmit={submit}>
      <div className="setup-head">
        <Portrait />
        <div>
          <h1>Runway</h1>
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
        <label>
          Competitors (comma-separated)
          <input value={competitors} onChange={(e) => setCompetitors(e.target.value)} />
        </label>
      </fieldset>

      <fieldset>
        <legend>Your beliefs (all start as gut feeling, deep in the fog)</legend>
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
