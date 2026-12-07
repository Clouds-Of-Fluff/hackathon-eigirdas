// Assumptions with their fog, and the real-world quests that clear it.

import { useState, type FormEvent } from 'react';
import { fogRange } from '../engine/fog';
import type { Assumption, AssumptionId, GameState, Quest } from '../engine/types';
import { ASSUMPTION_IDS } from '../engine/types';
import { EVIDENCE_LABEL, num } from './format';

interface Props {
  game: GameState;
  quests: Quest[];
  onCompleteQuest: (quest: Quest, observed: Partial<Record<AssumptionId, number>>) => void;
}

const fmt = (a: Assumption, v: number) => (a.maxValue === 1 ? num(v, 3) : num(v, v < 10 ? 2 : 0));

export function FogPanel({ game, quests, onCompleteQuest }: Props) {
  const [openQuest, setOpenQuest] = useState<string | null>(null);

  return (
    <section>
      <h2>Fog of war</h2>
      <table className="fog">
        <thead>
          <tr>
            <th>Assumption</th>
            <th>You believe</th>
            <th>Evidence</th>
            <th>Could really be</th>
          </tr>
        </thead>
        <tbody>
          {ASSUMPTION_IDS.map((id) => {
            const a = game.assumptions[id];
            const r = fogRange(a);
            return (
              <tr key={id}>
                <td>{a.label}</td>
                <td>
                  {fmt(a, a.believedValue)}
                  {a.observedValue !== undefined && <div className="muted small">observed {fmt(a, a.observedValue)}</div>}
                </td>
                <td>
                  <span className="dots">{'●'.repeat(a.evidenceLevel)}{'○'.repeat(3 - a.evidenceLevel)}</span>{' '}
                  {EVIDENCE_LABEL[a.evidenceLevel]}
                </td>
                <td>
                  {fmt(a, r.min)} – {fmt(a, r.max)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h3>Quests</h3>
      <p className="muted small">Do these in real life, then enter what you found. Self-reported for now.</p>
      <ul className="quests">
        {quests.map((q) => {
          const done = game.completedQuests.includes(q.id);
          return (
            <li key={q.id} className={done ? 'done' : ''}>
              <strong>{done ? '✓ ' : ''}{q.title}</strong>
              <div className="muted small">{q.description}</div>
              <div className="small">
                Clears fog on:{' '}
                {q.targets.map((t) => `${game.assumptions[t.assumptionId].label} → ${EVIDENCE_LABEL[t.toLevel]}`).join('; ')}
              </div>
              {!done && openQuest !== q.id && <button onClick={() => setOpenQuest(q.id)}>I did this</button>}
              {!done && openQuest === q.id && (
                <QuestForm
                  quest={q}
                  onCancel={() => setOpenQuest(null)}
                  onSubmit={(observed) => {
                    onCompleteQuest(q, observed);
                    setOpenQuest(null);
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function QuestForm({
  quest,
  onSubmit,
  onCancel,
}: {
  quest: Quest;
  onSubmit: (observed: Partial<Record<AssumptionId, number>>) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const observed: Partial<Record<AssumptionId, number>> = {};
    for (const t of quest.targets) {
      const v = Number(values[t.assumptionId]);
      if (values[t.assumptionId] === undefined || values[t.assumptionId] === '' || !Number.isFinite(v) || v < 0) {
        setError('Enter a number of zero or more for each field.');
        return;
      }
      observed[t.assumptionId] = v;
    }
    onSubmit(observed);
  };

  return (
    <form className="quest-form" onSubmit={submit}>
      {quest.targets.map((t) => (
        <label key={t.assumptionId}>
          {t.prompt}
          <input
            type="number"
            step="any"
            min="0"
            value={values[t.assumptionId] ?? ''}
            onChange={(e) => setValues({ ...values, [t.assumptionId]: e.target.value })}
          />
        </label>
      ))}
      {error && <p className="error">{error}</p>}
      <button type="submit" className="primary">Complete quest</button>{' '}
      <button type="button" onClick={onCancel}>Cancel</button>
    </form>
  );
}
