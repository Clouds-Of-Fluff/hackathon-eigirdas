// Fan chart: P10-P90 band, P50 line, actual cash so far and the original plan.

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { forecastHeadline } from '../engine/forecast';
import type { ForecastResult, GameState } from '../engine/types';
import { money } from './format';

interface Props {
  game: GameState;
  forecast: ForecastResult;
}

interface Row {
  month: number;
  actual?: number;
  plan?: number;
  band?: [number, number];
  p50?: number;
}

export function ForecastPanel({ game, forecast }: Props) {
  const lastMonth = forecast.months[forecast.months.length - 1];
  const rows: Row[] = [];
  for (let m = 0; m <= lastMonth; m++) {
    const row: Row = { month: m };
    const h = game.history[m];
    if (h) row.actual = h.cash;
    if (m < game.plannedPath.length) row.plan = game.plannedPath[m];
    const k = m - forecast.months[0];
    if (k >= 0) {
      row.band = [forecast.p10[k], forecast.p90[k]];
      row.p50 = forecast.p50[k];
    }
    rows.push(row);
  }

  return (
    <section className="forecast">
      <p className="headline">{forecastHeadline(forecast)}</p>
      <p className="muted small">
        {Math.round(forecast.survivalRate * 100)}% of 500 simulated futures still have cash at month {lastMonth}.
        Band = 10th to 90th percentile.
      </p>
      <p className="small">
        Uncertainty in 12 months: <strong>{money(forecast.p90[12] - forecast.p10[12])}</strong> between the
        P10 and P90 futures. Quests shrink this.
      </p>
      <div className="chart">
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid stroke="#f0f0f0" />
            <XAxis dataKey="month" />
            <YAxis tickFormatter={(v: number) => `€${Math.round(v / 1000)}k`} width={56} />
            <Tooltip
              formatter={(v: unknown) =>
                Array.isArray(v) ? `${money(v[0])} to ${money(v[1])}` : money(Number(v))
              }
              labelFormatter={(m) => `Month ${m}`}
            />
            <ReferenceLine y={0} stroke="#c00" />
            <Area dataKey="band" name="P10–P90" stroke="none" fill="#dcdce2" fillOpacity={1} isAnimationActive={false} />
            <Line dataKey="p50" name="P50" stroke="#1b1b1f" dot={false} strokeDasharray="4 3" isAnimationActive={false} />
            <Line dataKey="plan" name="Your plan" stroke="#9a9aa0" dot={false} isAnimationActive={false} />
            <Line dataKey="actual" name="Actual" stroke="#111" strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="legend small">
        <span className="swatch" style={{ background: '#111' }} /> Actual
        <span className="swatch" style={{ background: '#9a9aa0' }} /> Your plan
        <span className="swatch" style={{ background: '#1b1b1f' }} /> Median forecast
        <span className="swatch" style={{ background: "#dcdce2" }} /> Likely range
      </p>
    </section>
  );
}
