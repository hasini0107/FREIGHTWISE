import React from 'react';
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts';

/**
 * Tiny inline trend chart used on route cards. Pure presentation over
 * the real `spark` series returned by /api/market-analysis - no data
 * is invented here.
 */
export default function Sparkline({ data, positive = true, height = 40 }) {
  if (!data || data.length < 2) {
    return <div style={{ height }} className="w-full" />;
  }

  const points = data.map((v, i) => ({ i, v }));
  const color = positive ? '#22D3EE' : '#FB7185';
  const gradId = `spark-${positive ? 'up' : 'down'}-${Math.round(data[0] * 100)}`;

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis domain={['dataMin - 2', 'dataMax + 2']} hide />
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#${gradId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
