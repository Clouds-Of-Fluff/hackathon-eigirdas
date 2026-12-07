import { describe, expect, it } from 'vitest';
import templates from '../data/flightQuestions.json';
import {
  builtinFlight,
  fillStartup,
  flightAsDay,
  flightPath,
  fromAi,
  newFlightRun,
  PLANETS,
  TOP_LEVEL,
  withFlightDay,
  type AiFlight,
} from './flight';
import { answerQuestion, gameTotal } from './progress';
import type { Question } from './types';
import { validateFlight, validateQuestion } from './validate';

const TEMPLATES = templates as Question[];

function aiReply(): AiFlight {
  const cats = ['Crisis', 'Crisis', 'Competition', 'Competition', 'Critical thinking', 'Critical thinking', 'Critical thinking'];
  return {
    startupName: 'Bake Box',
    questions: cats.map((category, i) => ({
      category,
      theory: 'mom-test',
      prompt: `Situation ${i + 1}. What do you do first?`,
      options: [
        { text: 'Best move', score: 100, why: 'Because.' },
        { text: 'Decent move', score: 70, why: 'Partly.' },
        { text: 'Weak move', score: 30, why: 'Not really.' },
        { text: 'Bad move', score: 5, why: 'No.' },
      ],
    })),
  };
}

describe('built-in flight questions', () => {
  it('are all valid', () => {
    const errors: string[] = [];
    TEMPLATES.forEach((q, i) => validateQuestion(q, `Template ${i}`, errors));
    expect(errors).toEqual([]);
    expect(new Set(TEMPLATES.map((q) => q.id)).size).toBe(TEMPLATES.length);
  });

  it('pick 2 crisis, 2 competition and 3 critical thinking questions', () => {
    const qs = builtinFlight(TEMPLATES, 'Bake Box', 'seed-1');
    expect(validateFlight(qs)).toEqual([]);
    const count = (c: string) => qs.filter((q) => q.category === c).length;
    expect([count('Crisis'), count('Competition'), count('Critical thinking')]).toEqual([2, 2, 3]);
  });

  it('are the same for the same seed and use the name', () => {
    const a = builtinFlight(TEMPLATES, 'Bake Box', 'seed-1');
    expect(builtinFlight(TEMPLATES, 'Bake Box', 'seed-1')).toEqual(a);
    expect(JSON.stringify(a)).not.toContain('{startup}');
  });
});

describe('fillStartup', () => {
  it('uses the name, or "your startup" with a capital at the start of a sentence', () => {
    expect(fillStartup('{startup} is down. Fix {startup}.', 'Acme')).toBe('Acme is down. Fix Acme.');
    expect(fillStartup('{startup} is down. Fix {startup}.', '')).toBe('Your startup is down. Fix your startup.');
    expect(fillStartup("Ok. {startup}'s plan", '')).toBe("Ok. Your startup's plan");
  });
});

describe('fromAi', () => {
  it('turns a good reply into seven valid flight questions', () => {
    const qs = fromAi(aiReply(), 'f1');
    expect(qs).toHaveLength(7);
    expect(validateFlight(qs)).toEqual([]);
    expect(qs[0].options.map((o) => o.id).sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('rejects two answers at 100', () => {
    const r = aiReply();
    r.questions[2].options[1].score = 100;
    expect(() => fromAi(r, 'f1')).toThrow(/exactly one option must score 100/);
  });

  it('rejects the wrong number of questions or answers', () => {
    const short = aiReply();
    short.questions.pop();
    expect(() => fromAi(short, 'f1')).toThrow(/exactly 7/);
    const three = aiReply();
    three.questions[0].options.pop();
    expect(() => fromAi(three, 'f1')).toThrow(/four options/);
  });

  it('keeps the theory and rejects an unknown one', () => {
    expect(fromAi(aiReply(), 'f1')[0].theory).toBe('mom-test');
    const r = aiReply();
    r.questions[4].theory = 'astrology';
    expect(() => fromAi(r, 'f1')).toThrow(/unknown theory/);
  });

  it('rejects an unknown category and a missing reply', () => {
    const r = aiReply();
    r.questions[0].category = 'Marketing';
    expect(() => fromAi(r, 'f1')).toThrow(/category/);
    expect(() => fromAi(undefined as never, 'f1')).toThrow();
  });
});

describe('flight progress', () => {
  it('records answers through the shared progress functions', () => {
    let run = newFlightRun('f1', 'Bake Box', 'A bakery subscription box for busy families in Vilnius.', 'ai', fromAi(aiReply(), 'f1'));
    const q = run.questions[0];
    const best = q.options.find((o) => o.score === 100)!;
    run = withFlightDay(run, answerQuestion(flightAsDay(run), 'flight', q, best.id));
    expect(gameTotal(run.progress)).toBe(100);
  });
});

describe('flightPath', () => {
  const levels = (pts: number[]) => flightPath(pts).steps.map((s) => s.level);
  const moves = (pts: number[]) => flightPath(pts).steps.map((s) => s.move);

  it('flies up one planet per good call, all the way to the last planet', () => {
    const path = flightPath([100, 100, 80, 60, 100, 100, 100]);
    expect(path.level).toBe(TOP_LEVEL);
    expect(path.found.map((p) => p.id)).toEqual(PLANETS.slice(1).map((p) => p.id));
    expect(path.steps.every((s) => s.move === 'up' && s.discovered)).toBe(true);
  });

  it('drops one planet on a miss', () => {
    expect(levels([100, 100, 30])).toEqual([1, 2, 1]);
    expect(moves([100, 100, 30])).toEqual(['up', 'up', 'down']);
  });

  it('crashes back to Earth on a second miss in a row', () => {
    expect(levels([100, 100, 100, 0, 59])).toEqual([1, 2, 3, 2, 0]);
    expect(moves([100, 100, 100, 0, 59]).at(-1)).toBe('crash');
  });

  it('a good call in between resets the misses', () => {
    expect(levels([100, 100, 0, 100, 0])).toEqual([1, 2, 1, 2, 1]);
  });

  it('cannot fall below Earth', () => {
    expect(moves([0])).toEqual(['stay']);
    expect(levels([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it('only counts a planet as discovered the first time', () => {
    const path = flightPath([100, 100, 0, 100, 100]);
    expect(path.steps.map((s) => s.discovered)).toEqual([true, true, false, false, true]);
    expect(path.best).toBe(3);
  });
});
