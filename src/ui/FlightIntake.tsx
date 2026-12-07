// Before a flight: the player describes their startup, then Claude writes seven questions about it.

import { useState } from 'react';
import { SUMMARY_MAX, SUMMARY_MIN } from '../engine/flight';
import type { FlightRun } from '../engine/types';
import { createFlight } from '../flightApi';
import { loadLastSummary } from '../storage';
import { SpaceScene } from './SpaceScene';

interface Props {
  onReady: (run: FlightRun, notice?: string) => void;
  onBack: () => void;
}

const PROMPTS = ['What do you sell?', 'Who pays for it?', 'How do you make money?', 'Who else does this?'];

const EXAMPLE =
  'Bake Box delivers a weekly box of fresh pastries from local bakeries to offices in Vilnius. Offices pay a monthly subscription per team. We have 12 paying offices and compete with Wolt and supermarket deliveries.';

export function FlightIntake({ onReady, onBack }: Props) {
  const last = loadLastSummary();
  const [name, setName] = useState(last.name);
  const [summary, setSummary] = useState(last.summary);
  const [loading, setLoading] = useState(false);
  const length = summary.trim().length;
  const ok = length >= SUMMARY_MIN;

  const launch = async () => {
    if (!ok || loading) return;
    setLoading(true);
    const { run, fallbackReason } = await createFlight(summary.trim(), name.trim());
    onReady(run, fallbackReason ? `Using standard questions: ${fallbackReason}` : undefined);
  };

  return (
    <div className="flight">
      <SpaceScene phase="pad" approach={0} level={0} dodgeSide="left" cometKey="pad">
        <div className="hud">
          <button className="hud-back" onClick={onBack} aria-label="Back to today">
            ←
          </button>
          <span className="hud-title">🚀 Startup flight</span>
        </div>
        {loading && (
          <div className="countdown" role="status">
            Fuelling up… writing 7 questions about {name.trim() || 'your startup'}
          </div>
        )}
      </SpaceScene>

      <div className="flight-card">
        <h1 className="intake-title">Tell us about your startup</h1>
        <p className="muted">
          You'll get seven questions about <strong>your</strong> startup: crises, competitors and tricky calls. Good
          calls dodge the comet and fly you to a new planet. Miss once and you fall back a planet; miss twice in
          a row and you crash back to Earth.
        </p>

        <label className="field">
          <span className="small muted">Startup name (optional)</span>
          <input value={name} maxLength={60} placeholder="e.g. Bake Box" onChange={(e) => setName(e.target.value)} />
        </label>

        <label className="field">
          <span className="small muted">Summary</span>
          <textarea
            value={summary}
            rows={6}
            maxLength={SUMMARY_MAX}
            placeholder={EXAMPLE}
            onChange={(e) => setSummary(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) launch();
            }}
          />
        </label>
        <div className="hints">
          {PROMPTS.map((p) => (
            <span key={p} className="chip">
              {p}
            </span>
          ))}
        </div>
        <p className="small muted">
          {ok ? `${length} / ${SUMMARY_MAX}` : `At least ${SUMMARY_MIN} characters (${length} so far).`}{' '}
          {!summary && (
            <button className="link small" onClick={() => setSummary(EXAMPLE)}>
              Use the example
            </button>
          )}
        </p>

        <button className="primary" disabled={!ok || loading} onClick={launch}>
          {loading ? 'Writing your questions…' : 'Launch 🚀'}
        </button>
        <p className="small muted">
          Your summary is sent to Claude (Anthropic's AI) to write the questions. If that isn't available, you get
          standard startup questions instead.
        </p>
      </div>
    </div>
  );
}
