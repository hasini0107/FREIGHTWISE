import React, { useState } from 'react';
import { TrendingUp, TrendingDown, Anchor, AlertCircle, Info } from 'lucide-react';

// Static, illustrative reference values (hardcoded, NOT a live or dated market feed)
const BENCHMARK_ITEMS = [
  { id: 'bdi', symbol: 'BDI', name: 'Baltic Dry Index', value: '1,948', change: '+34', changePct: '+1.78%', up: true },
  { id: 'bci', symbol: 'BCI', name: 'Capesize Index (C18)', value: '2,850', change: '+62', changePct: '+2.22%', up: true },
  { id: 'bpi', symbol: 'BPI', name: 'Panamax Index (P9/P10)', value: '1,620', change: '-14', changePct: '-0.86%', up: false },
  { id: 'bsi', symbol: 'BSI', name: 'Supramax Index (S11)', value: '1,280', change: '+8', changePct: '+0.63%', up: true },
  { id: 'bhsi', symbol: 'BHSI', name: 'Handysize Index', value: '720', change: '+5', changePct: '+0.70%', up: true },
  { id: 'vlsfo', symbol: 'VLSFO-SGP', name: 'Bunker Singapore', value: '$624.50/MT', change: '+$5.0', changePct: '+0.81%', up: true },
  { id: 'brent', symbol: 'BRENT', name: 'Marine Crude', value: '$82.40/bbl', change: '-$0.35', changePct: '-0.42%', up: false },
  { id: 'paradip_wait', symbol: 'PARADIP', name: 'Berth Queue', value: '8 Berths', status: '1.2d wait', alert: false },
  { id: 'ganga_depth', symbol: 'GANGAVARAM', name: 'Deepwater', value: '14.0m Draft', status: 'Capesize ready', alert: false },
  { id: 'haldia_alert', symbol: 'HALDIA', name: 'River Lock', value: 'Max 9.5m', status: 'Lightering req.', alert: true },
  { id: 'sagar_sts', symbol: 'SAGAR-SANDHEADS', name: 'Offshore STS', value: '15.0m Draft', status: 'STS operational', alert: false },
];

export default function BdiTicker() {
  const [items] = useState(BENCHMARK_ITEMS);
  const [isPaused, setIsPaused] = useState(false);

  return (
    <div
      className="w-full bg-white/95 backdrop-blur-sm border-b border-hairline overflow-hidden py-2 px-4 flex items-center text-xs select-none print:hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Attribution Label - Truthful Data Provenance */}
      <div className="flex items-center gap-2 shrink-0 pr-3 border-r border-hairline font-mono text-[12.5px]">
        <Anchor size={13} strokeWidth={1.6} className="text-[#0c2d42]" />
        <span className="font-semibold text-frost">Market benchmarks</span>
        <span className="text-[12px] px-1.5 py-0.5 rounded bg-[#f8fafc] text-dim border border-hairline font-mono">
          Illustrative
        </span>
      </div>

      {/* Marquee ticker feed */}
      <div className="flex-1 overflow-hidden relative ml-3">
        <div
          className="flex items-center gap-6 whitespace-nowrap"
          style={{
            display: 'inline-flex',
            animation: isPaused ? 'none' : 'ticker 48s linear infinite',
          }}
        >
          {items.concat(items).map((item, idx) => (
            <div key={`${item.id}-${idx}`} className="flex items-center gap-2 text-mist text-[12.5px]">
              <span className="font-semibold text-frost font-mono">{item.symbol}</span>
              <span className="font-mono text-mist tabular-nums">{item.value}</span>
              {item.change && (
                <span
                  className={`flex items-center gap-1 font-mono text-[12.5px] px-2 py-0.5 rounded-full border tabular-nums ${
                    item.up
                      ? 'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]'
                      : 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]'
                  }`}
                >
                  {item.up ? <TrendingUp size={10} strokeWidth={1.6} /> : <TrendingDown size={10} strokeWidth={1.6} />}
                  {item.change} ({item.changePct})
                </span>
              )}
              {item.status && (
                <span
                  className={`text-[12.5px] px-2 py-0.5 rounded-full font-mono border flex items-center gap-1 ${
                    item.alert
                      ? 'bg-[#fee2e2] text-[#b91c1c] border-[#fecaca]'
                      : 'bg-[#eaf4fb] text-[#0369a1] border-[#bae6fd]'
                  }`}
                >
                  {item.alert && <AlertCircle size={10} strokeWidth={1.6} />}
                  {item.status}
                </span>
              )}
              <span className="text-hairline ml-2">│</span>
            </div>
          ))}
        </div>
      </div>

      <div className="hidden lg:flex items-center gap-1.5 shrink-0 pl-3 border-l border-hairline text-[12.5px] text-dim font-mono">
        <Info size={12} strokeWidth={1.5} className="text-dim" />
        <span>Baltic C18 / P9 / P10 / S11 indices</span>
      </div>
    </div>
  );
}
