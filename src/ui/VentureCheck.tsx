// After a flight: what the answers say about the venture, by category, and where to test or pivot.

import { CATEGORY_CHECK, ventureCheck } from '../engine/theory';
import type { FlightRun } from '../engine/types';

export function VentureCheck({ run }: { run: FlightRun }) {
  const results = ventureCheck(run.questions, run.progress.attempts);
  return (
    <section className="venture-check" aria-labelledby="vc-title">
      <h2 id="vc-title">Your venture check</h2>
      {results.map((r) => {
        const info = CATEGORY_CHECK[r.category];
        const pct = r.max ? Math.round((r.points / r.max) * 100) : 0;
        const weak = r.missed.length > 0;
        return (
          <div key={r.category} className={`vc-row${weak ? ' vc-weak' : ''}`}>
            <div className="vc-head">
              <strong>{r.category}</strong>
              <span className="mono small">
                {r.points}/{r.max}
              </span>
            </div>
            <div className="vc-bar" aria-hidden>
              <div style={{ width: `${pct}%` }} />
            </div>
            <p className="small muted">{info.tests}</p>
            <p className="small">{weak ? info.weak : info.strong}</p>
            {r.missed.map(({ question, theory }) =>
              theory ? (
                <p key={question.id} className="small vc-todo">
                  <strong>{theory.name}:</strong> {theory.ifMissed}
                </p>
              ) : null,
            )}
          </div>
        );
      })}
    </section>
  );
}
