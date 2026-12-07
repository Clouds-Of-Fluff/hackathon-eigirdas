import { describe, expect, it } from 'vitest';
import TEMPLATES_RAW from '../data/flightQuestions.json';
import { THEORIES, theoryFor, ventureCheck } from './theory';
import type { Attempt, Question } from './types';

const TEMPLATES = TEMPLATES_RAW as Question[];

describe('theory library', () => {
  it('has unique ids, text and a source for every principle', () => {
    expect(new Set(THEORIES.map((t) => t.id)).size).toBe(THEORIES.length);
    for (const t of THEORIES) {
      expect(t.name && t.idea && t.ifMissed).toBeTruthy();
      expect(t.source.url).toMatch(/^https:\/\//);
    }
  });

  it('explains every built-in flight question', () => {
    for (const q of TEMPLATES) expect(theoryFor(q.theory), q.id).toBeDefined();
  });
});

describe('ventureCheck', () => {
  it('scores each category and lists the missed questions with their theory', () => {
    const qs = TEMPLATES.slice(0, 7);
    const attempts: Attempt[] = qs.map((q, i) => ({
      questionId: q.id,
      optionId: q.options[0].id,
      points: i === 0 ? 20 : 100,
      timedOut: false,
    }));
    const check = ventureCheck(qs, attempts);
    const crisis = check.find((c) => c.category === 'Crisis')!;
    expect(crisis.missed.map((m) => m.question.id)).toEqual([qs[0].id]);
    expect(crisis.missed[0].theory?.id).toBe(qs[0].theory);
    expect(check.reduce((s, c) => s + c.points, 0)).toBe(620);
  });
});
