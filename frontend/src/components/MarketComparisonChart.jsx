import React, { useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

export const SERIES_COLORS = ['#38bdf8', '#3B82F6', '#fb7185', '#f59e0b', '#a78bfa', '#34d399'];

function fmtDate(d) {
  const dt = new Date(d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function CustomTooltip({ active, payload, label, meta }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-panel2 border border-hairline rounded-lg px-3 py-2 shadow-card text-xs max-w-xs">
      <div className="text-mist mb-1.5">{label}</div>
      <div className="space-y-1">
        {payload
          .filter((p) => p.value != null)
          .map((p) => {
            const m = meta[p.dataKey] || {};
            return (
              <div key={p.dataKey} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-frost">
                  <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
                  {m.origin || p.dataKey}
                  {m.destination ? <span className="text-mist"> → {m.destination}</span> : null}
                  {m.vessel ? <span className="text-mist"> · {m.vessel}</span> : null}
                </span>
                <span className="font-mono text-frost">${Number(p.value).toFixed(2)}</span>
              </div>
            );
          })}
      </div>
    </div>
  );
}

/**
 * series: [{ code, origin, vessel, destination, data: [{date, rate}] }]
 * Renders every selected route as its own line — nothing is dropped,
 * overwritten, or collapsed to a single default series.
 */
export default function MarketComparisonChart({ series = [], loading, height = 320, onReset }) {
  const { chartData, meta } = useMemo(() => {
    const dateMap = new Map();
    const metaOut = {};
    series.forEach((s, i) => {
      metaOut[s.code] = { origin: s.origin, destination: s.destination, vessel: s.vessel, color: SERIES_COLORS[i % SERIES_COLORS.length] };
      s.data.forEach((pt) => {
        if (!dateMap.has(pt.date)) dateMap.set(pt.date, { date: pt.date, label: fmtDate(pt.date) });
        dateMap.get(pt.date)[s.code] = pt.rate;
      });
    });
    const sorted = Array.from(dateMap.values()).sort((a, b) => new Date(a.date) - new Date(b.date));
    return { chartData: sorted, meta: metaOut };
  }, [series]);

  if (loading) {
    return (
      <div style={{ height }} className="flex flex-col items-center justify-center gap-2 text-mist text-sm">
        <span className="w-8 h-8 rounded-full border-2 border-hairline border-t-sky-400 animate-spin" />
        Loading global market intelligence…
      </div>
    );
  }

  if (!series.length || !chartData.length) {
    return (
      <div style={{ height }} className="flex flex-col items-center justify-center gap-3 text-center px-6">
        <p className="text-sm text-mist">Insufficient historical data for this route.</p>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-medium text-sky-400 border border-sky-400/30 rounded-full px-3 py-1.5 hover:bg-sky-400/10 transition-colors"
          >
            Reset Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={chartData} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid stroke="rgba(148,197,253,0.08)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: '#7C93B3', fontSize: 11 }}
          axisLine={{ stroke: 'rgba(148,197,253,0.15)' }}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis
          tick={{ fill: '#7C93B3', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={48}
          tickFormatter={(v) => `$${v.toFixed(0)}`}
          domain={['dataMin - 4', 'dataMax + 4']}
        />
        <Tooltip content={<CustomTooltip meta={meta} />} />
        <Legend
          formatter={(value) => {
            const m = meta[value];
            return <span className="text-[11px] text-mist">{m ? `${m.origin} → ${m.destination || 'India'} · ${m.vessel}` : value}</span>;
          }}
          wrapperStyle={{ fontSize: 11 }}
        />
        {series.map((s, i) => (
          <Line
            key={s.code}
            type="monotone"
            dataKey={s.code}
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeWidth={2.25}
            dot={false}
            isAnimationActive={false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
