import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  Globe2, MapPinned, Ship, ActivitySquare, X, ChevronDown, CheckCircle2, ShieldAlert, Database, Info
} from 'lucide-react';

const PAGE_META = {
  dashboard: { title: 'Maritime Command Centre', sub: 'Simulated market indicators, leak-free freight forecasts, and fleet operations' },
  global: { title: 'Global Route Explorer', sub: 'Navigational corridors, ocean waypoints, transit distances and canal choke-points' },
  tracking: { title: 'Fleet Registry & Feasibility', sub: 'Verified naval architecture dimensions and destination berth clearance' },
  ports: { title: 'Port Intelligence', sub: 'Physical draft ceilings, LOA limits, berth queue simulation and alternative routing' },
  advisor: { title: 'Chartering Decision Advisor', sub: 'Commercially aligned market entry timing and multi-criteria shipment optimization' },
  recommendation: { title: 'Executive Procurement Report', sub: 'Comprehensive audit dossier with CSV and printable PDF export' },
  disaster: { title: 'Contingency & Disaster Simulator', sub: 'Navigational rerouting economics, weather diversions and demurrage avoidance' },
  copilot: { title: 'Maritime Operations Assistant', sub: 'Rule-based expert reasoning engine for bulk procurement and lightering operations' },
};

const VESSEL_TYPES = ['Handysize', 'Supramax', 'Panamax', 'Capesize'];

const FALLBACK_VESSEL_SPECS = {
  Handysize: { capacity: 35000, draft: 8.5 },
  Supramax: { capacity: 58000, draft: 9.5 },
  Panamax: { capacity: 80000, draft: 11.0 },
  Capesize: { capacity: 180000, draft: 12.5 },
};

const PANEL_TITLES = {
  origins: 'Canonical Origin Ports',
  ports: 'East Coast India Discharge Ports',
  vessels: 'Standard Bulk Vessel Classes',
  models: 'Machine Learning Engine Status',
  data_integrity: 'Data Provenance & System Limitations',
};

