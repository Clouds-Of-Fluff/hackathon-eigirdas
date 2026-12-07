import { GAMES } from '../engine/games';
import { TIERS } from '../engine/score';
import { GAME_IDS, type Tier } from '../engine/types';

const TIER_ORDER: Tier[] = ['perfect', 'excellent', 'great', 'ok', 'weak'];

export function HowToPlay({ onBack }: { onBack: () => void }) {
  return (
    <div className="column prose">
      <button className="link back" onClick={onBack}>
        ← Back
      </button>
      <h1>How to play</h1>
      <p>
        Every day there are <strong>four games of seven questions</strong>. Everyone gets the same questions. New
        ones arrive at midnight, Vilnius time.
      </p>
      <p>
        Each question has four answers. Tap one, or press <kbd>1</kbd>–<kbd>4</kbd>. Your first tap is final. Then
        you see how good every answer was and why. Press <kbd>Enter</kbd> or <strong>Next</strong> to go on.
      </p>

      <h2>The four games</h2>
      <ul className="plain">
        {GAME_IDS.map((id) => (
          <li key={id}>
            <strong>
              {GAMES[id].icon} {GAMES[id].name}
            </strong>{' '}
            · {GAMES[id].seconds} seconds per question. {GAMES[id].goal}.
          </li>
        ))}
      </ul>

      <h2>Points</h2>
      <p>
        Up to <strong>100 points</strong> per answer, 700 per game and 2,800 per day. In Rise and Dig, the best answer
        gets 100 and the others get partial credit. In Origins and Next, the right answer gets 100, the next closest
        60, then 30, then 0. Running out of time scores 0.
      </p>
      <table className="tiers">
        <tbody>
          {TIER_ORDER.map((t) => (
            <tr key={t}>
              <td>{TIERS[t].square}</td>
              <td>
                <span className={`badge tier-${t}`}>{TIERS[t].label}</span>
              </td>
              <td className="mono">{TIERS[t].range}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Rules</h2>
      <p>
        You can play each game once a day. If you leave in the middle of a question, it counts as out of time when
        you come back. Your progress is saved in this browser only.
      </p>
    </div>
  );
}
