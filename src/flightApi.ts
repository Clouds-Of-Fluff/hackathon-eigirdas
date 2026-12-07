// Ask the server for questions about the player's startup; fall back to built-in ones if that fails.

import builtinTemplates from './data/flightQuestions.json';
import { builtinFlight, fromAi, newFlightRun, type AiFlight } from './engine/flight';
import type { FlightRun, Question } from './engine/types';

const TEMPLATES = builtinTemplates as Question[];
const TIMEOUT_MS = 90_000;

export interface FlightResult {
  run: FlightRun;
  /** Why the built-in questions were used, if they were. */
  fallbackReason?: string;
}

export async function createFlight(summary: string, name: string): Promise<FlightResult> {
  const id = `flight-${Date.now().toString(36)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('/api/flight', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ summary, name }),
      signal: controller.signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error ?? `Server error ${res.status}`);
    const questions = fromAi(body as AiFlight, id);
    const startupName = name.trim() || String((body as AiFlight).startupName ?? '').trim();
    return { run: newFlightRun(id, startupName, summary, 'ai', questions) };
  } catch (err) {
    const reason = controller.signal.aborted ? 'The AI took too long.' : err instanceof Error ? err.message : String(err);
    return { run: newFlightRun(id, name, summary, 'builtin', builtinFlight(TEMPLATES, name, id)), fallbackReason: reason };
  } finally {
    clearTimeout(timer);
  }
}
