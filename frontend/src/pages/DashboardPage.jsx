import React, { useState } from 'react';
import {
  TrendingUp, TrendingDown, Ship,
  Route, MapPinned,
  ArrowRight, ChevronRight,
  ShieldCheck, Zap, Activity
} from 'lucide-react';
import ForecastChart from '../components/ForecastChart.jsx';
import IconChip from '../components/IconChip.jsx';
import SPEC_DOC from '../data/portSpecs.json';

const SAMPLE_VESSEL = SPEC_DOC.vessel_classes.Capesize;
const SAMPLE_PORT = SPEC_DOC.ports.Gangavaram;
const SAMPLE_NET_UKC = +(SAMPLE_PORT.draft - SPEC_DOC.ukc_margin_m - SAMPLE_VESSEL.draft).toFixed(1);

export default function DashboardPage({
  origins = [], originRoutes = {},
  history, forecast, forecastHorizon = 30, onHorizonChange,
  chartOrigin, onChartOriginChange,
  onOpenAdvisor,
  onNavigate,
}) {
  const [selectedRouteOption, setSelectedRouteOption] = useState('recommended');

  const currentRate = forecast?.current_rate || (history && history.length > 0 ? history[history.length - 1].rate : 121.14);
  const forecastRate = forecast?.prediction || (currentRate * 0.94);
  const rateDeltaPct = forecast?.expected_change_percent != null
    ? forecast.expected_change_percent
    : (((forecastRate - currentRate) / currentRate) * 100);
  const rateDelta = `${rateDeltaPct >= 0 ? '+' : ''}${rateDeltaPct.toFixed(2)}%`;

  return (
    <div className="space-y-6 animate-rise text-frost">

      {/* 1. Executive Command Overview with Ocean & Ship Hero Background */}
      <div
        className="relative overflow-hidden rounded-2xl border border-hairline shadow-card p-6 sm:p-8 lg:p-10 min-h-[360px] flex flex-col justify-between bg-[#062634] bg-cover bg-center"
        style={{ backgroundImage: "url('/hero-ocean.jpg')" }}
      >
        {/* Subtle left-side ocean gradient scrim for crisp white text legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(10, 45, 66, 0.78) 0%, rgba(10, 45, 66, 0.50) 48%, rgba(4, 25, 36, 0.10) 100%)',
          }}
        />

        <div className="relative z-10 space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/25 bg-white/15 backdrop-blur-sm text-white text-xs font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            Dry bulk commercial intelligence · Multi-horizon model
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-white tracking-tight leading-none">
            FREIGHTWISE
          </h1>

          <p className="text-lg sm:text-xl lg:text-2xl leading-snug font-medium text-white">
            See the Market. Read the Ocean. Move Ahead.
          </p>

          <p className="text-[15px] sm:text-base text-white max-w-xl leading-relaxed font-medium">
            An intelligent maritime freight platform combining market forecasting, vessel analytics, and port optimization to support bulk shipping decisions across the East Coast of India.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAdvisor}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#eaf4fb] text-[#0c2d42] font-semibold text-xs shadow-sm transition-colors"
            >
              <Zap size={15} strokeWidth={1.75} />
              <span>Run Chartering Model</span>
              <ArrowRight size={14} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => onNavigate && onNavigate('global')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/30 bg-white/15 hover:bg-white/25 text-white font-medium text-xs backdrop-blur-sm transition-colors"
            >
              <span>Explore Corridors</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Operational Scope Strip */}
        <div className="relative z-10 mt-8 pt-4 border-t border-white/20 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono text-white/90">
          <div>
            <span className="text-white block font-medium">6 corridors</span>
            <span>C18, P9, P10, S11, P12, R15</span>
          </div>
          <div>
            <span className="text-white block font-medium">7 discharge ports</span>
            <span>Paradip to Haldia locks</span>
          </div>
          <div>
            <span className="text-white block font-medium">Calibrated interval</span>
            <span>~90% holdout coverage</span>
          </div>
          <div>
            <span className="text-white block font-medium">Queue simulation</span>
            <span>M/M/c multi-berth</span>
          </div>
        </div>
      </div>

      {/* 2. Active Voyage Monitoring Bar */}
      <div className="relative overflow-hidden bg-white border border-hairline rounded-xl p-4 lg:p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
        <svg aria-hidden="true" viewBox="0 0 800 32" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-4 text-[#0c2d42] opacity-[0.06]" fill="none">
          <path d="M0 18 Q 100 6 200 18 T 400 18 T 600 18 T 800 18" stroke="currentColor" strokeWidth="1.2" />
        </svg>
        <div className="flex items-center gap-3">
          <IconChip icon={Ship} tone="blue" size="md" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-medium text-frost">Newcastle, Australia</span>
              <ArrowRight size={13} strokeWidth={1.5} className="text-dim" />
              <span className="text-xs font-mono font-medium text-frost">Paradip, India</span>
              <span className="px-2.5 py-0.5 rounded-full text-[12.5px] font-mono font-medium bg-[#eaf4fb] border border-[#cde5f5] text-[#0369a1]">
                Underway
              </span>
            </div>
            <p className="text-xs text-mist mt-0.5 font-sans">
              Vessel: <strong className="text-frost font-medium">MV Ocean Star</strong> · Capesize (180,000 DWT) · Cargo: 160,000 MT Coking Coal
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-[12.5px] text-dim block font-mono">ETA</span>
            <span className="font-mono text-frost tabular-nums">18 Oct 2026, 14:30 UTC</span>
          </div>

          <div>
            <span className="text-[12.5px] text-dim block font-mono">Distance</span>
            <span className="font-mono text-frost tabular-nums">5,420 NM</span>
          </div>

          <div className="w-32">
            <div className="flex justify-between text-[12.5px] text-mist mb-1 font-mono tabular-nums">
              <span>Transit</span>
              <span className="text-frost font-medium">42%</span>
            </div>
            <div className="w-full h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
              <div className="h-full bg-[#0c2d42] rounded-full w-[42%]" />
            </div>
          </div>

          
        </div>
      </div>

      {/* 3. Route Optimization & Freight Forecasting */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Card 1: Route Optimization */}
        <div className="lg:col-span-5 bg-white border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <IconChip icon={Route} tone="sky" size="sm" />
                <h3 className="text-sm font-semibold text-frost">Route navigation assessment</h3>
              </div>
              <span className="text-[12.5px] font-mono text-dim bg-raised px-2 py-0.5 rounded border border-hairline">
                Multi-fairway
              </span>
            </div>
            <p className="text-xs text-mist mb-4">
              Evaluates 18 ocean corridors considering bunker consumption, seasonal swell, port queuing, and fairway geometry.
            </p>

            <div className="space-y-2">
              <div
                onClick={() => setSelectedRouteOption('recommended')}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedRouteOption === 'recommended'
                    ? 'border-[#0c2d42] bg-[#f8fbfd] ring-1 ring-[#0c2d42]/10'
                    : 'border-hairline bg-white hover:bg-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-frost flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedRouteOption === 'recommended' ? 'bg-[#0c2d42]' : 'bg-dim'}`} />
                    Recommended route
                  </span>
                  <span className="text-[12.5px] font-mono font-medium text-[#0f766e] bg-[#ccfbf1] border border-[#99f6e4] px-2 py-0.5 rounded-full">
                    Optimal
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-xs text-mist font-mono tabular-nums">
                  <span>5,420 NM · 18 Oct arrival</span>
                  <span className="text-frost font-semibold">$23.45 / MT</span>
                </div>
              </div>

              <div
                onClick={() => setSelectedRouteOption('fastest')}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedRouteOption === 'fastest'
                    ? 'border-[#0c2d42] bg-[#f8fbfd] ring-1 ring-[#0c2d42]/10'
                    : 'border-hairline bg-white hover:bg-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-frost flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedRouteOption === 'fastest' ? 'bg-[#0c2d42]' : 'bg-dim'}`} />
                    Fastest (Sunda Strait)
                  </span>
                  <span className="text-[12.5px] text-[#0369a1] font-mono font-medium tabular-nums">-2.1 days</span>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-xs text-mist font-mono tabular-nums">
                  <span>5,180 NM · 16 Oct arrival</span>
                  <span>$24.80 / MT (+Fuel)</span>
                </div>
              </div>

              <div
                onClick={() => setSelectedRouteOption('efficient')}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedRouteOption === 'efficient'
                    ? 'border-[#0c2d42] bg-[#f8fbfd] ring-1 ring-[#0c2d42]/10'
                    : 'border-hairline bg-white hover:bg-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-frost flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedRouteOption === 'efficient' ? 'bg-[#0c2d42]' : 'bg-dim'}`} />
                    Efficient (Eco-steaming)
                  </span>
                  <span className="text-[12.5px] text-[#0f766e] font-mono font-medium tabular-nums">-6.4% fuel</span>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-xs text-mist font-mono tabular-nums">
                  <span>5,890 NM · 20 Oct arrival</span>
                  <span>$22.90 / MT</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between text-xs">
            <span className="text-dim font-mono">18 fairways evaluated</span>
            
          </div>
        </div>

        {/* Card 2: Freight Forecasting */}
        <div className="lg:col-span-7 bg-white border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <span className="text-[12.5px] font-mono text-dim">Time-series forecast</span>
                <h3 className="text-sm font-semibold text-frost flex items-center gap-2">
                  <IconChip icon={TrendingUp} tone="blue" size="sm" />
                  Freight rate trajectory &amp; empirical interval
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={chartOrigin}
                  onChange={(e) => onChartOriginChange && onChartOriginChange(e.target.value)}
                  className="bg-white border border-hairlineStrong text-frost text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-neutral-500"
                  aria-label="Corridor origin"
                >
                  {(origins.length ? origins : Object.keys(originRoutes)).map((o) => (
                    <option key={o} value={o}>
                      {o} ({originRoutes[o] || 'Route'})
                    </option>
                  ))}
                </select>

                <span className="px-3 py-1.5 rounded-lg bg-[#0c2d42] text-white text-[13px] font-bold font-mono">30-day forecast</span>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5 mb-3 font-mono">
              <span className="text-2xl font-semibold text-frost tabular-nums">${currentRate.toFixed(2)}</span>
              <span className="text-xs text-dim">/ MT</span>
              <span className={`text-xs px-2.5 py-0.5 rounded-full border flex items-center gap-1 tabular-nums ${
                rateDeltaPct >= 0
                  ? 'bg-[#ccfbf1] border-[#99f6e4] text-[#0f766e]'
                  : 'bg-[#ffedd5] border-[#fed7aa] text-[#9a3412]'
              }`}>
                {rateDeltaPct >= 0 ? <TrendingUp size={12} strokeWidth={1.6} /> : <TrendingDown size={12} strokeWidth={1.6} />}
                {rateDelta} ({forecast?.forecast_horizon_days || forecastHorizon || 30}d horizon)
              </span>
              <span className="text-[12.5px] text-dim ml-auto hidden sm:inline">
                Dedicated +{forecast?.forecast_horizon_days || forecastHorizon || 30}d ensemble
              </span>
            </div>

            <div className="w-full">
              <ForecastChart history={history} forecast={forecast} daysAhead={forecastHorizon || 30} height={220} />
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-hairline flex items-center justify-between text-xs text-dim">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10b981]" />
              90% calibrated holdout residual bounds
            </span>
            
          </div>
        </div>
      </div>

      {/* 5. Port Intelligence, Operational Risk, Advisories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Card 5: Port Intelligence */}
        <div className="lg:col-span-5 bg-white border border-hairline rounded-xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <IconChip icon={MapPinned} tone="teal" size="sm" />
              <h3 className="text-sm font-semibold text-frost">Discharge port intelligence</h3>
            </div>
            <span className="text-[12.5px] text-dim font-mono">7 East Coast ports</span>
          </div>

          <div className="space-y-2.5">
            <div className="p-3 rounded-lg bg-[#fafafa] border border-hairline">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-frost">Paradip Port (India)</span>
                  <span className="text-[12.5px] text-dim block font-mono">Mechanized coal berth</span>
                </div>
                <span className="text-[12.5px] font-mono font-medium text-[#0f766e] bg-[#ccfbf1] border border-[#99f6e4] px-2.5 py-0.5 rounded-full">
                  Low congestion
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-hairline text-xs font-mono tabular-nums">
                <div>
                  <span className="text-[12.5px] text-dim block">Wait</span>
                  <span className="text-frost">0.6 d</span>
                </div>
                <div>
                  <span className="text-[12.5px] text-dim block">Berths</span>
                  <span className="text-frost">3 / 7 free</span>
                </div>
                <div>
                  <span className="text-[12.5px] text-dim block">Discharge</span>
                  <span className="text-frost">32k MT/d</span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#fafafa] border border-hairline">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-frost">Newcastle Terminal (Australia)</span>
                  <span className="text-[12.5px] text-dim block font-mono">Loading terminal</span>
                </div>
                <span className="text-[12.5px] font-mono font-medium text-[#9a3412] bg-[#ffedd5] border border-[#fed7aa] px-2.5 py-0.5 rounded-full">
                  Moderate
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-hairline text-xs font-mono tabular-nums">
                <div>
                  <span className="text-[12.5px] text-dim block">Wait</span>
                  <span className="text-frost">1.2 d</span>
                </div>
                <div>
                  <span className="text-[12.5px] text-dim block">Berths</span>
                  <span className="text-frost">2 / 5 free</span>
                </div>
                <div>
                  <span className="text-[12.5px] text-dim block">Loading</span>
                  <span className="text-frost">28k MT/d</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 6: Operational Risk Index */}
        <div className="lg:col-span-4 bg-white border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <IconChip icon={ShieldCheck} tone="amber" size="sm" />
                <h3 className="text-sm font-semibold text-frost">Operational risk index</h3>
              </div>
              <span className="text-[12.5px] text-dim font-mono ml-2 whitespace-nowrap">Illustrative sample</span>
            </div>

            <div className="flex items-center gap-4 p-3 rounded-lg bg-[#fafafa] border border-hairline mb-3">
              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#e4e4e7"
                    strokeWidth="3.5"
                  />
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#0c2d42"
                    strokeWidth="3.5"
                    strokeDasharray="12, 100"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-xs font-semibold text-frost font-mono tabular-nums">12</span>
                  <span className="text-[11px] text-dim block">/100</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-frost">Low operational risk</span>
                <p className="text-xs text-mist mt-0.5">
                  Sample only: Capesize passes the draft + {SPEC_DOC.ukc_margin_m.toFixed(1)}m UKC screen at {SAMPLE_PORT.port}. Screening estimate, not a navigational clearance.
                </p>
              </div>
            </div>

            <div className="space-y-1 text-xs font-mono tabular-nums">
              <div className="flex justify-between py-1 border-b border-hairline">
                <span className="text-dim">Weather swell</span>
                <span className="text-[#0f766e] font-medium">Low (15%)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-hairline">
                <span className="text-dim">Security / chokepoint</span>
                <span className="text-[#0f766e] font-medium">Normal (4%)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-hairline">
                <span className="text-dim">Berth delay</span>
                <span className="text-[#0f766e] font-medium">Low (18%)</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-dim">Grounding / UKC</span>
                <span className="text-[#0f766e] font-medium">
                  {SAMPLE_NET_UKC >= 0 ? 'Within limit' : 'Exceeds limit'} ({SAMPLE_NET_UKC >= 0 ? '+' : ''}{SAMPLE_NET_UKC}m net of {SPEC_DOC.ukc_margin_m.toFixed(1)}m UKC)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 7: Operational Advisories */}
        <div className="lg:col-span-3 bg-white border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <IconChip icon={Activity} tone="violet" size="sm" />
                <h3 className="text-sm font-semibold text-frost">Operational advisories</h3>
              </div>
              <span className="w-2 h-2 rounded-full bg-[#10b981]" />
            </div>

            <div className="space-y-2.5">
              <div className="p-2.5 rounded-lg bg-[#fafafa] border border-hairline text-xs">
                <div className="flex items-center justify-between text-[12.5px] text-frost font-mono mb-1">
                  <span className="font-medium">Weather advisory</span>
                  <span className="text-dim">11m ago</span>
                </div>
                <p className="text-mist text-xs">Favorable tailwinds detected along Sunda Strait corridor.</p>
              </div>

              <div className="p-2.5 rounded-lg bg-[#fafafa] border border-hairline text-xs">
                <div className="flex items-center justify-between text-[12.5px] text-frost font-mono mb-1">
                  <span className="font-medium">Port clearance</span>
                  <span className="text-dim">32m ago</span>
                </div>
                <p className="text-mist text-xs">Mechanized coal berth 4 at Paradip cleared for immediate berthing.</p>
              </div>

              <div className="p-2.5 rounded-lg bg-[#fafafa] border border-hairline text-xs">
                <div className="flex items-center justify-between text-[12.5px] text-frost font-mono mb-1">
                  <span className="font-medium">Market signal</span>
                  <span className="text-dim">1h ago</span>
                </div>
                <p className="text-mist text-xs">Capesize BCI firming up +2.8% on Australia-to-India routes.</p>
              </div>
            </div>
          </div>

          
        </div>
      </div>

    </div>
  );
}
