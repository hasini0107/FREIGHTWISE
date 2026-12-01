import React, { useState } from 'react';
import { TrendingUp, TrendingDown, Anchor, AlertCircle, Info } from 'lucide-react';

// Static, illustrative reference values (hardcoded, NOT a live or dated market feed)
// Clearly labeled as benchmark snapshot data rather than fabricating fake real-time fluctuations.
const BENCHMARK_ITEMS = [
  { id: 'bdi', symbol: 'BDI', name: 'Baltic Dry Index', value: '1,948', change: '+34', changePct: '+1.78%', up: true },
  { id: 'bci', symbol: 'BCI', name: 'Capesize Index (C18)', value: '2,850', change: '+62', changePct: '+2.22%', up: true },
  { id: 'bpi', symbol: 'BPI', name: 'Panamax Index (P9/P10)', value: '1,620', change: '-14', changePct: '-0.86%', up: false },
  { id: 'bsi', symbol: 'BSI', name: 'Supramax Index (S11)', value: '1,280', change: '+8', changePct: '+0.63%', up: true },
  { id: 'bhsi', symbol: 'BHSI', name: 'Handysize Index', value: '720', change: '+5', changePct: '+0.70%', up: true },
  { id: 'vlsfo', symbol: 'VLSFO-SGP', name: 'Bunker Singapore', value: '$624.50/MT', change: '+$5.0', changePct: '+0.81%', up: true },
  { id: 'brent', symbol: 'BRENT', name: 'Marine Crude', value: '$82.40/bbl', change: '-$0.35', changePct: '-0.42%', up: false },
  { id: 'paradip_wait', symbol: 'PARADIP', name: 'Berth Queue', value: '8 Berths', status: '1.2d wait', alert: false },
  { id: 'ganga_depth', symbol: 'GANGAVARAM', name: 'Deepwater', value: '14.0m Draft', status: 'Capesize Ready', alert: false },
  { id: 'haldia_alert', symbol: 'HALDIA', name: 'River Lock', value: 'Max 9.5m', status: 'Lightering Req.', alert: true },
  { id: 'sagar_sts', symbol: 'SAGAR-SANDHEADS', name: 'Offshore STS', value: '15.0m Draft', status: 'STS Operational', alert: false },
];

export default function BdiTicker() {
  const [items] = useState(BENCHMARK_ITEMS);
  const [isPaused, setIsPaused] = useState(false);

  return (
    <div
      className="w-full bg-[#090b10] border-b border-hairline overflow-hidden py-1.5 px-3 flex items-center text-xs select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Attribution Label - Truthful Data Provenance */}
      <div className="flex items-center gap-1.5 shrink-0 pr-3 border-r border-hairline font-mono text-[11px]">
        <Anchor size={12} className="text-sky-400" />
        <span className="font-medium text-frost tracking-tight">Market Benchmarks</span>
        <span className="text-[9px] px-1 py-0.5 rounded bg-[#131722] text-dim border border-hairline font-mono uppercase tracking-wider">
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
            <div key={`${item.id}-${idx}`} className="flex items-center gap-2 text-mist text-[11px]">
              <span className="font-medium text-frost tracking-wide font-mono">{item.symbol}</span>
              <span className="font-mono text-mist">{item.value}</span>
              {item.change && (
                <span
                  className={`flex items-center gap-0.5 font-mono text-[10px] px-1 py-0.5 rounded ${
                    item.up ? 'text-emerald-400 bg-emerald-950/20' : 'text-rose-400 bg-rose-950/20'
                  }`}
                >
                  {item.up ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                  {item.change} ({item.changePct})
                </span>
              )}
              {item.status && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                    item.alert
                      ? 'text-amber-400 bg-amber-950/20 flex items-center gap-1'
                      : 'text-sky-400 bg-sky-950/20'
                  }`}
                >
                  {item.alert && <AlertCircle size={9} />}
                  {item.status}
                </span>
              )}
              <span className="text-[#1b212f] ml-2">│</span>
            </div>
          ))}
        </div>
      </div>

      <div className="hidden lg:flex items-center gap-1 shrink-0 pl-3 border-l border-slate-800 text-[10px] text-slate-500 font-mono">
        <Info size={11} className="text-slate-400" />
        <span>Baltic C18/P9/P10/S11 Daily Indices</span>
      </div>
    </div>
  );
}
