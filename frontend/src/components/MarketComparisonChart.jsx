import React, { useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

export const SERIES_COLORS = ['#171717', '#525252', '#374151', '#a3a3a3', '#262626', '#404040'];

function fmtDate(d) {
  const dt = new Date(d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function CustomTooltip({ active, payload, label, meta }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-hairlineStrong rounded-lg px-3 py-2 shadow-panel text-xs max-w-xs">
      <div className="text-mist mb-1.5 font-medium">{label}</div>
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
                <span className="font-mono text-frost tabular-nums">${Number(p.value).toFixed(2)}</span>
              </div>
            );
          })}
      </div>
    </div>
  );
}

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
        <span className="w-7 h-7 rounded-full border-2 border-hairline border-t-frost animate-spin" />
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
            className="text-xs font-semibold bg-[#0c2d42] hover:bg-[#092233] text-white rounded-lg px-3 py-1.5 transition-colors"
          >
            Reset filters
          </button>
        )}
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={chartData} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid stroke="rgba(23,23,23,0.07)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: '#374151', fontSize: 11 }}
          axisLine={{ stroke: 'rgba(23,23,23,0.12)' }}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis
          tick={{ fill: '#374151', fontSize: 11 }}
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
            return <span className="text-[12.5px] text-mist">{m ? `${m.origin} → ${m.destination || 'India'} · ${m.vessel}` : value}</span>;
          }}
          wrapperStyle={{ fontSize: 11 }}
        />
        {series.map((s, i) => (
          <Line
            key={s.code}
            type="monotone"
            dataKey={s.code}
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeWidth={2}
            strokeDasharray={i % 2 === 1 ? '5 3' : undefined}
            dot={false}
            isAnimationActive={false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
