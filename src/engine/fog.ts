// Fog of war: the less evidence behind an assumption, the wider its range.

import type { Assumption, Assumptions, EvidenceLevel, Params } from './types';
import { ASSUMPTION_IDS } from './types';
import { triangular, type Rng } from './rng';
import { MODEL_CONFIG } from './model';

/** All tuning numbers for fog in one place. */
export const FOG_CONFIG = {
  /** [low, high] as a fraction of the anchor value, for "higher is better" values. */
  ranges: {
    0: [0.1, 1.5],
    1: [0.4, 1.3],
    2: [0.7, 1.15],
    3: [0.9, 1.1],
  } as Record<EvidenceLevel, [number, number]>,
  /** Where the triangular distribution peaks, as a fraction of the anchor. */
  modeFactor: 0.95,
};

export interface FogRange {
  min: number;
  mode: number;
  max: number;
}

/**
 * Centre of the fog. A measured value (from a quest) is used as is. A guess is
 * pulled toward what similar businesses really see (the benchmark), more strongly
 * the less evidence there is: founders are usually optimistic.
 */
export function fogAnchor(a: Assumption): number {
  if (a.observedValue !== undefined) return a.observedValue;
  const w = a.benchmark ? MODEL_CONFIG.benchmarkPull[a.evidenceLevel] : 0;
  if (w === 0 || a.believedValue <= 0) return a.believedValue;
  // Geometric blend: these numbers vary by multiples, not by fixed amounts.
  return Math.exp((1 - w) * Math.log(a.believedValue) + w * Math.log(a.benchmark!.typical));
}

/**
 * Range an assumption could really fall in, around fogAnchor.
 * For values where higher is worse (costs, churn) the range is mirrored so the
 * skew stays pessimistic: e.g. level 0 becomes 50%..190%.
 */
export function fogRange(a: Assumption): FogRange {
  const anchor = fogAnchor(a);
  let [lo, hi] = FOG_CONFIG.ranges[a.evidenceLevel];
  let modeF = FOG_CONFIG.modeFactor;
  if (a.higherIsWorse) {
    [lo, hi] = [2 - hi, 2 - lo];
    modeF = 2 - modeF;
  }
  let min = anchor * lo;
  let max = anchor * hi;
  let mode = Math.min(Math.max(anchor * modeF, min), max);
  if (a.maxValue !== undefined) {
    min = Math.min(min, a.maxValue);
    max = Math.min(max, a.maxValue);
    mode = Math.min(mode, a.maxValue);
  }
  return { min, mode, max };
}

export function sampleAssumption(a: Assumption, rng: Rng): number {
  const { min, mode, max } = fogRange(a);
  return triangular(rng, min, mode, max);
}

/** Sample one possible world from the fog. */
export function sampleParams(assumptions: Assumptions, rng: Rng): Params {
  const out = {} as Params;
  for (const id of ASSUMPTION_IDS) out[id] = sampleAssumption(assumptions[id], rng);
  return out;
}

/** The founder's own plan: believed (or observed) values, no fog. */
export function believedParams(assumptions: Assumptions): Params {
  const out = {} as Params;
  for (const id of ASSUMPTION_IDS) {
    const a = assumptions[id];
    out[id] = a.observedValue ?? a.believedValue;
  }
  return out;
}
