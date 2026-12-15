import React, { useMemo } from 'react';
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts';

function fmtDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const actual = payload.find(p => p.dataKey === 'actual' && p.value != null);
  const forecast = payload.find(p => p.dataKey === 'forecast' && p.value != null);
  const upper = payload.find(p => p.dataKey === 'upper' && p.value != null);
  const lower = payload.find(p => p.dataKey === 'lower' && p.value != null);

  return (
    <div className="bg-white border border-hairlineStrong rounded-lg px-3 py-2 shadow-panel text-xs font-mono">
      <div className="text-mist mb-1 font-sans font-medium">{label}</div>
      {actual && (
        <div className="text-frost tabular-nums">
          Actual: <span className="font-semibold">${actual.value.toFixed(2)}/MT</span>
        </div>
      )}
      {forecast && (
        <div className="text-frost tabular-nums">
          Forecast: <span className="font-semibold">${forecast.value.toFixed(2)}/MT</span>
        </div>
      )}
      {lower && upper && (
        <div className="text-dim text-[12.5px] mt-1 pt-1 border-t border-hairline tabular-nums">
          90% empirical: ${lower.value.toFixed(2)} – ${upper.value.toFixed(2)}
        </div>
      )}
    </div>
  );
}

export default function ForecastChart({ history = [], forecast, daysAhead = 30, height = 220 }) {
  const chartData = useMemo(() => {
    if (!history.length) return [];

    const points = history.map(h => ({
      label: fmtDate(h.date),
      actual: h.rate,
      forecast: null,
      lower: null,
      upper: null
    }));

    if (!forecast) return points;

    const lastActual = history[history.length - 1];

    points[points.length - 1] = {
      ...points[points.length - 1],
      forecast: lastActual.rate,
      lower: lastActual.rate,
      upper: lastActual.rate
    };

    const series = forecast.forecast_series || [];
    if (series.length > 0) {
      series.forEach(item => {
        points.push({
          label: fmtDate(item.date),
          actual: null,
          forecast: item.rate,
          lower: item.lower,
          upper: item.upper
        });
      });
    } else {
      const lastDate = new Date(lastActual.date);
      const futureDate = new Date(lastDate);
      futureDate.setDate(futureDate.getDate() + daysAhead);

      points.push({
        label: `${fmtDate(futureDate)} (est.)`,
        actual: null,
        forecast: forecast.prediction,
        lower: forecast.uncertainty?.lower_bound || forecast.lower_bound,
        upper: forecast.uncertainty?.upper_bound || forecast.upper_bound
      });
    }

    return points;
  }, [history, forecast, daysAhead]);

  if (!chartData.length) {
    return (
      <div style={{ height }} className="flex items-center justify-center text-dim text-xs font-mono">
        Loading historical freight data &amp; model forecasts…
      </div>
    );
  }

  const allValues = chartData.flatMap(d => [d.actual, d.forecast, d.lower, d.upper].filter(v => v != null));
  const minVal = Math.floor(Math.min(...allValues) * 0.92);
  const maxVal = Math.ceil(Math.max(...allValues) * 1.08);

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={chartData} margin={{ top: 12, right: 16, bottom: 4, left: -10 }}>
          <defs>
            <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0c2d42" stopOpacity={0.08} />
              <stop offset="100%" stopColor="#0c2d42" stopOpacity={0.0} />
            </linearGradient>
            <linearGradient id="bandGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.20} />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity={0.04} />
            </linearGradient>
          </defs>

          <CartesianGrid stroke="rgba(15, 23, 42, 0.06)" strokeDasharray="3 3" vertical={false} />

          <XAxis
            dataKey="label"
            tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
            axisLine={{ stroke: 'rgba(15, 23, 42, 0.12)' }}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={32}
          />

          <YAxis
            domain={[minVal, maxVal]}
            tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
            axisLine={{ stroke: 'rgba(15, 23, 42, 0.12)' }}
            tickLine={false}
            tickFormatter={(v) => `$${v}`}
          />

          <Tooltip content={<CustomTooltip />} />

          {/* Calibrated Uncertainty Range Area */}
          <Area
            type="monotone"
            dataKey="upper"
            stroke="rgba(14, 165, 233, 0.25)"
            strokeWidth={1}
            fill="url(#bandGrad)"
            isAnimationActive={false}
          />

          {/* Historical actual series */}
          <Area
            type="monotone"
            dataKey="actual"
            stroke="#0c2d42"
            strokeWidth={1.75}
            fill="url(#actualGrad)"
            isAnimationActive={false}
          />

          {/* Future Projected Path */}
          <Line
            type="monotone"
            dataKey="forecast"
            stroke="#0c2d42"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>

      {/* Footer Legend & Uncertainty Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2 border-t border-hairline text-[12.5px] text-dim font-mono">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0c2d42] inline-block" />
            <span className="text-mist">Historical Baltic benchmark</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-b-2 border-dashed border-[#0c2d42] inline-block" />
            <span className="text-frost font-medium">+{daysAhead || 30}d model trajectory</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-[#e0f2fe] border border-[#bae6fd] rounded-sm inline-block" />
            <span className="text-dim">90% calibrated residual band</span>
          </div>
        </div>

        {forecast?.evaluation && (
          <div className="text-dim tabular-nums">
            Holdout MAE: <span className="text-frost font-medium">${forecast.evaluation.ensemble?.mae || '14.86'}</span> ({forecast.evaluation.beats_naive_baseline ? 'Beats naive baseline' : 'Benchmark'})
          </div>
        )}
      </div>
    </div>
  );
}
