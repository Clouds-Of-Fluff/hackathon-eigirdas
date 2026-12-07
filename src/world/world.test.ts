import { describe, expect, it } from 'vitest';
import rawQuests from '../data/quests.json';
import { loadQuests } from '../engine/quests';
import { HEART_COUNT, MAX_FOLLOWERS, WORLD_H, WORLD_W } from './constants';
import { blocked, followerCount, heartsFromRunway, moveActor, spawnPoint } from './entities';
import { blockedByTerrain, generateMap, placeNpcs, PLAYER_START, RIVER, zoneFor } from './map';

const quests = loadQuests(rawQuests);

describe('world map', () => {
  it('is the same for the same seed', () => {
    expect(generateMap(7, quests)).toEqual(generateMap(7, quests));
    expect(generateMap(7, quests)).not.toEqual(generateMap(8, quests));
  });

  it('gives every quest a reachable quest giver next to its zone', () => {
    const npcs = placeNpcs(quests);
    expect(npcs).toHaveLength(quests.length);
    for (const n of npcs) {
      expect(blockedByTerrain(n, 14)).toBe(false);
      const z = zoneFor(n.zoneId);
      expect(Math.hypot(n.x - z.x, n.y - z.y)).toBeLessThan(z.r + 80);
    }
  });

  it('keeps the start position and quest givers free of obstacles', () => {
    const map = generateMap(42, quests);
    expect(blocked(PLAYER_START, 14, map.solids)).toBe(false);
    for (const n of map.npcs) expect(blocked(n, 14, map.solids)).toBe(false);
  });

  it('places scenery inside the world', () => {
    for (const p of generateMap(3, quests).props) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(WORLD_W);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(WORLD_H);
    }
  });
});

describe('movement', () => {
  it('cannot walk into the river', () => {
    const p = { x: RIVER.x - 20, y: 200 };
    expect(moveActor(p, 40, 0, 14, []).x).toBe(p.x);
  });

  it('can cross on the bridge', () => {
    const p = { x: RIVER.x - 20, y: RIVER.bridgeY + RIVER.bridgeH / 2 };
    expect(moveActor(p, 40, 0, 14, []).x).toBe(p.x + 40);
  });

  it('slides along a wall instead of stopping', () => {
    const p = { x: RIVER.x - 20, y: 200 };
    expect(moveActor(p, 40, 10, 14, [])).toEqual({ x: p.x, y: 210 });
  });

  it('spawns enemies on walkable ground', () => {
    const map = generateMap(1, quests);
    for (let a = 0; a < 6; a++) expect(blocked(spawnPoint(PLAYER_START, map.solids, a), 24, map.solids)).toBe(false);
  });
});

describe('state to world', () => {
  it('maps runway to hearts', () => {
    expect(heartsFromRunway(100, 0)).toBe(HEART_COUNT);
    expect(heartsFromRunway(8, 3)).toBe(2);
    expect(heartsFromRunway(-5, 3)).toBe(0);
    expect(heartsFromRunway(999, 3)).toBe(HEART_COUNT);
  });

  it('maps customers to followers', () => {
    expect(followerCount(0)).toBe(0);
    expect(followerCount(55)).toBe(5);
    expect(followerCount(1e6)).toBe(MAX_FOLLOWERS);
  });
});
