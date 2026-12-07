// Movement, collisions and the numbers that turn game state into world things.

import {
  CUSTOMERS_PER_FOLLOWER,
  ENEMY_SPAWN_DISTANCE,
  HEART_COUNT,
  MAX_FOLLOWERS,
  MONTHS_PER_HEART,
} from './constants';
import { blockedByTerrain, type Pt, type Solid } from './map';

export function blocked(p: Pt, r: number, solids: Solid[]): boolean {
  if (blockedByTerrain(p, r)) return true;
  return solids.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < s.r + r);
}

/** Move, sliding along walls: try the full step, then each axis on its own. */
export function moveActor(p: Pt, dx: number, dy: number, r: number, solids: Solid[]): Pt {
  const full = { x: p.x + dx, y: p.y + dy };
  if (!blocked(full, r, solids)) return full;
  const xOnly = { x: p.x + dx, y: p.y };
  if (dx !== 0 && !blocked(xOnly, r, solids)) return xOnly;
  const yOnly = { x: p.x, y: p.y + dy };
  if (dy !== 0 && !blocked(yOnly, r, solids)) return yOnly;
  return p;
}

/** Move straight toward a target, ignoring walls (enemies float). */
export function stepToward(p: Pt, target: Pt, speed: number, dt: number): Pt {
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy);
  const s = speed * dt;
  if (d <= s || d === 0) return { ...target };
  return { x: p.x + (dx / d) * s, y: p.y + (dy / d) * s };
}

/** Hearts left (fractions allowed). Before month 1 runway is unknown, so full health. */
export function heartsFromRunway(runwayMonths: number, month: number): number {
  if (month === 0) return HEART_COUNT;
  return Math.max(0, Math.min(HEART_COUNT, runwayMonths / MONTHS_PER_HEART));
}

export function followerCount(customers: number): number {
  return Math.max(0, Math.min(MAX_FOLLOWERS, Math.floor(customers / CUSTOMERS_PER_FOLLOWER)));
}

/** Where a new enemy appears: some distance from the player, on walkable ground. */
export function spawnPoint(player: Pt, solids: Solid[], angleSeed: number): Pt {
  for (let i = 0; i < 16; i++) {
    const a = angleSeed + i * 0.8;
    const p = {
      x: player.x + Math.cos(a) * ENEMY_SPAWN_DISTANCE,
      y: player.y + Math.sin(a) * ENEMY_SPAWN_DISTANCE,
    };
    if (!blocked(p, 24, solids)) return p;
  }
  return { x: player.x + ENEMY_SPAWN_DISTANCE * 0.5, y: player.y };
}
