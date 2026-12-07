// Explains the fog zone the founder is standing in.

import { QUESTS } from '../content';
import { fogSummary } from '../engine/fogText';
import type { AssumptionId, GameState } from '../engine/types';
import { zoneFor } from '../world/map';

export function ZoneCard({ zoneId, game, onClose }: { zoneId: AssumptionId; game: GameState; onClose: () => void }) {
  const a = game.assumptions[zoneId];
  const f = fogSummary(a, QUESTS);
  return (
    <div className="zone-card" role="status">
      <button className="close" onClick={onClose} aria-label="Hide">✕</button>
      <p className="tag">
        {'●'.repeat(a.evidenceLevel)}
        {'○'.repeat(3 - a.evidenceLevel)} {f.thickness} over {zoneFor(zoneId).name}
      </p>
      <p>
        <strong>{f.question}</strong>
      </p>
      {a.evidenceLevel < 3 ? (
        <p className="small">
          You {a.observedValue !== undefined ? 'measured' : 'guessed'} <strong>{f.guess}</strong>, but the real number
          could be anywhere from <strong>{f.range}</strong>. {f.spread} The forecast has to plan for that whole range,
          which is why it looks so uncertain.
        </p>
      ) : (
        <p className="small">The fog is gone: you have real data ({f.guess}).</p>
      )}
      {f.quests.length > 0 ? (
        <p className="small">
          <strong>Clear it:</strong> talk to the person with a <strong>!</strong> nearby and do “{f.quests[0].title}” in real
          life.
        </p>
      ) : (
        a.evidenceLevel < 3 && <p className="small muted">No quest left here. Real data from Stripe or analytics will clear the rest (coming soon).</p>
      )}
    </div>
  );
}
