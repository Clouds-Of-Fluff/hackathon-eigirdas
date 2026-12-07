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

const WHY = [
  {
    icon: '🧪',
    title: 'Test your venture',
    text: ' Seven situations written for your startup show how your plan holds up under pressure.',
  },
  {
    icon: '☄️',
    title: 'Learn the challenges ahead',
    text: ' Cash crunches, outages, price wars, copycats and thinking traps that real founders face.',
  },
  {
    icon: '🧭',
    title: 'See where you could pivot',
    text: ' The questions you miss point to weak spots: a different niche, customer group or business model.',
  },
];

const EXAMPLE =
  'Bake Box delivers a weekly box of fresh pastries from local bakeries to offices in Vilnius. Offices pay a monthly subscription per team. We have 12 paying offices and compete with Wolt and supermarket deliveries.';

export function FlightIntake({ onReady, onBack }: Props) {
  const last = loadLastSummary();
  const [name, setName] = useState(last.name);
  const [summary, setSummary] = useState(last.summary);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'why' | 'form'>('why');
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

      {step === 'why' ? (
        <div className="flight-card">
          <h1 className="intake-title">Why fly?</h1>
          <p className="muted">
            Most startups don't fail because of a bad idea. They fail on a crisis they didn't plan for, a rival
            they didn't see coming, or a number they read wrong. This flight lets you meet those moments in five
            minutes, before they happen for real.
          </p>
          <ul className="why-list">
            {WHY.map((w) => (
              <li key={w.title}>
                <span className="why-icon" aria-hidden>
                  {w.icon}
                </span>
                <span>
                  <strong>{w.title}</strong>
                  <span className="small muted">{w.text}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="small muted">
            After every answer you see why the best move is right, with the startup principle behind it and a
            source. After the flight you get a venture check: where you're strong, and where to test or pivot.
          </p>
          <button className="primary" onClick={() => setStep('form')}>
            Describe my startup →
          </button>
        </div>
      ) : (
      <div className="flight-card">
        <button className="link small" onClick={() => setStep('why')}>
          ← Why play this?
        </button>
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
      )}
    </div>
  );
}
