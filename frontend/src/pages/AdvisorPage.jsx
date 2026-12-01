import React, { useState } from 'react';
import axios from 'axios';
import {
  Ship, Package, CalendarClock, ArrowRight, Anchor,
  ShieldCheck, AlertCircle, Compass, CheckCircle2, SlidersHorizontal, Sparkles, TrendingUp, TrendingDown, Clock, DollarSign
} from 'lucide-react';

const CONTRACT_LABELS = {
  short_term: 'Short-Term Time Charter (1–3 months)',
  multi_voyage: 'Contract of Affreightment / Multi-Voyage (3–6 months)',
  medium_term: 'Medium-Term Period Charter (6–12 months)',
};

const CARGO_PRESETS = [50000, 80000, 120000, 180000];

const OPTIMIZATION_PRIORITIES = [
  { id: 'BALANCED', label: 'Balanced Trade-off', desc: '45% Cost • 30% Duration • 25% Risk' },
  { id: 'LOWEST_COST', label: 'Minimum Landed Cost', desc: '70% Cost • 15% Duration • 15% Risk' },
  { id: 'SHORTEST_DURATION', label: 'Fastest Delivery', desc: '20% Cost • 60% Duration • 20% Risk' },
  { id: 'LOWEST_RISK', label: 'Minimum Operational Risk', desc: '20% Cost • 20% Duration • 60% Risk' },
];

