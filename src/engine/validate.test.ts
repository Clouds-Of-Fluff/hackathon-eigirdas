import { describe, expect, it } from 'vitest';
import bank from '../data/questions.json';
import { loadBank, validateBank } from './validate';
import type { Question } from './types';

const BANK = bank as Question[];
const clone = (): Question[] => JSON.parse(JSON.stringify(BANK));

describe('the real question bank', () => {
  it('is valid', () => {
    expect(validateBank(BANK)).toEqual([]);
  });

  it('has at least three full days for every game', () => {
    for (const g of ['rise', 'dig', 'origins', 'next']) {
      expect(BANK.filter((q) => q.game === g).length).toBeGreaterThanOrEqual(21);
    }
  });
});

describe('validateBank', () => {
  it('rejects duplicate ids', () => {
    const b = clone();
    b[1].id = b[0].id;
    expect(validateBank(b).join()).toMatch(/duplicate id/);
  });

  it('rejects a question without exactly four options', () => {
    const b = clone();
    b[0].options.pop();
    expect(validateBank(b).join()).toMatch(/exactly four options/);
  });

  it('needs exactly one 100 in Rise and Dig', () => {
    const b = clone();
    const q = b.find((x) => x.game === 'dig')!;
    q.options.forEach((o) => (o.score = 50));
    expect(validateBank(b).join()).toMatch(/exactly one option must score 100/);
  });

  it('rejects scores outside 0-100', () => {
    const b = clone();
    b[0].options[1].score = 120;
    expect(validateBank(b).join()).toMatch(/score from 0 to 100/);
  });

  it('needs four different years in Origins and Next', () => {
    const b = clone();
    const q = b.find((x) => x.game === 'next')!;
    q.options[1].year = q.options[0].year;
    expect(validateBank(b).join()).toMatch(/years must all differ/);
  });

  it('needs enough questions per game', () => {
    const b = clone().filter((q) => q.game !== 'origins');
    expect(validateBank(b).join()).toMatch(/"origins" needs at least 7/);
  });

  it('rejects an unknown game', () => {
    const b = clone();
    (b[0] as { game: string }).game = 'chess';
    expect(validateBank(b).join()).toMatch(/unknown game/);
  });

  it('throws on load when invalid', () => {
    expect(() => loadBank({})).toThrow(/invalid/);
    expect(loadBank(BANK)).toBe(BANK);
  });
});
