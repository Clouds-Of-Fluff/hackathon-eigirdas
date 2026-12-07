// The startup theory behind the flight questions. Every flight question names one of these,
// so the reveal can say why the best answer is right and where to look if you missed it.

import THEORY_DATA from '../data/theory.json';
import { DODGE_POINTS } from './games';
import { CATEGORIES, type Attempt, type Category, type Question, type Source } from './types';

export interface Theory {
  id: string;
  name: string;
  /** The principle, in one or two sentences. */
  idea: string;
  /** What to test, fix or consider pivoting if you got this wrong. */
  ifMissed: string;
  source: Source;
  /** From the sources this project already used (question bank, old events and quests). */
  inRepo: boolean;
}

export const THEORIES: Theory[] = THEORY_DATA;
export const THEORY_IDS = THEORIES.map((t) => t.id);

export function theoryFor(id: string | undefined): Theory | undefined {
  return THEORIES.find((t) => t.id === id);
}

/** What each part of the flight tells you about your venture. */
export const CATEGORY_CHECK: Record<Category, { tests: string; weak: string; strong: string }> = {
  Crisis: {
    tests: 'Can the startup survive when things go wrong?',
    weak: 'Your plan is fragile. Build a cash buffer, a crisis plan and backups for key people before you grow.',
    strong: 'You handle shocks well. Keep a worst-case plan up to date.',
  },
  Competition: {
    tests: 'Can you win when rivals move?',
    weak: 'Rivals could squeeze you. This is the most likely place to pivot: a sharper niche, a different customer group or a value besides price.',
    strong: 'Your position looks defensible. Keep checking why customers choose you.',
  },
  'Critical thinking': {
    tests: 'Do you read the evidence right?',
    weak: 'Check your numbers before big decisions. Run the cheapest test that could prove you wrong.',
    strong: 'You read evidence well. Use that to run small experiments before each big bet.',
  },
};

export interface CategoryResult {
  category: Category;
  points: number;
  max: number;
  /** Questions in this category answered below DODGE_POINTS, with their theory. */
  missed: { question: Question; theory?: Theory }[];
}

/** Score the flight by category, for the "venture check" after a flight. */
export function ventureCheck(questions: Question[], attempts: Attempt[]): CategoryResult[] {
  return CATEGORIES.map((category) => {
    const qs = questions.filter((q) => q.category === category);
    let points = 0;
    const missed: CategoryResult['missed'] = [];
    for (const q of qs) {
      const a = attempts.find((x) => x.questionId === q.id);
      points += a?.points ?? 0;
      if ((a?.points ?? 0) < DODGE_POINTS) missed.push({ question: q, theory: theoryFor(q.theory) });
    }
    return { category, points, max: qs.length * 100, missed };
  });
}
