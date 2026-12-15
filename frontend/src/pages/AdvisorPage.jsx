import React from 'react';
import {
  Settings, Globe2, Ship, BarChart3, Handshake, ArrowRight, ChevronDown, Info, Clock, Timer,
} from 'lucide-react';
import OceanPageBanner from '../components/OceanPageBanner.jsx';

const CONTRACT_LABELS = {
  short_term: 'Short-term time charter (1–3 months)',
  multi_voyage: 'Contract of affreightment / multi-voyage (3–6 months)',
  medium_term: 'Medium-term period charter (6–12 months)',
};

const CARGO_PRESETS = [50000, 80000, 120000, 180000];

const presetLabel = (preset) => (preset >= 150000 ? 'Capesize' : preset >= 75000 ? 'Panamax' : 'Supramax');

export default function AdvisorPage({
  formData, setFormData, origins, destinations, contracts,
  originInfo, portInfo, onOriginChange, onSubmit, loading, recommendation,
}) {
  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-rise">
      <OceanPageBanner
        icon={Settings}
        tone="blue"
        title="Freight Parameters"
        subtitle="Configure practical quantity, overseas origin port, and discharge destination to assess both feasibility and market entry timing."
      />

      {/* Main Parameters Card */}
      <div className="bg-white border border-[#d6e4f5] rounded-2xl p-5 md:p-7 shadow-card space-y-6">
        {/* Origin & Destination */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Loading origin (overseas hub)" icon={Globe2}>
            <SelectBox
              value={formData.origin}
              onChange={(e) => onOriginChange(e.target.value)}
              ariaLabel="Loading origin"
            >
              {origins.map((o) => (
                <option key={o} value={o}>
                  {originInfo[o]?.country && originInfo[o].country !== o ? `${o} — ${originInfo[o].country}` : o}
                </option>
              ))}
            </SelectBox>
            <p className="mt-2 text-[13px] font-medium text-[#334155]">
              Nominal vessel: <span className="text-[#1e293b]">{originInfo[formData.origin]?.vessel}</span>
              <span className="mx-1.5 text-[#64748b]">·</span>
              <span className="tabular-nums text-[#1e293b]">{originInfo[formData.origin]?.capacity}</span>
            </p>
          </Field>

          <Field label="Discharge destination (East Coast India)" icon={Globe2}>
            <SelectBox
              value={formData.destination}
              onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
              ariaLabel="Discharge destination"
            >
              {destinations.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </SelectBox>
            <p className="mt-2 text-[13px] font-medium text-[#334155]">
              Max draft: <span className="text-[#1e293b] tabular-nums">{portInfo[formData.destination]?.draft || '11.0m'}</span>
              <span className="mx-1.5 text-[#64748b]">·</span>
              <span className="text-[#1e293b] tabular-nums">{portInfo[formData.destination]?.capacity || '200,000 MT'}</span>
            </p>
          </Field>
        </div>

        {/* Cargo parcel volume */}
        <div>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_260px] gap-5 items-end">
            <Field label="Cargo parcel volume (metric tonnes)" icon={Ship}>
              <input
                type="number"
                value={formData.cargo_qty}
                onChange={(e) => setFormData({ ...formData, cargo_qty: parseInt(e.target.value, 10) || 0 })}
                className="w-full h-12 bg-white border border-[#c4d3e6] rounded-xl px-4 text-[15px] font-semibold text-[#1e293b] tabular-nums focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                min={1000}
                step={1000}
                aria-label="Cargo parcel volume in metric tonnes"
              />
            </Field>
            <div>
              <div className="text-[13.5px] font-semibold text-[#1b3a5c] mb-2">Standard dry bulk consignment</div>
              <div className="h-12 rounded-xl border border-[#d6e4f5] bg-[#eef5fd] px-4 flex items-center justify-end text-[14px] font-semibold text-[#334155]">
                MT
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 mt-4">
            <span className="flex items-center gap-2 text-[13.5px] font-semibold text-[#1b3a5c] mr-1">
              <BarChart3 size={17} strokeWidth={2} className="text-[#2563eb]" />
              Standard vessel sizes
            </span>
            {CARGO_PRESETS.map((preset) => {
              const selected = formData.cargo_qty === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFormData({ ...formData, cargo_qty: preset })}
                  aria-pressed={selected}
                  className={`px-4 py-2 rounded-xl text-center border transition-colors leading-tight ${
                    selected
                      ? 'bg-[#143272] border-[#143272] text-white'
                      : 'bg-[#eaf2fc] border-[#cfe0f2] text-[#1b3a5c] hover:bg-[#dbe9fa]'
                  }`}
                >
                  <span className="block text-[13.5px] font-bold tabular-nums">{preset.toLocaleString()} MT</span>
                  <span className="block text-[12.5px] font-medium">({presetLabel(preset)})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Procurement contract type */}
        <Field label="Procurement contract type" icon={Handshake}>
          <SelectBox
            value={formData.contract_duration}
            onChange={(e) => setFormData({ ...formData, contract_duration: e.target.value })}
            ariaLabel="Procurement contract type"
          >
            {contracts.map((c) => (
              <option key={c} value={c}>{CONTRACT_LABELS[c]}</option>
            ))}
          </SelectBox>
        </Field>

        {/* Timing inputs that drive the WAIT / CHARTER NOW / MONITOR decision */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Field label="Decision horizon" icon={Clock}>
            <SelectBox
              value={formData.days_ahead}
              onChange={(e) => setFormData({ ...formData, days_ahead: parseInt(e.target.value, 10) })}
              ariaLabel="Decision horizon"
            >
              <option value={7}>Next 7 days</option>
              <option value={15}>Next 15 days</option>
              <option value={30}>Next 30 days</option>
            </SelectBox>
          </Field>
          <Field label="Laycan flexibility" icon={Timer}>
            <SelectBox
              value={formData.laycan_flexibility_days}
              onChange={(e) => setFormData({ ...formData, laycan_flexibility_days: parseInt(e.target.value, 10) })}
              ariaLabel="Laycan flexibility"
            >
              <option value={3}>3 days (prompt)</option>
              <option value={7}>7 days</option>
              <option value={15}>15 days</option>
              <option value={30}>30 days</option>
              <option value={45}>45+ days</option>
            </SelectBox>
          </Field>
          <Field label="Cargo urgency" icon={Ship}>
            <SelectBox
              value={formData.is_urgent ? 'urgent' : 'normal'}
              onChange={(e) => setFormData({ ...formData, is_urgent: e.target.value === 'urgent' })}
              ariaLabel="Cargo urgency"
            >
              <option value="normal">Normal — can time the market</option>
              <option value="urgent">Urgent — must ship promptly</option>
            </SelectBox>
          </Field>
        </div>

        <div className="rounded-xl border border-[#cfe0f2] bg-[#eaf3fd] px-4 py-3.5 flex items-start gap-3">
          <Info size={20} strokeWidth={2} className="text-[#2563eb] shrink-0 mt-0.5" />
          <p className="text-[13.5px] font-medium text-[#334155] leading-relaxed">
            This adjustment will affect the efficiency and viability assessment of whether prompt spot chartering or multi-voyage COA is the most optimal.
          </p>
        </div>

        <button
          type="button"
          onClick={onSubmit}
          disabled={loading}
          className="w-full h-14 rounded-xl bg-[#072a3e] hover:bg-[#0a3650] text-white font-semibold text-[15px] transition-colors disabled:opacity-60 flex items-center justify-center gap-2.5 shadow-card"
        >
          {loading ? 'Evaluating forecast & commercial timing…' : 'Generate full chartering recommendation'}
          <ArrowRight size={18} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}

function Field({ label, icon: Icon, children }) {
  return (
    <div>
      <label className="flex items-center gap-2 text-[13.5px] font-semibold text-[#1b3a5c] mb-2">
        {Icon && <Icon size={17} strokeWidth={2} className="text-[#2563eb]" />}
        {label}
      </label>
      {children}
    </div>
  );
}

function SelectBox({ value, onChange, children, ariaLabel }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={onChange}
        aria-label={ariaLabel}
        className="w-full h-12 appearance-none bg-white border border-[#c4d3e6] rounded-xl pl-4 pr-11 text-[15px] font-semibold text-[#1e293b] focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15 cursor-pointer"
      >
        {children}
      </select>
      <ChevronDown size={18} strokeWidth={2.2} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#334155]" />
    </div>
  );
}
