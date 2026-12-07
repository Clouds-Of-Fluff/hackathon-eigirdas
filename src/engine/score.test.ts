import { describe, expect, it } from 'vitest';
import { bestFirst, pointsFor, tierFor, yearRankPoints } from './score';
import type { Option, Question } from './types';

const yearOpts: Option[] = [
  { id: 'b', text: 'B', year: 2004, why: '' },
  { id: 'a', text: 'A', year: 1994, why: '' },
  { id: 'd', text: 'D', year: 2012, why: '' },
  { id: 'c', text: 'C', year: 1998, why: '' },
];

const rise: Question = {
  id: 'r',
  game: 'rise',
  prompt: '?',
  options: [
    { id: 'x', text: 'X', score: 100, why: '' },
    { id: 'y', text: 'Y', score: 60, why: '' },
    { id: 'z', text: 'Z', score: 15, why: '' },
    { id: 'w', text: 'W', score: 0, why: '' },
  ],
};

describe('yearRankPoints', () => {
  it('gives 100/60/30/0 from oldest', () => {
    expect(yearRankPoints(yearOpts, 'oldest')).toEqual({ a: 100, c: 60, b: 30, d: 0 });
  });

  it('gives 100/60/30/0 from newest', () => {
    expect(yearRankPoints(yearOpts, 'newest')).toEqual({ d: 100, b: 60, c: 30, a: 0 });
  });
});

describe('pointsFor', () => {
  it('uses the option score for Rise and Dig', () => {
    expect(pointsFor(rise, 'x')).toBe(100);
    expect(pointsFor(rise, 'y')).toBe(60);
  });

  it('gives 0 for a timeout or an unknown option', () => {
    expect(pointsFor(rise, null)).toBe(0);
    expect(pointsFor(rise, 'nope')).toBe(0);
  });

  it('ranks by year for Origins and Next', () => {
    const origins: Question = { id: 'o', game: 'origins', prompt: '?', options: yearOpts };
    const next: Question = { ...origins, game: 'next' };
    expect(pointsFor(origins, 'a')).toBe(100);
    expect(pointsFor(next, 'a')).toBe(0);
    expect(pointsFor(next, 'd')).toBe(100);
  });
});

describe('tierFor', () => {
  it.each([
    [100, 'perfect'],
    [99, 'excellent'],
    [80, 'excellent'],
    [79, 'great'],
    [60, 'great'],
    [59, 'ok'],
    [30, 'ok'],
    [29, 'weak'],
    [0, 'weak'],
  ])('%i points is %s', (points, tier) => {
    expect(tierFor(points)).toBe(tier);
  });
});

describe('bestFirst', () => {
  it('sorts options by points', () => {
    expect(bestFirst(rise).map((o) => o.id)).toEqual(['x', 'y', 'z', 'w']);
  });
});
