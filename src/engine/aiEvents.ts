// STUB: AI-generated event cards from the founder's idea text.
// Interface only. No API calls yet.

import type { EventCard } from './types';

export interface EventGenerator {
  /** Generate event cards tailored to the startup idea. */
  generate(input: { idea: string; competitors: string[]; count: number }): Promise<EventCard[]>;
}

/** Placeholder that returns no cards. Swap for a real implementation later. */
export const stubEventGenerator: EventGenerator = {
  async generate() {
    return [];
  },
};
