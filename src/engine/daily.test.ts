import { describe, expect, it } from 'vitest';
import bank from '../data/questions.json';
import { dayNumber, msUntilNextDay, pickDailySet, shuffleOptions, todayKey } from './daily';
import { QUESTIONS_PER_GAME } from './games';
import { GAME_IDS, type Question } from './types';

const BANK = bank as Question[];
const ids = (qs: Question[]) => qs.map((q) => q.id);

describe('todayKey', () => {
  it('uses the timezone, not UTC', () => {
    // 23:30 UTC on 6 Dec is already 01:30 on 7 Dec in Vilnius.
    const now = new Date(Date.UTC(2026, 11, 6, 23, 30));
    expect(todayKey('Europe/Vilnius', now)).toBe('2026-12-07');
    expect(todayKey('UTC', now)).toBe('2026-12-06');
  });

  it('counts down to the next midnight', () => {
    const now = new Date(Date.UTC(2026, 11, 7, 21, 0)); // 23:00 in Vilnius (UTC+2 in winter)
    expect(msUntilNextDay('Europe/Vilnius', now)).toBe(3_600_000);
  });

  it('numbers days from the epoch', () => {
    expect(dayNumber('2026-01-01')).toBe(0);
    expect(dayNumber('2026-01-02')).toBe(1);
  });
});

describe('pickDailySet', () => {
  it('gives seven questions for each game, all of that game', () => {
    const set = pickDailySet(BANK, '2026-12-07');
    for (const g of GAME_IDS) {
      expect(set[g]).toHaveLength(QUESTIONS_PER_GAME);
      expect(set[g].every((q) => q.game === g)).toBe(true);
      expect(new Set(ids(set[g])).size).toBe(QUESTIONS_PER_GAME);
    }
  });

  it('is the same for everyone on the same date', () => {
    const a = pickDailySet(BANK, '2026-12-07');
    const b = pickDailySet(BANK, '2026-12-07');
    expect(a).toEqual(b);
  });

  it('differs between dates', () => {
    const a = pickDailySet(BANK, '2026-12-07');
    const b = pickDailySet(BANK, '2026-12-08');
    for (const g of GAME_IDS) expect(ids(a[g]).sort()).not.toEqual(ids(b[g]).sort());
  });

  it('uses every question once before repeating', () => {
    const days = Math.floor(BANK.filter((q) => q.game === 'rise').length / QUESTIONS_PER_GAME);
    const seen = new Set<string>();
    for (let d = 0; d < days; d++) {
      const key = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
      ids(pickDailySet(BANK, key).rise).forEach((id) => seen.add(id));
    }
    expect(seen.size).toBe(days * QUESTIONS_PER_GAME);
  });
});

describe('shuffleOptions', () => {
  const q = BANK[0];

  it('is deterministic for a date', () => {
    const order = (d: string) => shuffleOptions(q, d).options.map((o) => o.id);
    expect(order('2026-12-07')).toEqual(order('2026-12-07'));
  });

  it('keeps the same four options', () => {
    const shuffled = shuffleOptions(q, '2026-12-07').options.map((o) => o.id).sort();
    expect(shuffled).toEqual(q.options.map((o) => o.id).sort());
  });

  it('does not always put the best answer first', () => {
    const firsts = new Set<string>();
    for (let d = 1; d <= 20; d++) firsts.add(shuffleOptions(q, `2026-12-${String(d).padStart(2, '0')}`).options[0].id);
    expect(firsts.size).toBeGreaterThan(1);
  });
});
