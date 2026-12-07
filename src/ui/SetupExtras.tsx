// Onboarding blocks: competitor search, the team, and the founder's struggles.

import { useState } from 'react';
import { findCompetitors, type CompetitorResult } from '../liveData';
import { skillGaps } from '../engine/team';
import { SKILLS, STRUGGLES, type Competitor, type Skill, type Struggle, type TeamMember } from '../engine/types';

// ---- competitors -------------------------------------------------------------

export function CompetitorFinder({
  idea,
  country,
  result,
  onResult,
}: {
  idea: string;
  country: string;
  result: CompetitorResult | null;
  onResult: (r: CompetitorResult) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = idea.trim().length >= 10;

  const search = async () => {
    setBusy(true);
    setError('');
    try {
      onResult(await findCompetitors(idea.trim(), country));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="competitor-finder">
      <button type="button" onClick={search} disabled={!ready || busy} title={ready ? '' : 'Describe your idea first'}>
        {busy ? '🔎 Searching the web… (up to a minute)' : '🔎 Find my competitors'}
      </button>
      {!ready && <span className="small muted"> Describe your idea above first.</span>}
      {error && <p className="error small">{error}</p>}
      {result && (
        <div className="competitor-lists small">
          <CompetitorList title="Direct: same product, same customers" items={result.direct} />
          <CompetitorList title="Indirect: same problem, solved another way" items={result.indirect} />
          <p className="muted">Found with Claude and web search. Check them: AI can be wrong.</p>
        </div>
      )}
    </div>
  );
}

function CompetitorList({ title, items }: { title: string; items: Competitor[] }) {
  return (
    <div>
      <strong>{title}</strong>
      {items.length === 0 ? (
        <p className="muted">None found.</p>
      ) : (
        <ul>
          {items.map((c) => (
            <li key={c.name}>
              <a href={c.url} target="_blank" rel="noreferrer">{c.name} ↗</a> — {c.why}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---- team ------------------------------------------------------------------

export const emptyMember = (): TeamMember => ({ name: '', role: '', skills: [] });

export function TeamEditor({ members, onChange }: { members: TeamMember[]; onChange: (m: TeamMember[]) => void }) {
  const set = (i: number, m: TeamMember) => onChange(members.map((x, j) => (j === i ? m : x)));
  const toggle = (i: number, s: Skill) => {
    const m = members[i];
    set(i, { ...m, skills: m.skills.includes(s) ? m.skills.filter((x) => x !== s) : [...m.skills, s] });
  };
  const gaps = skillGaps(members);

  return (
    <div className="team-editor">
      {members.map((m, i) => (
        <div key={i} className="member">
          <div className="row">
            <label>
              Name
              <input value={m.name} placeholder={`Person ${i + 1}`} onChange={(e) => set(i, { ...m, name: e.target.value })} />
            </label>
            <label>
              Role
              <input value={m.role} placeholder="e.g. CEO, developer" onChange={(e) => set(i, { ...m, role: e.target.value })} />
            </label>
            <button
              type="button"
              className="remove"
              onClick={() => onChange(members.filter((_, j) => j !== i))}
              disabled={members.length <= 1}
              title="Remove this person"
            >
              ✕
            </button>
          </div>
          <div className="chips" role="group" aria-label={`Skills of ${m.name || `person ${i + 1}`}`}>
            {SKILLS.map((s) => (
              <label key={s} className={m.skills.includes(s) ? 'chip on' : 'chip'}>
                <input type="checkbox" checked={m.skills.includes(s)} onChange={() => toggle(i, s)} />
                {s}
              </label>
            ))}
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...members, emptyMember()])}>+ Add a person</button>
      {gaps.length > 0 && (
        <div className="warnings small">
          <p><strong>⚠ Skill gaps</strong></p>
          <ul>
            {gaps.map((g) => (
              <li key={g.skills.join()}>{g.text}</li>
            ))}
          </ul>
          <p className="muted">The cost and demand numbers are game assumptions, not data.</p>
        </div>
      )}
    </div>
  );
}

// ---- struggles -------------------------------------------------------------

export function StrugglesPicker({
  struggles,
  problems,
  onStruggles,
  onProblems,
}: {
  struggles: Struggle[];
  problems: string;
  onStruggles: (s: Struggle[]) => void;
  onProblems: (p: string) => void;
}) {
  const toggle = (s: Struggle) =>
    onStruggles(struggles.includes(s) ? struggles.filter((x) => x !== s) : [...struggles, s]);
  return (
    <>
      <p className="small">Your biggest struggles right now (pick any):</p>
      <div className="chips">
        {STRUGGLES.map((s) => (
          <label key={s} className={struggles.includes(s) ? 'chip on' : 'chip'}>
            <input type="checkbox" checked={struggles.includes(s)} onChange={() => toggle(s)} />
            {s}
          </label>
        ))}
      </div>
      <label>
        Your biggest problem, in your own words
        <textarea
          rows={2}
          value={problems}
          maxLength={500}
          onChange={(e) => onProblems(e.target.value)}
          placeholder="e.g. We don't know if people will pay, and my co-founder can only work evenings."
        />
      </label>
      <p className="small muted">We will check these against what actually sinks you.</p>
    </>
  );
}
