import React from 'react';

const LEVEL_COLOR = {
  LOW: '#38bdf8',
  MEDIUM: '#f59e0b',
  HIGH: '#f97316',
  CRITICAL: '#e5484d',
};

/**
 * Radial gauge that reads the actual overall_risk score (0-100) and
 * level string coming back from the risk analyzer - nothing here
 * changes or re-derives the ML output, it only renders it.
 */
export default function RiskGauge({ score = 0, level = 'LOW', size = 168 }) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = LEVEL_COLOR[level] || LEVEL_COLOR.LOW;
  const radius = (size - 20) / 2;
  const circumference = Math.PI * radius; // half circle
  const offset = circumference * (1 - clamped / 100);
  const center = size / 2;

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size / 2 + 16} viewBox={`0 0 ${size} ${size / 2 + 16}`}>
        <path
          d={`M 10 ${center} A ${radius} ${radius} 0 0 1 ${size - 10} ${center}`}
          fill="none"
          stroke="rgba(148,197,253,0.12)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d={`M 10 ${center} A ${radius} ${radius} 0 0 1 ${size - 10} ${center}`}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.6s ease, stroke 0.3s ease' }}
        />
        <text
          x={center}
          y={center - 6}
          textAnchor="middle"
          className="font-mono"
          fontSize="30"
          fontWeight="700"
          fill="#E8F1FC"
        >
          {Math.round(clamped)}
        </text>
        <text
          x={center}
          y={center + 16}
          textAnchor="middle"
          fontSize="11"
          fill="#7C93B3"
          letterSpacing="1"
        >
          / 100
        </text>
      </svg>
      <span
        className="mt-1 text-xs font-semibold tracking-wide px-3 py-1 rounded-full"
        style={{ color, backgroundColor: `${color}1A`, border: `1px solid ${color}40` }}
      >
        {level} RISK
      </span>
    </div>
  );
}
