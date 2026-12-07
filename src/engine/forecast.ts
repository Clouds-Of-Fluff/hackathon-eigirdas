// Monte Carlo forecast: many possible worlds sampled from the fog.

import type { Assumptions, ForecastResult, StartupState } from './types';
import { sampleParams } from './fog';
import { mulberry32 } from './rng';
import { project } from './simulate';
import { NEUTRAL_CONTEXT, type SimContext } from './model';

export const FORECAST_RUNS = 500;
export const FORECAST_HORIZON = 24;

/** Percentile with linear interpolation. `sorted` must be ascending. */
export function percentile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * From the current state, simulate `runs` futures of `horizon` months.
 * Each run samples every assumption from its fog range. Active effects carry
 * over; no new events are drawn in the forecast.
 */
export function forecast(
  state: StartupState,
  assumptions: Assumptions,
  seed: number,
  runs = FORECAST_RUNS,
  horizon = FORECAST_HORIZON,
  ctx: SimContext = NEUTRAL_CONTEXT,
): ForecastResult {
  const rng = mulberry32(seed);
  // cashByMonth[k] = cash of every run at k months from now (k = 0 is today)
  const cashByMonth: number[][] = Array.from({ length: horizon + 1 }, () => []);
  const runOutMonths: number[] = [];
  const runOutHistogram = new Array<number>(horizon + 1).fill(0);

  for (let r = 0; r < runs; r++) {
    const params = sampleParams(assumptions, rng);
    const path = project(state, params, horizon, ctx);
    cashByMonth[0].push(state.cash);
    let runOut = Infinity;
    path.forEach((s, i) => {
      cashByMonth[i + 1].push(s.cash);
      if (runOut === Infinity && s.cash < 0) {
        runOut = s.month;
        runOutHistogram[i] += 1;
      }
    });
    if (runOut === Infinity) runOutHistogram[horizon] += 1;
    runOutMonths.push(runOut);
  }

  const p10: number[] = [];
  const p50: number[] = [];
  const p90: number[] = [];
  for (const values of cashByMonth) {
    values.sort((a, b) => a - b);
    p10.push(percentile(values, 0.1));
    p50.push(percentile(values, 0.5));
    p90.push(percentile(values, 0.9));
  }

  runOutMonths.sort((a, b) => a - b);
  const pick = (q: number) => {
    const idx = Math.round((runOutMonths.length - 1) * q);
    const v = runOutMonths[idx];
    return Number.isFinite(v) ? v : null;
  };

  return {
    months: Array.from({ length: horizon + 1 }, (_, k) => state.month + k),
    p10,
    p50,
    p90,
    runOut: { p10: pick(0.1), p50: pick(0.5), p90: pick(0.9) },
    runOutHistogram,
    survivalRate: runOutHistogram[horizon] / runs,
  };
}

/** "Cash runs out between month X and month Y", from the P10-P90 run-out months. */
export function forecastHeadline(f: ForecastResult): string {
  const last = f.months[f.months.length - 1];
  const { p10, p90 } = f.runOut;
  if (p10 === null) return `Cash lasts beyond month ${last} in at least 90% of futures`;
  if (p90 === null) return `Cash runs out between month ${p10} and beyond month ${last}`;
  if (p10 === p90) return `Cash runs out around month ${p10}`;
  return `Cash runs out between month ${p10} and month ${p90}`;
}
