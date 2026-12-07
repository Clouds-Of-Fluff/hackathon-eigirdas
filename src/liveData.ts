// Live data from Eurostat's free public API (no key, CORS allowed).
// If the network fails, the game uses the figures saved in src/data/countries.json.

import type { LiveInflation } from './engine/countries';

const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';

/** Latest annual inflation (HICP, all items) for a country, e.g. { period: '2026-11', annualRate: 6.1 }. */
export async function fetchLatestInflation(code: string, signal?: AbortSignal): Promise<LiveInflation | null> {
  try {
    const url = `${API}prc_hicp_minr?geo=${encodeURIComponent(code)}&unit=RCH_A&coicop18=TOTAL&lastTimePeriod=1&format=JSON`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const d = await res.json();
    const times = Object.entries(d.dimension.time.category.index as Record<string, number>);
    for (const [period, i] of times) {
      const v = d.value[String(i)];
      if (typeof v === 'number') return { period, annualRate: v };
    }
    return null;
  } catch {
    return null;
  }
}
