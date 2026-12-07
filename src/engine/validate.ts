// Validate questions: the daily bank once on load, and each flight's questions when they arrive.

import { GAMES, QUESTIONS_PER_GAME } from './games';
import { THEORY_IDS } from './theory';
import { CATEGORIES, GAME_IDS, isDailyGame, type GameId, type Question } from './types';

const ALL_GAMES: readonly GameId[] = [...GAME_IDS, 'flight'];

/** Problems with one question, added to `errors`. */
export function validateQuestion(q: Question, where: string, errors: string[]): void {
  if (!q || typeof q.id !== 'string' || !q.id) {
    errors.push(`${where}: missing id.`);
    return;
  }
  if (!ALL_GAMES.includes(q.game)) {
    errors.push(`${where}: unknown game "${q.game}".`);
    return;
  }
  if (typeof q.prompt !== 'string' || !q.prompt.trim()) errors.push(`${where}: missing prompt.`);
  if (q.source && (typeof q.source.name !== 'string' || typeof q.source.url !== 'string'))
    errors.push(`${where}: source needs a name and url.`);
  if (q.game === 'flight' && !CATEGORIES.includes(q.category!)) errors.push(`${where}: unknown category.`);
  if (q.game === 'flight' && !THEORY_IDS.includes(q.theory ?? '')) errors.push(`${where}: unknown theory "${q.theory}".`);
  if (!Array.isArray(q.options) || q.options.length !== 4) {
    errors.push(`${where}: needs exactly four options.`);
    return;
  }
  const optIds = new Set(q.options.map((o) => o?.id));
  if (optIds.size !== 4) errors.push(`${where}: option ids must be unique.`);
  for (const o of q.options) {
    if (typeof o?.text !== 'string' || !o.text.trim()) errors.push(`${where}: option ${o?.id} needs text.`);
    if (typeof o?.why !== 'string' || !o.why.trim()) errors.push(`${where}: option ${o?.id} needs a why.`);
  }

  if (GAMES[q.game].rule === 'score') {
    const scores = q.options.map((o) => o.score);
    if (scores.some((s) => typeof s !== 'number' || !Number.isInteger(s) || s < 0 || s > 100))
      errors.push(`${where}: every option needs a whole score from 0 to 100.`);
    if (scores.filter((s) => s === 100).length !== 1) errors.push(`${where}: exactly one option must score 100.`);
  } else {
    const years = q.options.map((o) => o.year);
    if (years.some((y) => typeof y !== 'number' || !Number.isInteger(y)))
      errors.push(`${where}: every option needs a whole year.`);
    if (new Set(years).size !== 4) errors.push(`${where}: the four years must all differ.`);
    if (!q.source) errors.push(`${where}: year questions need a source.`);
  }
}

/** Returns a list of problems with the daily bank; empty means it is valid. */
export function validateBank(raw: unknown): string[] {
  const errors: string[] = [];
  if (!Array.isArray(raw)) return ['The bank must be an array of questions.'];

  const ids = new Set<string>();
  const counts: Record<string, number> = {};

  raw.forEach((q: Question, i) => {
    const where = `Question ${i} (${q?.id ?? 'no id'})`;
    if (q?.game && !isDailyGame(q.game)) {
      errors.push(`${where}: unknown game "${q.game}".`);
      return;
    }
    if (q?.id && ids.has(q.id)) errors.push(`${where}: duplicate id.`);
    if (q?.id) ids.add(q.id);
    if (q?.game) counts[q.game] = (counts[q.game] ?? 0) + 1;
    validateQuestion(q, where, errors);
  });

  for (const g of GAME_IDS) {
    if ((counts[g] ?? 0) < QUESTIONS_PER_GAME)
      errors.push(`Game "${g}" needs at least ${QUESTIONS_PER_GAME} questions, has ${counts[g] ?? 0}.`);
  }
  return errors;
}

/** Problems with a set of flight questions (exactly seven, unique ids). */
export function validateFlight(questions: unknown): string[] {
  if (!Array.isArray(questions)) return ['Flight questions must be an array.'];
  const errors: string[] = [];
  if (questions.length !== QUESTIONS_PER_GAME) errors.push(`A flight needs exactly ${QUESTIONS_PER_GAME} questions.`);
  const ids = new Set<string>();
  questions.forEach((q: Question, i) => {
    const where = `Flight question ${i + 1}`;
    if (q?.game !== 'flight') errors.push(`${where}: must be a flight question.`);
    if (q?.id && ids.has(q.id)) errors.push(`${where}: duplicate id.`);
    if (q?.id) ids.add(q.id);
    validateQuestion(q, where, errors);
  });
  return errors;
}

export function loadBank(raw: unknown): Question[] {
  const errors = validateBank(raw);
  if (errors.length) throw new Error(`questions.json is invalid:\n- ${errors.join('\n- ')}`);
  return raw as Question[];
}
