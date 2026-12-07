import { useState } from 'react';
import { GAMES, MAX_GAME_POINTS } from '../engine/games';
import { gameProgress, gameTotal, nextUnplayed, shareText, tierSquares } from '../engine/progress';
import { bestFirst, optionPoints, tierFor, TIERS } from '../engine/score';
import type { DayProgress, GameId, Question } from '../engine/types';

interface Props {
  game: GameId;
  questions: Question[];
  day: DayProgress;
  onHome: () => void;
  onOpen: (game: GameId) => void;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers or no permission: fall back to a hidden textarea.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function ResultsScreen({ game, questions, day, onHome, onOpen }: Props) {
  const g = GAMES[game];
  const gp = gameProgress(day, game);
  const total = gameTotal(gp);
  const share = shareText(game, day.dateKey, gp.attempts);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const upNext = nextUnplayed(day, game);
  const isYear = g.rule !== 'score';

  return (
    <div className="column">
      <button className="link back" onClick={onHome}>
        ← Today
      </button>
      <header className="results-head">
        <p className="muted">
          {g.icon} {g.name} · {day.dateKey}
        </p>
        <p className="big-score">
          {total}
          <span className="muted">/{MAX_GAME_POINTS}</span>
        </p>
        <p className="squares" aria-label="Tier per question">
          {tierSquares(gp.attempts)}
        </p>
      </header>

      <div className="actions">
        <button
          className="primary"
          onClick={async () => setCopied((await copy(share)) ? 'ok' : 'fail')}
        >
          {copied === 'ok' ? 'Copied!' : 'Share'}
        </button>
        {upNext && (
          <button className="primary" onClick={() => onOpen(upNext)}>
            Play {GAMES[upNext].icon} {GAMES[upNext].name}
          </button>
        )}
        <button className="secondary" onClick={onHome}>
          Back to today
        </button>
      </div>
      {copied === 'fail' && <pre className="share-text">{share}</pre>}

      <ol className="review">
        {questions.map((q, i) => {
          const a = gp.attempts.find((x) => x.questionId === q.id);
          const pts = optionPoints(q);
          const t = tierFor(a?.points ?? 0);
          const picked = q.options.find((o) => o.id === a?.optionId);
          return (
            <li key={q.id} className="review-item">
              <p className="muted small">
                Question {i + 1} · <span className={`badge tier-${t}`}>{TIERS[t].label}</span> +{a?.points ?? 0}
              </p>
              <h3>{q.prompt}</h3>
              <p className="small">
                Your pick: <strong>{picked ? picked.text : a?.timedOut ? "Time's up" : '—'}</strong>
              </p>
              <ul className="review-options">
                {bestFirst(q).map((o) => (
                  <li key={o.id} className={`tier-${tierFor(pts[o.id])}${o.id === a?.optionId ? ' chosen' : ''}`}>
                    <span className="mono review-points">{isYear ? o.year : pts[o.id]}</span>
                    <span>
                      <strong>{o.text}</strong>
                      <span className="small"> — {o.why}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {q.source && (
                <p className="small">
                  Source:{' '}
                  <a href={q.source.url} target="_blank" rel="noreferrer">
                    {q.source.name}
                  </a>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