export default function AdvisorPage({
  formData, setFormData, origins, destinations, contracts,
  originInfo, portInfo, onOriginChange, onSubmit, loading, apiBase,
}) {
  const [activeTab, setActiveTab] = useState('advisor'); // 'advisor' | 'optimizer'
  const [priority, setPriority] = useState('BALANCED');
  const [allowAltPorts, setAllowAltPorts] = useState(true);
  const [optResult, setOptResult] = useState(null);
  const [optLoading, setOptLoading] = useState(false);
  const [optError, setOptError] = useState('');

  // Prototype fleet schedule check
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vesselName, setVesselName] = useState('');
  const [availability, setAvailability] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');

  const checkAvailability = async () => {
    setAvailabilityLoading(true);
    setAvailabilityError('');
    try {
      const res = await axios.get(`${apiBase}/api/vessel-availability`, {
        params: {
          destination_port: formData.destination,
          date_from: bookingDate,
          vessel_type: vesselName.trim() || undefined
        }
      });
      setAvailability(res.data);
    } catch (err) {
      console.error(err);
      setAvailability(null);
      setAvailabilityError('Fleet registry service unavailable.');
    } finally {
      setAvailabilityLoading(false);
    }
  };

  const runOptimization = async () => {
    setOptLoading(true);
    setOptError('');
    try {
      const res = await axios.post(`${apiBase}/api/optimize-shipment`, {
        origin: formData.origin,
        destination: formData.destination,
        cargo_qty: formData.cargo_qty,
        priority: priority,
        allow_alternative_ports: allowAltPorts
      });
      setOptResult(res.data);
    } catch (err) {
      console.error(err);
      setOptError('Optimization engine failed to compute shipment solution.');
    } finally {
      setOptLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-rise">
      {/* Top Header Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-hairline">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            <span className="text-[10px] font-medium tracking-wider text-sky-400 uppercase font-mono">
              Decision Support Engine
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-semibold text-frost mt-0.5 tracking-tight">
            Chartering Advisor &amp; Multi-Criteria Optimizer
          </h1>
        </div>

        {/* Tab switcher: Standard Chartering Advisor vs Multi-Criteria Optimizer */}
        <div className="flex rounded-lg bg-[#131722] border border-hairline p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('advisor')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === 'advisor'
                ? 'bg-[#1b212f] text-frost border border-hairline'
                : 'text-mist hover:text-frost'
            }`}
          >
            Chartering Advisor
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('optimizer')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
              activeTab === 'optimizer'
                ? 'bg-[#1b212f] text-frost border border-hairline'
                : 'text-mist hover:text-frost'
            }`}
          >
            <SlidersHorizontal size={13} />
            Optimization Engine
          </button>
        </div>
      </div>

      {/* Main Parameters Card */}
      <div className="bg-[#131722] border border-hairline rounded-xl p-6 md:p-7 shadow-card relative">
        <div className="mb-6">
          <h2 className="text-xs font-medium text-frost flex items-center gap-2 uppercase tracking-wider font-mono">
            <Compass size={15} className="text-sky-400" />
            Shipment Parameters
          </h2>
          <p className="text-xs text-mist mt-1">
            Configure parcel quantity, overseas origin port, and discharge destination to assess berth feasibility and market entry timing.
          </p>
        </div>

        {/* Origin to Destination Corridor */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end mb-6 p-4 rounded-lg border border-hairline bg-[#1b212f]">
          <Field label="Loading Origin (Overseas Hub)">
            <select
              value={formData.origin}
              onChange={(e) => onOriginChange(e.target.value)}
              className="w-full bg-[#131722] border border-hairline rounded-lg px-3 py-2 text-xs text-frost font-medium focus:outline-none focus:border-sky-500"
            >
              {origins.map(o => (
                <option key={o} value={o}>{o} — {originInfo[o]?.country || o}</option>
              ))}
            </select>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-dim font-mono">
              <span className="text-sky-400">{originInfo[formData.origin]?.vessel}</span>
              <span>•</span>
              <span>Nominal: {originInfo[formData.origin]?.capacity}</span>
            </div>
          </Field>

          <div className="hidden md:flex items-center justify-center h-10 text-dim">
            <div className="w-8 h-8 rounded-lg bg-[#131722] border border-hairline flex items-center justify-center">
              <ArrowRight size={14} className="text-sky-400" />
            </div>
          </div>

          <Field label="Discharge Destination (East Coast India)">
            <select
              value={formData.destination}
              onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
              className="w-full bg-[#131722] border border-hairline rounded-lg px-3 py-2 text-xs text-frost font-medium focus:outline-none focus:border-sky-500"
            >
              {destinations.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-dim font-mono">
              <span className="text-sky-400">Max Draft: {portInfo[formData.destination]?.draft || '11.0m'}</span>
              <span>•</span>
              <span>{portInfo[formData.destination]?.capacity || '200,000 MT'}</span>
            </div>
          </Field>
        </div>

        {/* Cargo Quantity with Quick Preset Chips */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-frost">
              <Package size={14} className="text-sky-400" />
              Cargo Parcel Volume (Metric Tonnes)
            </label>
            <span className="text-xs text-dim font-mono">Standard Dry Bulk Consignment</span>
          </div>

          <div className="relative">
            <input
              type="number"
              value={formData.cargo_qty}
              onChange={(e) => setFormData({ ...formData, cargo_qty: parseInt(e.target.value) || 0 })}
              className="w-full bg-[#1b212f] border border-hairline rounded-lg px-3.5 py-2.5 text-sm font-semibold text-frost font-mono focus:outline-none focus:border-sky-500"
              min={1000}
              step={1000}
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-dim uppercase">
              MT
            </span>
          </div>

          {/* Quick preset chips */}
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="text-xs text-dim mr-1">Standard Parcels:</span>
            {CARGO_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setFormData({ ...formData, cargo_qty: preset })}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors ${
                  formData.cargo_qty === preset
                    ? 'bg-[#1b212f] border border-sky-500/50 text-sky-300 font-medium'
                    : 'bg-[#131722] border border-hairline text-mist hover:text-frost'
                }`}
              >
                {preset.toLocaleString()} MT {preset >= 150000 ? '(Capesize)' : preset >= 75000 ? '(Panamax)' : '(Supramax)'}
              </button>
            ))}
          </div>
        </div>

        {/* OPTIMIZER SPECIFIC CONTROLS */}
        {activeTab === 'optimizer' ? (
          <div className="space-y-4 mb-6 p-4 rounded-lg border border-hairline bg-[#1b212f]">
            <div>
              <label className="block text-xs font-medium text-frost mb-1.5 flex items-center gap-1.5">
                <SlidersHorizontal size={13} className="text-sky-400" />
                Optimization Priority Weights
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OPTIMIZATION_PRIORITIES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPriority(p.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      priority === p.id
                        ? 'bg-[#131722] border-sky-500/50 text-frost'
                        : 'bg-[#131722] border-hairline text-mist hover:text-frost'
                    }`}
                  >
                    <div className="font-medium text-xs text-frost">{p.label}</div>
                    <div className="text-[11px] text-dim font-mono mt-0.5">{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-hairline">
              <input
                type="checkbox"
                id="altPortsToggle"
                checked={allowAltPorts}
                onChange={(e) => setAllowAltPorts(e.target.checked)}
                className="rounded border-hairline bg-[#131722] text-sky-500 focus:ring-0"
              />
              <label htmlFor="altPortsToggle" className="text-xs text-mist cursor-pointer">
                Allow evaluation of deeper alternative discharge ports (e.g. Capesize lightering at Sagar-Sandheads / Gangavaram)
              </label>
            </div>

            <button
              type="button"
              onClick={runOptimization}
              disabled={optLoading}
              className="w-full py-2.5 rounded-lg bg-[#eef0f5] hover:bg-white text-[#090b10] font-medium text-xs tracking-wide transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              {optLoading ? 'Computing Shipment Optimization…' : 'Solve Shipment Optimization Problem'}
            </button>

            {optError && (
              <p className="text-xs text-rose-400 flex items-center gap-1">
                <AlertCircle size={13} />
                {optError}
              </p>
            )}

            {/* Optimization Results Card */}
            {optResult && optResult.optimal_plan && (
              <div className="mt-4 p-4 rounded-lg bg-[#131722] border border-hairline space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-hairline">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#4cc38a]" />
                    <span className="font-medium text-frost text-xs uppercase font-mono">Optimal Shipping Strategy Found</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/20">
                    Score: {optResult.optimal_plan.composite_score}/100
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                  <div className="p-2 rounded bg-[#1b212f] border border-hairline">
                    <span className="text-[10px] text-dim block">VESSEL CLASS</span>
                    <span className="font-medium text-sky-400">{optResult.optimal_plan.recommended_vessel}</span>
                  </div>
                  <div className="p-2 rounded bg-[#1b212f] border border-hairline">
                    <span className="text-[10px] text-dim block">DISCHARGE PORT</span>
                    <span className="font-medium text-frost">{optResult.optimal_plan.discharge_port}</span>
                  </div>
                  <div className="p-2 rounded bg-[#1b212f] border border-hairline">
                    <span className="text-[10px] text-dim block">VOYAGES</span>
                    <span className="font-medium text-amber-400">{optResult.optimal_plan.voyages_required} voyage(s)</span>
                  </div>
                  <div className="p-2 rounded bg-[#1b212f] border border-hairline">
                    <span className="text-[10px] text-dim block">LANDED COST/MT</span>
                    <span className="font-medium text-[#4cc38a]">${optResult.optimal_plan.cost_per_tonne_usd}</span>
                  </div>
                </div>

                <p className="text-xs text-mist font-sans leading-relaxed bg-[#1b212f] p-2.5 rounded border border-hairline">
                  <strong className="text-frost font-medium">Operational Rationale:</strong> {optResult.optimal_plan.explanation}
                </p>

                {/* Top 3 Alternative Trade-off Cards */}
                {optResult.top_recommendations && optResult.top_recommendations.length > 1 && (
                  <div>
                    <span className="text-xs font-medium text-dim block mb-1.5 uppercase font-mono">Candidate Comparison Ranking:</span>
                    <div className="space-y-1.5">
                      {optResult.top_recommendations.slice(0, 3).map((cand, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 rounded bg-[#1b212f] border border-hairline text-xs font-mono">
                          <span className="text-frost">
                            #{idx + 1} {cand.vessel_type} @ {cand.port} ({cand.voyages_required} voy)
                          </span>
                          <span className="text-dim">
                            ${cand.cost_per_tonne_usd}/MT • Risk: {cand.operational_risk_score}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* STANDARD CHARTERING ADVISOR CONTROLS */
          <div className="space-y-6">
            <div>
              <Field label="Procurement Contract Type" icon={CalendarClock}>
                <select
                  value={formData.contract_duration}
                  onChange={(e) => setFormData({ ...formData, contract_duration: e.target.value })}
                  className="w-full bg-[#1b212f] border border-hairline rounded-lg px-3 py-2 text-xs text-frost font-medium focus:outline-none focus:border-sky-500"
                >
                  {contracts.map(c => (
                    <option key={c} value={c}>{CONTRACT_LABELS[c]}</option>
                  ))}
                </select>
              </Field>
              <p className="text-xs text-dim mt-1">
                The advisor evaluates freight rate trajectory and volatility to recommend whether prompt Spot chartering or a multi-voyage COA is financially optimal.
              </p>
            </div>

            {/* Prototype Fleet Schedule Check */}
            <div className="rounded-lg border border-hairline bg-[#1b212f] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div>
                  <p className="text-xs font-medium text-frost flex items-center gap-1.5">
                    <Ship size={14} className="text-sky-400" />
                    Fleet Registry Laycan Clearance Check
                  </p>
                  <p className="text-xs text-dim">Verify draft and arrival compatibility for prototype fleet vessels on your loading date.</p>
                </div>
                <span className="text-[10px] text-dim font-mono px-2 py-0.5 rounded border border-hairline bg-[#131722]">
                  Demo Fleet Registry (24 Vessels)
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="bg-[#131722] border border-hairline rounded-lg px-3 py-1.5 text-xs text-frost font-mono max-w-[160px]"
                />
                <input
                  value={vesselName}
                  onChange={(e) => setVesselName(e.target.value)}
                  placeholder="Vessel class or name (optional)"
                  className="bg-[#131722] border border-hairline rounded-lg px-3 py-1.5 text-xs text-frost flex-1 min-w-[180px]"
                />
                <button
                  type="button"
                  onClick={checkAvailability}
                  disabled={availabilityLoading}
                  className="rounded-lg border border-hairline bg-[#131722] px-3.5 py-1.5 text-xs font-medium text-frost hover:bg-[#232b3d] transition-colors disabled:opacity-50"
                >
                  {availabilityLoading ? 'Querying…' : 'Check Registry'}
                </button>
              </div>

              {availabilityError && (
                <p className="text-xs text-rose-400 mt-2 flex items-center gap-1">
                  <AlertCircle size={12} />
                  {availabilityError}
                </p>
              )}

              {availability && (
                <div className="mt-3 p-2.5 rounded bg-[#131722] border border-hairline text-xs">
                  <div className="flex items-center gap-2 text-mist">
                    <CheckCircle2 size={14} className="text-[#4cc38a] shrink-0" />
                    <span>
                      <strong className="text-frost font-medium">{availability.vessels?.length || 0} prototype vessels</strong> meet physical draft limits for {formData.destination}.
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Run Full Decision Analysis Button */}
            <button
              type="button"
              onClick={onSubmit}
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#eef0f5] hover:bg-white text-[#090b10] font-medium text-xs tracking-wide transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-card"
            >
              {loading ? 'Evaluating Forecast & Commercial Timing…' : 'Generate Full Chartering Recommendation'}
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, icon: Icon, children }) {
  return (
    <div>
      <label className="block text-xs font-medium text-frost mb-1.5 flex items-center gap-1.5">
        {Icon && <Icon size={13} className="text-sky-400" />}
        {label}
      </label>
      {children}
    </div>
  );
}
