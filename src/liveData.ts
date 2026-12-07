// Live data from Eurostat's free public API (no key, CORS allowed).
// If the network fails, the game uses the figures saved in src/data/countries.json.

import type { LiveInflation } from './engine/countries';
import type { Competitor } from './engine/types';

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

export interface CompetitorResult {
  direct: Competitor[];
  indirect: Competitor[];
}

/** Ask our server (/api/competitors, which uses Claude with web search) for competitors. */
export async function findCompetitors(idea: string, country: string): Promise<CompetitorResult> {
  let res: Response;
  try {
    res = await fetch('/api/competitors', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idea, country }),
    });
  } catch {
    throw new Error('Could not reach the competitor search.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error ?? 'Competitor search is only available on the deployed site.');
  return { direct: body.direct ?? [], indirect: body.indirect ?? [] };
}
