// Country facts from Eurostat (see scripts/fetch-eurostat.mjs), as the engine uses them.

import type { CountryInfo } from './types';
import data from '../data/countries.json';

type Raw = (typeof data.countries)[keyof typeof data.countries];
const RAW = data.countries as Record<string, Raw>;

export const COUNTRY_CODES = Object.keys(RAW);
export const COUNTRY_SOURCES = data.sources;
export const COUNTRY_DATA_DATE = data.generated;

/** Used when Eurostat has no recent figure: the ECB's 2% target. */
export const FALLBACK_INFLATION = 0.02;

export interface LiveInflation {
  period: string;
  annualRate: number; // percent, as Eurostat gives it
}

/** Country facts for a new game. `live` overrides the bundled latest inflation. */
export function countryInfo(code: string, live?: LiveInflation | null): CountryInfo {
  const c = RAW[code];
  if (!c) throw new Error(`Unknown country ${code}`);
  const latest = live ?? c.latestInflation;
  return {
    code,
    name: c.name,
    vatRate: c.vatRate,
    seasonality: c.seasonality.factors,
    inflationAnnual: latest ? latest.annualRate / 100 : FALLBACK_INFLATION,
    inflationSource: latest
      ? `Eurostat HICP, ${latest.period}, ${live ? 'live' : `saved ${data.generated}`}`
      : 'No recent Eurostat figure; ECB 2% target assumed',
    inflationEpisodesPerMonth: c.inflation.episodeStartsPerMonth,
  };
}

/** Plain-language history line, e.g. "3 inflation surges since 1997 (peak 22.5% in 2022-09)". */
export function inflationHistoryText(code: string): string {
  const h = RAW[code].inflation;
  const n = h.episodeStarts.length;
  return `${n} inflation surge${n === 1 ? '' : 's'} above 5% since ${h.from.slice(0, 4)} (peak ${h.peak.rate}% in ${h.peak.month})`;
}