export default function TopBar({
  page,
  originsCount,
  destinationsCount,
  modelsReady,
  apiBase,
  origins = [],
  originInfo = {},
  originRoutes = {},
  destinations = [],
  portInfo = {},
}) {
  const meta = PAGE_META[page] || PAGE_META.dashboard;
  const [openPanel, setOpenPanel] = useState(null);
  const [vesselSpecs, setVesselSpecs] = useState(FALLBACK_VESSEL_SPECS);
  const containerRef = useRef(null);

  const togglePanel = (panel) => {
    setOpenPanel((prev) => (prev === panel ? null : panel));
  };

  useEffect(() => {
    if (openPanel !== 'vessels' || !apiBase) return;
    let cancelled = false;
    (async () => {
      try {
        const results = await Promise.allSettled(
          VESSEL_TYPES.map((v) => axios.get(`${apiBase}/api/vessel-specs`, { params: { vessel: v }, timeout: 5000 })),
        );
        if (cancelled) return;
        const next = { ...FALLBACK_VESSEL_SPECS };
        results.forEach((r, i) => {
          if (r.status === 'fulfilled' && r.value?.data?.specs) next[VESSEL_TYPES[i]] = r.value.data.specs;
        });
        setVesselSpecs(next);
      } catch (err) {
        console.error('Error loading vessel specs for TopBar:', err);
      }
    })();
    return () => { cancelled = true; };
  }, [openPanel, apiBase]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpenPanel(null);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpenPanel(null);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 px-6 md:px-8 py-3.5 bg-[#090b10] border-b border-hairline">
      <div>
        <div className="text-base font-bold tracking-tight text-white font-sans leading-none">
          FREIGHTWISE
        </div>
        <div className="text-[11px] font-medium mt-0.5" style={{ color: '#38d9f5' }}>
          See the Market. Read the Ocean. Move Ahead.
        </div>
      </div>

      <div ref={containerRef} className="relative flex items-center gap-2 flex-wrap">
        {/* System Integrity & Transparency Button */}
        <button
          type="button"
          onClick={() => togglePanel('data_integrity')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline bg-[#131722] text-mist hover:text-frost hover:bg-[#1b212f] text-xs font-mono transition-colors"
          title="Inspect Data Sources and Verification Status"
        >
          <Database size={13} className="text-sky-400" />
          <span>Data Provenance</span>
        </button>

        <Pill
          icon={Globe2}
          label={`${originsCount || 6} Origins`}
          active={openPanel === 'origins'}
          onClick={() => togglePanel('origins')}
        />
        <Pill
          icon={MapPinned}
          label={`${destinationsCount || 7} Ports`}
          active={openPanel === 'ports'}
          onClick={() => togglePanel('ports')}
        />
        <Pill
          icon={Ship}
          label="4 Vessel Classes"
          active={openPanel === 'vessels'}
          onClick={() => togglePanel('vessels')}
        />
        <Pill
          icon={ActivitySquare}
          label={modelsReady ? 'ML Models: Active' : 'Initializing…'}
          tone={modelsReady ? 'active' : 'amber'}
          active={openPanel === 'models'}
          onClick={() => togglePanel('models')}
        />

        {openPanel && (
          <div
            role="dialog"
            aria-label={PANEL_TITLES[openPanel]}
            className="absolute right-0 top-full mt-2 w-[min(92vw,440px)] max-h-[75vh] overflow-y-auto rounded-xl border border-hairline bg-[#131722] shadow-panel z-50 animate-rise"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-hairline sticky top-0 bg-[#131722]/95 backdrop-blur">
              <h3 className="text-xs font-medium uppercase tracking-wider text-frost font-mono flex items-center gap-2">
                <Info size={14} className="text-sky-400" />
                {PANEL_TITLES[openPanel]}
              </h3>
              <button
                type="button"
                onClick={() => setOpenPanel(null)}
                className="text-dim hover:text-frost transition-colors p-1"
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-4 text-xs">
              {openPanel === 'data_integrity' && <DataIntegrityPanel />}
              {openPanel === 'origins' && (
                <OriginsPanel origins={origins} originInfo={originInfo} originRoutes={originRoutes} />
              )}
              {openPanel === 'ports' && (
                <PortsPanel destinations={destinations} portInfo={portInfo} />
              )}
              {openPanel === 'vessels' && (
                <VesselsPanel specs={vesselSpecs} />
              )}
              {openPanel === 'models' && (
                <ModelsPanel modelsReady={modelsReady} />
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function Pill({ icon: Icon, label, tone = 'default', active, onClick }) {
  const toneClasses = tone === 'active'
    ? 'text-sky-400 border-hairline bg-[#131722]'
    : tone === 'amber'
      ? 'text-amber-400 border-amber-500/30 bg-amber-950/20'
      : 'text-mist border-hairline bg-[#131722]';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors hover:text-frost hover:bg-[#1b212f] ${toneClasses} ${active ? 'bg-[#1b212f] text-frost border-sky-500/40' : ''}`}
    >
      <Icon size={13} className={active ? 'text-sky-400' : 'text-dim'} />
      <span>{label}</span>
      <ChevronDown size={12} className={`transition-transform text-dim ${active ? 'rotate-180' : ''}`} />
    </button>
  );
}

function DataIntegrityPanel() {
  return (
    <div className="space-y-3 font-sans text-slate-300 text-xs">
      <div className="p-2.5 rounded-lg bg-sky-950/40 border border-sky-800/40">
        <h4 className="font-semibold text-sky-300 mb-1 flex items-center gap-1.5">
          <CheckCircle2 size={13} />
          Verified Real-World Components
        </h4>
        <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px]">
          <li>Port draft limits, berth LOA/beam, and lock dock river constraints.</li>
          <li>Ocean route corridor waypoints, nautical distances, and chokepoints.</li>
          <li>Naval bulk vessel dimensions (Capesize, Panamax, Supramax, Handysize).</li>
          <li>Multi-voyage parcel splitting mathematics & modelled M/M/c (Erlang-C) berth queue estimates, using an assumed 72% utilisation.</li>
        </ul>
      </div>

      <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/30">
        <h4 className="font-semibold text-amber-300 mb-1 flex items-center gap-1.5">
          <Info size={13} />
          Development & Benchmark Components
        </h4>
        <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px]">
          <li>Freight rates: Simulated benchmark modeled after Baltic Exchange Route dynamics (C18, P9, P10, S11, P12, R15).</li>
          <li>Vessel positions: Representative prototype fleet demonstration schedules (not live satellite AIS telemetry).</li>
          <li>Market Assistant: Deterministic rule-based maritime operations expert system.</li>
        </ul>
      </div>
    </div>
  );
}

function OriginsPanel({ origins, originInfo, originRoutes }) {
  if (!origins.length) return <p className="text-xs text-slate-400">No origin data available.</p>;
  return (
    <div className="space-y-2">
      {origins.map((key) => {
        const info = originInfo[key] || {};
        return (
          <div key={key} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex justify-between items-center">
            <div>
              <span className="font-semibold text-slate-200">{key}</span>
              <span className="text-slate-400 text-[11px] block">{info.country || key} • {info.vessel || 'Bulk Vessel'}</span>
            </div>
            <span className="font-mono text-sky-400 bg-sky-950/60 px-2 py-0.5 rounded text-[11px] border border-sky-800/40">
              {originRoutes[key] || 'Route'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function PortsPanel({ destinations, portInfo }) {
  if (!destinations.length) return <p className="text-xs text-slate-400">No port data available.</p>;
  return (
    <div className="space-y-2">
      {destinations.map((p) => {
        const spec = portInfo[p] || {};
        return (
          <div key={p} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex justify-between items-center">
            <div>
              <span className="font-semibold text-slate-200">{p}</span>
              <span className="text-slate-400 text-[11px] block">Draft Limit: <b className="text-slate-200">{spec.draft || '11.0m'}</b></span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {spec.max_vessels_at_port || spec.berth_count || 8} Berths
            </span>
          </div>
        );
      })}
    </div>
  );
}

function VesselsPanel({ specs }) {
  return (
    <div className="space-y-2">
      {Object.entries(specs).map(([name, s]) => (
        <div key={name} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex justify-between items-center">
          <div>
            <span className="font-semibold text-slate-200">{name}</span>
            <span className="text-slate-400 text-[11px] block">Draft: {s.draft}m • LOA: {s.loa || 220}m</span>
          </div>
          <span className="font-mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded text-[11px] border border-emerald-800/30">
            {s.capacity ? s.capacity.toLocaleString() : '80,000'} MT
          </span>
        </div>
      ))}
    </div>
  );
}

function ModelsPanel({ modelsReady }) {
  return (
    <div className="space-y-2.5 text-xs text-slate-300">
      <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
        <div className="flex items-center justify-between mb-1">
          <span className="font-semibold text-slate-200">Ensemble Forecaster</span>
          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${modelsReady ? 'text-emerald-400 bg-emerald-950/40' : 'text-amber-400 bg-amber-950/40'}`}>
            {modelsReady ? 'TRAINED & READY' : 'INITIALIZING'}
          </span>
        </div>
        <p className="text-[11px] text-slate-400">
          Combines Gradient Boosting (40%), Random Forest (40%), and Ridge Linear Regression (20%) with zero target leakage.
        </p>
      </div>

      <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
        <span className="font-semibold text-slate-200 block mb-1">Uncertainty Calibration</span>
        <p className="text-[11px] text-slate-400">
          Interval width is calibrated on one holdout slice; the hit-rate is measured on a later, disjoint slice (small sample, indicative).
        </p>
      </div>
    </div>
  );
}
