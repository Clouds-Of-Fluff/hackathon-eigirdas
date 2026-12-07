// World layout: fog zones, river, landmarks, scenery and quest givers.
// Pure and seeded, so the same game seed always builds the same world.

import { mulberry32 } from '../engine/rng';
import type { AssumptionId, Quest } from '../engine/types';
import { WORLD_H, WORLD_W } from './constants';

export interface Pt {
  x: number;
  y: number;
}

/** Each assumption is a fogged region of the world. */
export interface Zone extends Pt {
  id: AssumptionId;
  name: string;
  r: number;
}

export const ZONES: Zone[] = [
  { id: 'monthlyVisitors', name: 'Visitor Valley', x: 300, y: 280, r: 200 },
  { id: 'costPerNewCustomer', name: 'Ad Meadow', x: 860, y: 190, r: 160 },
  { id: 'conversionRate', name: 'Conversion Crossing', x: 300, y: 920, r: 200 },
  { id: 'pricePerMonth', name: 'Price Market', x: 900, y: 1000, r: 170 },
  { id: 'monthlyFixedCosts', name: 'Cost Cliffs', x: 1650, y: 280, r: 180 },
  { id: 'monthlyChurn', name: 'Churn Falls', x: 1650, y: 920, r: 180 },
];

/** A river runs top to bottom. The only way across is the bridge. */
export const RIVER = { x: 1400, w: 90, bridgeY: 560, bridgeH: 110 };

export const HQ: Pt = { x: 700, y: 600 };
export const ORACLE: Pt = { x: 1110, y: 560 };
export const PLAYER_START: Pt = { x: 700, y: 690 };

export type PropKind = 'tree' | 'rock' | 'bush' | 'stone' | 'grass';

export interface Prop extends Pt {
  kind: PropKind;
  size: number;
  seed: number;
  face: boolean;
}

/** Round obstacles the player cannot walk through. */
export interface Solid extends Pt {
  r: number;
}

export interface Npc extends Pt {
  questId: string;
  zoneId: AssumptionId;
  seed: number;
}

export interface WorldMap {
  props: Prop[];
  solids: Solid[];
  npcs: Npc[];
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** True if a circle of radius r at p would hit the edge of the world or the river. */
export function blockedByTerrain(p: Pt, r: number): boolean {
  if (p.x < r || p.y < r || p.x > WORLD_W - r || p.y > WORLD_H - r) return true;
  const inRiverX = p.x > RIVER.x - r && p.x < RIVER.x + RIVER.w + r;
  const onBridge = p.y > RIVER.bridgeY + r && p.y < RIVER.bridgeY + RIVER.bridgeH - r;
  return inRiverX && !onBridge;
}

export function zoneFor(id: AssumptionId): Zone {
  return ZONES.find((z) => z.id === id)!;
}

/**
 * Put each quest giver at the edge of the fog zone of its first target,
 * facing HQ. Several quests in one zone fan out around the edge.
 * No positions in quests.json, so adding a quest needs no code change.
 */
export function placeNpcs(quests: Quest[]): Npc[] {
  const perZone = new Map<AssumptionId, number>();
  const placed: Npc[] = [];
  quests.forEach((q, i) => {
    const zone = zoneFor(q.targets[0].assumptionId);
    const k = perZone.get(zone.id) ?? 0;
    perZone.set(zone.id, k + 1);
    const base = Math.atan2(HQ.y - zone.y, HQ.x - zone.x);
    const offsets = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35];
    let angle = base + offsets[k % offsets.length];
    let p: Pt = { x: 0, y: 0 };
    for (let tries = 0; tries < 24; tries++) {
      p = { x: zone.x + Math.cos(angle) * (zone.r + 24), y: zone.y + Math.sin(angle) * (zone.r + 24) };
      const clash = placed.some((n) => dist(n, p) < 60);
      if (!blockedByTerrain(p, 40) && !clash) break;
      angle += 0.3;
    }
    placed.push({ ...p, questId: q.id, zoneId: zone.id, seed: i * 17 + 3 });
  });
  return placed;
}

/** Build the scenery for a game. Trees and rocks block movement; grass does not. */
export function generateMap(seed: number, quests: Quest[]): WorldMap {
  const rng = mulberry32((seed ^ 0x5eed) >>> 0);
  const npcs = placeNpcs(quests);
  const props: Prop[] = [];
  const solids: Solid[] = [
    { ...HQ, r: 58 },
    { x: ORACLE.x, y: ORACLE.y, r: 26 },
  ];

  const keepOut: (Pt & { r: number })[] = [
    { ...HQ, r: 150 },
    { ...ORACLE, r: 130 },
    { ...PLAYER_START, r: 70 },
    ...npcs.map((n) => ({ ...n, r: 70 })),
  ];

  const place = (kind: PropKind, count: number, minGap: number, solidR: number, faceChance: number) => {
    for (let made = 0, tries = 0; made < count && tries < count * 40; tries++) {
      const p = { x: 40 + rng() * (WORLD_W - 80), y: 60 + rng() * (WORLD_H - 100) };
      if (blockedByTerrain(p, 50)) continue;
      if (keepOut.some((k) => dist(k, p) < k.r)) continue;
      if (props.some((o) => o.kind === kind && dist(o, p) < minGap)) continue;
      if (solidR > 0 && solids.some((s) => dist(s, p) < s.r + solidR + 20)) continue;
      const size = 0.8 + rng() * 0.45;
      props.push({ ...p, kind, size, seed: Math.floor(rng() * 1e6), face: rng() < faceChance });
      if (solidR > 0) solids.push({ ...p, r: solidR * size });
      made++;
    }
  };

  place('tree', 26, 150, 18, 0.5);
  place('rock', 16, 60, 18, 0.4);
  place('bush', 18, 70, 0, 0.5);
  place('stone', 30, 40, 0, 0);
  place('grass', 90, 30, 0, 0);

  return { props, solids, npcs };
}
