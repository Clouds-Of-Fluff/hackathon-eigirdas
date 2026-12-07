// The founder's own pre-committed rule fired: pivot or persevere, with a reason.

import { useState } from 'react';

interface Props {
  triggers: string[];
  onDecide: (decision: 'pivot' | 'persevere', reason: string) => void;
}

export function KillSwitchModal({ triggers, onDecide }: Props) {
  const [reason, setReason] = useState('');
  const ok = reason.trim().length >= 3;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="ks-title">
      <div className="modal">
        <h2 id="ks-title">⏸ Your own rule says pivot or stop.</h2>
        <ul>
          {triggers.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <label>
          Explain your decision (this is logged)
          <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <div className="choices row">
          <button disabled={!ok} onClick={() => onDecide('pivot', reason.trim())}>Pivot</button>
          <button disabled={!ok} onClick={() => onDecide('persevere', reason.trim())}>Persevere</button>
        </div>
      </div>
    </div>
  );
}
