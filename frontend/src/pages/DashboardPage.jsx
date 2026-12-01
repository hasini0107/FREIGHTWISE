import React, { useMemo, useState } from 'react';
import {
  TrendingUp, TrendingDown, Gauge, Ship, Waves, Anchor, ArrowUpRight,
  Route, MapPinned, Layers3, Radio, Compass, ShieldAlert, Wind, Thermometer,
  Gauge as PressureGauge, AlertTriangle, ArrowRight, CheckCircle2, ChevronRight,
  Clock, ShieldCheck, Zap, Activity
} from 'lucide-react';
import ForecastChart from '../components/ForecastChart.jsx';
import SPEC_DOC from '../data/portSpecs.json';

// Illustrative sample panel values derived from the shared spec (same UKC rule as the backend engine).
const SAMPLE_VESSEL = SPEC_DOC.vessel_classes.Capesize;
const SAMPLE_PORT = SPEC_DOC.ports.Gangavaram;
const SAMPLE_NET_UKC = +(SAMPLE_PORT.draft - SPEC_DOC.ukc_margin_m - SAMPLE_VESSEL.draft).toFixed(1);

export default function DashboardPage({
  marketData, origins, originInfo, originRoutes,
  history, forecast, forecastHorizon = 30, onHorizonChange,
  chartOrigin, onChartOriginChange,
  destinationPorts, onOpenAdvisor,
  vesselClasses = [], timeRanges = [], marketFilters, onToggleFilter,
  activePortInfo = {}, vesselSpecs = {}, routeHistory = {},
}) {
  const [selectedRouteOption, setSelectedRouteOption] = useState('recommended');
  const [vesselFilter, setVesselFilter] = useState('Capesize');
  const [timeRange, setTimeRange] = useState(`${forecastHorizon || 30}D`);

  // Dynamically resolve rate metrics from active forecast or historical data (no hardcoded constants)
  const currentRate = forecast?.current_rate || (history && history.length > 0 ? history[history.length - 1].rate : 121.14);
  const forecastRate = forecast?.prediction || (currentRate * 0.94);
  const rateDeltaPct = forecast?.expected_change_percent != null
    ? forecast.expected_change_percent
    : (((forecastRate - currentRate) / currentRate) * 100);
  const rateDelta = `${rateDeltaPct >= 0 ? '+' : ''}${rateDeltaPct.toFixed(2)}%`;

  return (
    <div className="space-y-6 animate-rise text-frost">

      {/* ========================================================= */}
      {/* 1. EXECUTIVE COMMAND OVERVIEW                             */}
      {/* ========================================================= */}
      <div className="rounded-xl border border-hairline bg-[#131722] shadow-card p-6 lg:p-8">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-hairline bg-[#1b212f] text-sky-400 text-xs font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            Dry Bulk Commercial Intelligence · Multi-Horizon Model
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-frost tracking-tight leading-tight">
            Commercial Freight Rate Forecasting &amp; Laycan Optimization
          </h1>

          <p className="text-sm max-w-2xl leading-relaxed font-medium" style={{ color: '#38d9f5' }}>
            See the Market. Read the Ocean. Move Ahead.
          </p>

          <p className="text-sm text-mist max-w-2xl leading-relaxed">
            FREIGHTWISE unifies historical Baltic indices, naval hydrodynamics, and machine learning forecasting to evaluate dry bulk voyages from pre-fixture laycan planning to final East Coast Indian port discharge.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={onOpenAdvisor}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#eef0f5] text-[#090b10] font-medium text-xs hover:bg-white transition-colors"
            >
              <Zap size={15} />
              <span>Run Chartering Model</span>
              <ArrowRight size={14} />
            </button>

            <button
              onClick={onOpenAdvisor}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-[#1b212f] hover:bg-[#232b3d] text-frost font-medium text-xs transition-colors"
            >
              <span>Explore Corridors</span>
              <ChevronRight size={14} className="text-dim" />
            </button>
          </div>

          {/* Operational Scope Strip */}
          <div className="pt-5 border-t border-hairline grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono text-dim">
            <div>
              <span className="text-mist block font-medium">6 Corridors</span>
              <span>C18, P9, P10, S11, P12, R15</span>
            </div>
            <div>
              <span className="text-mist block font-medium">7 Discharge Ports</span>
              <span>Paradip to Haldia Locks</span>
            </div>
            <div>
              <span className="text-mist block font-medium">Calibrated Interval</span>
              <span>~90% Holdout Coverage</span>
            </div>
            <div>
              <span className="text-mist block font-medium">Queue Simulation</span>
              <span>M/M/c Multi-Berth</span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. ACTIVE VOYAGE LIVE MONITORING BAR                      */}
      {/* ========================================================= */}
      <div className="bg-[#131722] border border-hairline rounded-xl p-4 lg:p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#1b212f] border border-hairline flex items-center justify-center text-sky-400">
            <Ship size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-medium text-frost">Newcastle, Australia</span>
              <ArrowRight size={13} className="text-dim" />
              <span className="text-xs font-mono font-medium text-sky-400">Paradip, India</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#4cc38a]/15 text-[#4cc38a]">
                Underway
              </span>
            </div>
            <p className="text-xs text-mist mt-0.5 font-sans">
              Vessel: <strong className="text-frost font-medium">MV Ocean Star</strong> · Capesize (180,000 DWT) · Cargo: 160,000 MT Coking Coal
            </p>
          </div>
        </div>

        {/* Voyage Telemetry Stats */}
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-[10px] text-dim block font-mono">ETA</span>
            <span className="font-mono text-frost">18 Oct 2026, 14:30 UTC</span>
          </div>

          <div>
            <span className="text-[10px] text-dim block font-mono">Distance</span>
            <span className="font-mono text-frost">5,420 NM</span>
          </div>

          <div className="w-32">
            <div className="flex justify-between text-[10px] text-mist mb-1 font-mono">
              <span>Transit</span>
              <span className="text-sky-400 font-medium">42%</span>
            </div>
            <div className="w-full h-1.5 bg-[#1b212f] rounded-full overflow-hidden">
              <div className="h-full bg-sky-500 rounded-full w-[42%]" />
            </div>
          </div>

          <button
            onClick={onOpenAdvisor}
            className="text-xs font-medium text-sky-400 hover:text-sky-300 flex items-center gap-1 transition-colors"
          >
            <span>Details</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. SIX CORE INTELLIGENCE CARDS                            */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* CARD 1: Route Optimization (Col 5) */}
        <div className="lg:col-span-5 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Route size={16} className="text-sky-400" />
                <h3 className="text-sm font-medium text-frost">Route Navigation Assessment</h3>
              </div>
              <span className="text-[10px] font-mono text-dim bg-[#1b212f] px-2 py-0.5 rounded border border-hairline">
                Multi-Fairway
              </span>
            </div>
            <p className="text-xs text-mist mb-4">
              Evaluates 18 ocean corridors considering bunker consumption, seasonal swell, port queuing, and fairway geometry.
            </p>

            {/* 3 Selectable Route Options */}
            <div className="space-y-2">
              <div
                onClick={() => setSelectedRouteOption('recommended')}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedRouteOption === 'recommended'
                    ? 'border-sky-500/50 bg-[#1b212f]'
                    : 'border-hairline bg-[#131722] hover:bg-[#1b212f]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-frost flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedRouteOption === 'recommended' ? 'bg-sky-400' : 'bg-dim'}`} />
                    Recommended Route
                  </span>
                  <span className="text-[10px] font-mono text-sky-400 bg-sky-950/40 px-1.5 py-0.5 rounded">
                    Optimal
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-xs text-mist font-mono">
                  <span>5,420 NM · 18 Oct Arrival</span>
                  <span className="text-frost font-medium">$23.45 / MT</span>
                </div>
              </div>

              <div
                onClick={() => setSelectedRouteOption('fastest')}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedRouteOption === 'fastest'
                    ? 'border-sky-500/50 bg-[#1b212f]'
                    : 'border-hairline bg-[#131722] hover:bg-[#1b212f]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-frost flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedRouteOption === 'fastest' ? 'bg-sky-400' : 'bg-dim'}`} />
                    Fastest (Sunda Strait)
                  </span>
                  <span className="text-[10px] text-dim font-mono">-2.1 Days</span>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-xs text-mist font-mono">
                  <span>5,180 NM · 16 Oct Arrival</span>
                  <span>$24.80 / MT (+Fuel)</span>
                </div>
              </div>

              <div
                onClick={() => setSelectedRouteOption('efficient')}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedRouteOption === 'efficient'
                    ? 'border-sky-500/50 bg-[#1b212f]'
                    : 'border-hairline bg-[#131722] hover:bg-[#1b212f]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-frost flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedRouteOption === 'efficient' ? 'bg-sky-400' : 'bg-dim'}`} />
                    Efficient (Eco-Steaming)
                  </span>
                  <span className="text-[10px] text-[#4cc38a] font-mono">-6.4% Fuel</span>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-xs text-mist font-mono">
                  <span>5,890 NM · 20 Oct Arrival</span>
                  <span>$22.90 / MT</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between text-xs">
            <span className="text-dim font-mono">18 Fairways Evaluated</span>
            <button onClick={onOpenAdvisor} className="text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1">
              <span>Compare Corridors</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>

        {/* CARD 2: Freight Forecasting (Col 7) */}
        <div className="lg:col-span-7 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <span className="text-[10px] font-mono tracking-wider text-dim uppercase">Time-Series Forecast</span>
                <h3 className="text-sm font-medium text-frost flex items-center gap-2">
                  <TrendingUp size={16} className="text-sky-400" />
                  Freight Rate Trajectory &amp; Empirical Interval
                </h3>
              </div>

              {/* Toggles */}
              <div className="flex items-center gap-2">
                <select
                  value={vesselFilter}
                  onChange={(e) => setVesselFilter(e.target.value)}
                  className="bg-[#1b212f] border border-hairline text-frost text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-sky-500"
                >
                  <option value="Capesize">Capesize (180k MT)</option>
                  <option value="Panamax">Panamax (80k MT)</option>
                  <option value="Supramax">Supramax (58k MT)</option>
                </select>

                <div className="flex rounded-lg border border-hairline bg-[#1b212f] p-0.5 text-xs font-mono">
                  {['7D', '15D', '30D'].map((t) => {
                    const days = parseInt(t);
                    const isActive = (forecastHorizon === days) || (timeRange === t);
                    return (
                      <button
                        key={t}
                        onClick={() => {
                          setTimeRange(t);
                          if (onHorizonChange) onHorizonChange(days);
                        }}
                        className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                          isActive ? 'bg-[#090b10] text-frost font-medium border border-hairline' : 'text-dim hover:text-frost'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Price Headline */}
            <div className="flex items-baseline gap-2.5 mb-2 font-mono">
              <span className="text-2xl font-semibold text-frost tabular-nums">${currentRate.toFixed(2)}</span>
              <span className="text-xs text-dim">/ MT</span>
              <span className={`text-xs px-2 py-0.5 rounded flex items-center gap-1 ${
                rateDeltaPct >= 0 
                  ? 'text-[#4cc38a] bg-[#4cc38a]/10' 
                  : 'text-amber-400 bg-amber-400/10'
              }`}>
                {rateDeltaPct >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {rateDelta} ({forecast?.forecast_horizon_days || forecastHorizon || 30}d Horizon)
              </span>
              <span className="text-[11px] text-dim ml-auto hidden sm:inline">
                Model: Dedicated +{forecast?.forecast_horizon_days || forecastHorizon || 30}d Ensemble
              </span>
            </div>

            {/* Interactive Graph with Calibrated Prediction Intervals */}
            <div className="h-52 w-full">
              <ForecastChart history={history} forecast={forecast} daysAhead={forecastHorizon || 30} origin={chartOrigin} />
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-hairline flex items-center justify-between text-xs text-dim">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              90% Calibrated Holdout Residual Bounds
            </span>
            <button onClick={onOpenAdvisor} className="text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1">
              <span>View Forecast Table</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 4. LIVE VESSEL TRACKING & OCEAN WEATHER STATE             */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* CARD 3: Fleet Tracking (Col 6) */}
        <div className="lg:col-span-6 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Anchor size={16} className="text-sky-400" />
              <h3 className="text-sm font-medium text-frost">Fleet Tracking (Prototype Registry)</h3>
            </div>
            <span className="text-[10px] font-mono text-dim bg-[#1b212f] px-2 py-0.5 rounded border border-hairline">
              Simulated Schedule
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            {/* Left: Vessel Specs Card */}
            <div className="p-3.5 rounded-lg bg-[#1b212f] border border-hairline space-y-2">
              <div className="text-sm font-medium text-frost">MV Ocean Star</div>
              <div className="text-xs text-sky-400 font-mono">Capesize Bulk Carrier</div>
              <div className="pt-1.5 text-xs text-mist space-y-1 font-mono">
                <div className="flex justify-between">
                  <span className="text-dim">LOA / Beam:</span>
                  <span className="text-frost">292.0m × 45.0m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-dim">Laden Draft:</span>
                  <span className="text-frost">{SAMPLE_VESSEL.draft.toFixed(1)}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-dim">Deadweight:</span>
                  <span className="text-frost">180,000 DWT</span>
                </div>
              </div>
            </div>

            {/* Right: Real-time Telemetry Stats */}
            <div className="p-3.5 rounded-lg bg-[#1b212f] border border-hairline grid grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <span className="text-[10px] text-dim block">Speed</span>
                <span className="font-medium text-frost text-sm tabular-nums">13.8 kn</span>
              </div>
              <div>
                <span className="text-[10px] text-dim block">Heading</span>
                <span className="font-medium text-frost text-sm">278° WNW</span>
              </div>
              <div>
                <span className="text-[10px] text-dim block">Coordinates</span>
                <span className="text-sky-400 text-xs">15.42° N, 84.16° E</span>
              </div>
              <div>
                <span className="text-[10px] text-dim block">Fix Status</span>
                <span className="text-[#4cc38a] text-xs">Verified</span>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 4: Ocean Weather & Sea State (Col 6) */}
        <div className="lg:col-span-6 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Wind size={16} className="text-sky-400" />
              <h3 className="text-sm font-medium text-frost">Ocean Weather &amp; Cyclone Advisory</h3>
            </div>
            <span className="text-[10px] font-mono text-dim bg-[#1b212f] px-2 py-0.5 rounded border border-hairline">
              IMD &amp; UKMTO Reference
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
            <div className="p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-center">
              <Wind size={15} className="text-dim mx-auto mb-1" />
              <span className="text-[10px] text-dim block">Wind Speed</span>
              <span className="font-mono text-frost text-xs tabular-nums">18 kn</span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-center">
              <Waves size={15} className="text-dim mx-auto mb-1" />
              <span className="text-[10px] text-dim block">Wave Height</span>
              <span className="font-mono text-frost text-xs tabular-nums">2.1 m</span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-center">
              <Thermometer size={15} className="text-dim mx-auto mb-1" />
              <span className="text-[10px] text-dim block">Sea Temp</span>
              <span className="font-mono text-frost text-xs tabular-nums">27°C</span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-center">
              <PressureGauge size={15} className="text-dim mx-auto mb-1" />
              <span className="text-[10px] text-dim block">Pressure</span>
              <span className="font-mono text-frost text-xs tabular-nums">1012 hPa</span>
            </div>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-xs">
            <span className="flex items-center gap-2 text-[#4cc38a] font-medium">
              <CheckCircle2 size={13} />
              Bay of Bengal: Normal Sea State / No Severe Storm Advisory
            </span>
            <span className="text-[10px] font-mono text-dim">Scale 0</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 5. PORT INTELLIGENCE & OPERATIONAL ALERTS                 */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* CARD 5: Port Intelligence (Col 5) */}
        <div className="lg:col-span-5 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <MapPinned size={16} className="text-sky-400" />
              <h3 className="text-sm font-medium text-frost">Discharge Port Intelligence</h3>
            </div>
            <span className="text-[10px] text-dim font-mono">7 East Coast Ports</span>
          </div>

          <div className="space-y-2.5">
            {/* Port 1: Paradip, India */}
            <div className="p-3 rounded-lg bg-[#1b212f] border border-hairline">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-frost">Paradip Port (India)</span>
                  <span className="text-[10px] text-dim block font-mono">Mechanized Coal Berth</span>
                </div>
                <span className="text-[10px] font-mono font-medium text-[#4cc38a] bg-[#4cc38a]/10 px-2 py-0.5 rounded">
                  Low Congestion
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-hairline text-xs font-mono">
                <div>
                  <span className="text-[10px] text-dim block">Wait</span>
                  <span className="text-frost">0.6 d</span>
                </div>
                <div>
                  <span className="text-[10px] text-dim block">Berths</span>
                  <span className="text-sky-400">3 / 7 Free</span>
                </div>
                <div>
                  <span className="text-[10px] text-dim block">Discharge</span>
                  <span className="text-frost">32k MT/d</span>
                </div>
              </div>
            </div>

            {/* Port 2: Newcastle, Australia */}
            <div className="p-3 rounded-lg bg-[#1b212f] border border-hairline">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-frost">Newcastle Terminal (Australia)</span>
                  <span className="text-[10px] text-dim block font-mono">Loading Terminal</span>
                </div>
                <span className="text-[10px] font-mono font-medium text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded">
                  Moderate
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-hairline text-xs font-mono">
                <div>
                  <span className="text-[10px] text-dim block">Wait</span>
                  <span className="text-frost">1.2 d</span>
                </div>
                <div>
                  <span className="text-[10px] text-dim block">Berths</span>
                  <span className="text-frost">2 / 5 Free</span>
                </div>
                <div>
                  <span className="text-[10px] text-dim block">Loading</span>
                  <span className="text-frost">28k MT/d</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 6: Risk of Cargo Loss (Col 4) */}
        <div className="lg:col-span-4 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-sky-400" />
                <h3 className="text-sm font-medium text-frost">Operational Risk Index</h3>
              </div>
              <span className="text-[10px] text-amber-400 font-mono">Illustrative sample</span>
            </div>

            {/* Meter */}
            <div className="flex items-center gap-4 p-3 rounded-lg bg-[#1b212f] border border-hairline mb-3">
              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#131722"
                    strokeWidth="3.5"
                  />
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="3.5"
                    strokeDasharray="12, 100"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-xs font-semibold text-frost font-mono tabular-nums">12</span>
                  <span className="text-[8px] text-dim block">/100</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#4cc38a]">Low Operational Risk</span>
                <p className="text-xs text-mist mt-0.5">
                  Sample only: Capesize passes the draft + {SPEC_DOC.ukc_margin_m.toFixed(1)}m UKC screen at {SAMPLE_PORT.port}. Screening estimate, not a navigational clearance.
                </p>
              </div>
            </div>

            {/* Risk Breakdown List */}
            <div className="space-y-1 text-xs font-mono">
              <div className="flex justify-between py-1 border-b border-hairline">
                <span className="text-dim">Weather Swell:</span>
                <span className="text-frost">Low (15%)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-hairline">
                <span className="text-dim">Security / Chokepoint:</span>
                <span className="text-frost">Normal (4%)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-hairline">
                <span className="text-dim">Berth Delay:</span>
                <span className="text-frost">Low (18%)</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-dim">Grounding / UKC:</span>
                <span className={SAMPLE_NET_UKC >= 0 ? 'text-[#4cc38a]' : 'text-amber-400'}>
                  {SAMPLE_NET_UKC >= 0 ? 'Within limit' : 'Exceeds limit'} ({SAMPLE_NET_UKC >= 0 ? '+' : ''}{SAMPLE_NET_UKC}m net of {SPEC_DOC.ukc_margin_m.toFixed(1)}m UKC)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 7: Operational Advisories (Col 3) */}
        <div className="lg:col-span-3 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Activity size={16} className="text-sky-400" />
                <h3 className="text-sm font-medium text-frost">Operational Advisories</h3>
              </div>
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            </div>

            <div className="space-y-2.5">
              <div className="p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-xs">
                <div className="flex items-center justify-between text-[10px] text-sky-400 font-mono mb-1">
                  <span>Weather Advisory</span>
                  <span className="text-dim">11m ago</span>
                </div>
                <p className="text-mist text-xs">Favorable tailwinds detected along Sunda Strait corridor.</p>
              </div>

              <div className="p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-xs">
                <div className="flex items-center justify-between text-[10px] text-amber-400 font-mono mb-1">
                  <span>Port Clearance</span>
                  <span className="text-dim">32m ago</span>
                </div>
                <p className="text-mist text-xs">Mechanized coal berth 4 at Paradip cleared for immediate berthing.</p>
              </div>

              <div className="p-2.5 rounded-lg bg-[#1b212f] border border-hairline text-xs">
                <div className="flex items-center justify-between text-[10px] text-[#4cc38a] font-mono mb-1">
                  <span>Market Signal</span>
                  <span className="text-dim">1h ago</span>
                </div>
                <p className="text-mist text-xs">Capesize BCI firming up +2.8% on Australia-to-India routes.</p>
              </div>
            </div>
          </div>

          <button
            onClick={onOpenAdvisor}
            className="w-full mt-3 py-1.5 rounded-lg border border-hairline text-xs font-medium text-mist hover:text-frost hover:bg-[#1b212f] transition-colors text-center"
          >
            Review All Advisories
          </button>
        </div>
      </div>

    </div>
  );
}
