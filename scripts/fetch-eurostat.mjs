// Regenerates src/data/countries.json from Eurostat's free API.
//   node scripts/fetch-eurostat.mjs
// Computes, per country:
//   - B2C seasonality: average ratio of each calendar month's retail sales volume
//     (not seasonally adjusted) to that year's mean, excluding 2020-2021 (COVID).
//   - Inflation history: how often a high-inflation episode started (annual HICP
//     rising to >= 5% after at least 12 months below 5%), and the peak.
//   - The latest annual inflation rate at the time the script ran (the game also
//     fetches this live; this is the fallback).
// VAT rates are typed in by hand below, checked against the sources listed.

import { writeFileSync } from 'node:fs';

const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';

const COUNTRIES = {
  LT: { name: 'Lithuania', vatRate: 0.21 },
  LV: { name: 'Latvia', vatRate: 0.21 },
  EE: { name: 'Estonia', vatRate: 0.24 },
  PL: { name: 'Poland', vatRate: 0.23 },
  DE: { name: 'Germany', vatRate: 0.19 },
  NL: { name: 'Netherlands', vatRate: 0.21 },
  FI: { name: 'Finland', vatRate: 0.255 },
  FR: { name: 'France', vatRate: 0.2 },
  ES: { name: 'Spain', vatRate: 0.21 },
  IT: { name: 'Italy', vatRate: 0.22 },
};

const EPISODE_THRESHOLD = 5;
const CALM_MONTHS = 12;

async function series(dataset, params) {
  const url = `${API}${dataset}?${params}&format=JSON`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const d = await res.json();
  const idx = d.dimension.time.category.index;
  return Object.entries(idx)
    .filter(([, i]) => d.value[String(i)] !== undefined)
    .map(([t, i]) => [t, d.value[String(i)]])
    .sort((a, b) => a[0].localeCompare(b[0]));
}

function seasonality(rows) {
  const byYear = {};
  for (const [t, v] of rows) (byYear[t.slice(0, 4)] ??= {})[Number(t.slice(5))] = v;
  const ratios = Array.from({ length: 12 }, () => []);
  const years = [];
  for (const [y, months] of Object.entries(byYear)) {
    if (Object.keys(months).length !== 12 || y === '2020' || y === '2021') continue;
    years.push(y);
    const mean = Object.values(months).reduce((a, b) => a + b, 0) / 12;
    for (let m = 1; m <= 12; m++) ratios[m - 1].push(months[m] / mean);
  }
  const factors = ratios.map((r) => Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 1000) / 1000);
  return { factors, years: `${years[0]}-${years.at(-1)} excluding 2020-2021 (${years.length} years)` };
}

function inflationHistory(rows) {
  const starts = [];
  let calm = 0;
  for (const [t, v] of rows) {
    if (v >= EPISODE_THRESHOLD) {
      if (calm >= CALM_MONTHS) starts.push(t);
      calm = 0;
    } else calm++;
  }
  const peak = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  return {
    from: rows[0][0],
    to: rows.at(-1)[0],
    months: rows.length,
    episodeStarts: starts,
    episodeStartsPerMonth: Math.round((starts.length / rows.length) * 100000) / 100000,
    peak: { month: peak[0], rate: peak[1] },
  };
}

const out = {
  generated: new Date().toISOString().slice(0, 10),
  method: {
    seasonality: 'Eurostat sts_trtu_m, retail trade (NACE G47) volume of sales, not seasonally adjusted, index 2021=100.',
    inflation: `Eurostat prc_hicp_manr (1997-2025) annual HICP rate. An episode starts when inflation reaches ${EPISODE_THRESHOLD}% after at least ${CALM_MONTHS} months below it.`,
    latestInflation: 'Eurostat prc_hicp_minr (ECOICOP ver.2), all items, annual rate of change.',
  },
  sources: [
    { name: 'Eurostat: Turnover and volume of sales in retail trade, monthly (sts_trtu_m)', url: 'https://ec.europa.eu/eurostat/databrowser/view/sts_trtu_m/default/table' },
    { name: 'Eurostat: HICP monthly annual rates (prc_hicp_manr / prc_hicp_minr)', url: 'https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_minr/default/table' },
    { name: 'Stripe: EU VAT rates across all 27 member states', url: 'https://stripe.com/resources/more/eu-vat-rates' },
    { name: 'Tax Foundation: VAT rates in Europe', url: 'https://taxfoundation.org/data/all/eu/value-added-tax-vat-rates-europe/' },
  ],
  countries: {},
};

for (const [code, base] of Object.entries(COUNTRIES)) {
  const retail = await series('sts_trtu_m', `geo=${code}&indic_bt=VOL_SLS&nace_r2=G47&s_adj=NSA&unit=I21&lastTimePeriod=154`);
  const hicp = await series('prc_hicp_manr', `geo=${code}&coicop=CP00`);
  const latest = await series('prc_hicp_minr', `geo=${code}&unit=RCH_A&coicop18=TOTAL&lastTimePeriod=1`);
  out.countries[code] = {
    ...base,
    seasonality: seasonality(retail),
    inflation: inflationHistory(hicp),
    latestInflation: latest.length ? { period: latest[0][0], annualRate: latest[0][1] } : null,
  };
  console.log(code, out.countries[code].inflation.episodeStarts, out.countries[code].latestInflation);
}

writeFileSync(new URL('../src/data/countries.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log('wrote src/data/countries.json');
