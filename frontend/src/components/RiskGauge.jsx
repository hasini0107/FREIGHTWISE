import React, { useId } from 'react';

const LEVEL_BADGE = {
  LOW: 'bg-[#d8f5ec] text-[#0d7a5f]',
  MEDIUM: 'bg-[#fff0cc] text-[#b45309]',
  HIGH: 'bg-[#ffe1cc] text-[#c2410c]',
  CRITICAL: 'bg-[#fee2e2] text-[#b91c1c]',
};

/**
 * Semi-circular risk gauge: the filled arc runs green → amber → red from left
 * to right, so a low score stays green while a high score reaches the red end.
 */
export default function RiskGauge({ score = 0, level = 'LOW', size = 190 }) {
  const id = `rg${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const clamped = Math.max(0, Math.min(100, score));
  const badgeStyle = LEVEL_BADGE[level] || LEVEL_BADGE.LOW;
  const stroke = 16;
  const radius = (size - stroke - 4) / 2;
  const circumference = Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const center = size / 2;
  const left = center - radius;
  const right = center + radius;
  const arc = `M ${left} ${center} A ${radius} ${radius} 0 0 1 ${right} ${center}`;

  return (
    <div className="flex flex-col items-center shrink-0">
      <svg width={size} height={size / 2 + 22} viewBox={`0 0 ${size} ${size / 2 + 22}`}>
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={left} y1="0" x2={right} y2="0">
            <stop offset="0" stopColor="#22c55e" />
            <stop offset="0.5" stopColor="#facc15" />
            <stop offset="1" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" stroke="#e3ebf5" strokeWidth={stroke} strokeLinecap="round" />
        <path
          d={arc}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.4s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        <text
          x={center}
          y={center - 4}
          textAnchor="middle"
          fontSize="40"
          fontWeight="800"
          fill="#0a2150"
        >
          {Math.round(clamped)}
        </text>
        <text
          x={center}
          y={center + 18}
          textAnchor="middle"
          fontSize="14"
          fontWeight="600"
          fill="#334155"
        >
          /100
        </text>
      </svg>
      <span className={`-mt-1 text-[13px] font-bold px-3.5 py-1 rounded-full tracking-wide ${badgeStyle}`}>
        {String(level).toUpperCase()} RISK
      </span>
    </div>
  );
}
