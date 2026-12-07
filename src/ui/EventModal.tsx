// An event card with its response choices.

import { renderText } from '../engine/events';
import type { EventCard } from '../engine/types';
import { CATEGORY_ICON, describeEffect } from './format';

interface Props {
  card: EventCard;
  startup: string;
  competitor: string;
  onChoose: (choiceId: string) => void;
}

export function EventModal({ card, startup, competitor, onChoose }: Props) {
  const ctx = { startup, competitor };
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="event-title">
      <div className="modal">
        <p className="muted small">
          <span aria-hidden>{CATEGORY_ICON[card.category]}</span> {card.category}
        </p>
        <h2 id="event-title">{card.title}</h2>
        <p>{renderText(card.description, ctx)}</p>
        <p className="small">
          <strong>Impact:</strong> {describeEffect(card.effects)}
        </p>
        <h3>How do you respond?</h3>
        <div className="choices">
          {card.choices.map((c) => (
            <button key={c.id} className="choice" onClick={() => onChoose(c.id)}>
              <strong>{c.label}</strong>
              <span className="muted small">{describeEffect(c.effects)}</span>
            </button>
          ))}
        </div>
        {/* STUB: team mode will collect silent votes from co-founders before revealing them. */}
        <button className="stub" disabled title="Coming later: everyone votes silently, then votes are revealed">
          Team decision (coming soon)
        </button>
      </div>
    </div>
  );
}
