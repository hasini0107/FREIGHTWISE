import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  Globe2, MapPinned, Ship, ActivitySquare, X, ChevronDown, Info
} from 'lucide-react';

const PAGE_META = {
  dashboard: { title: 'Maritime Command Centre', sub: 'Simulated market indicators, leak-free freight forecasts, and fleet operations' },
  global: { title: 'Global Route Explorer', sub: 'Navigational corridors, ocean waypoints, transit distances and canal choke-points' },
  tracking: { title: 'Fleet Registry & Feasibility', sub: 'Verified naval architecture dimensions and destination berth clearance' },
  ports: { title: 'Port Constraints', sub: 'Draft limits, berth congestion, and dimensional clearance across East Coast India terminals' },
  advisor: { title: 'Chartering Advisor', sub: 'Optimal vessel sizing, laycan clearance, and procurement strategy' },
  recommendation: { title: 'Executive Report', sub: 'Comprehensive audit dossier with CSV and printable PDF export' },
};

const VESSEL_TYPES = ['Handysize', 'Supramax', 'Panamax', 'Capesize'];

const FALLBACK_VESSEL_SPECS = {
  Handysize: { capacity: 35000, draft: 8.5 },
  Supramax: { capacity: 58000, draft: 9.5 },
  Panamax: { capacity: 80000, draft: 11.0 },
  Capesize: { capacity: 180000, draft: 12.5 },
};

const PANEL_TITLES = {
  origins: 'Canonical origin ports',
  ports: 'East Coast India discharge ports',
  vessels: 'Standard bulk vessel classes',
  models: 'Machine learning engine status',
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
    <header className="relative z-40 flex flex-wrap items-center justify-between gap-4 px-6 md:px-8 py-3.5 bg-white/95 backdrop-blur border-b border-[#d6e4f5] print:hidden">
      <div className="min-w-0">
        <div className="text-xl md:text-[24px] font-bold tracking-tight text-[#1b3a5c] font-sans leading-tight truncate">
          <span className="md:hidden">FREIGHTWISE — </span>{meta.title}
        </div>
        <div className="text-[14.5px] font-medium text-[#334155] mt-1 truncate">
          {meta.sub}
        </div>
      </div>

      <div ref={containerRef} className="relative flex items-center gap-2 flex-wrap">
        <Pill
          icon={Globe2}
          label={`${originsCount || 6} origins`}
          active={openPanel === 'origins'}
          onClick={() => togglePanel('origins')}
        />
        <Pill
          icon={MapPinned}
          label={`${destinationsCount || 7} ports`}
          active={openPanel === 'ports'}
          onClick={() => togglePanel('ports')}
        />
        <Pill
          icon={Ship}
          label="4 vessel classes"
          active={openPanel === 'vessels'}
          onClick={() => togglePanel('vessels')}
        />
        <Pill
          icon={ActivitySquare}
          label={modelsReady ? 'Models: active' : 'Initializing'}
          statusDot={modelsReady ? 'active' : 'pending'}
          active={openPanel === 'models'}
          onClick={() => togglePanel('models')}
        />

        {openPanel && (
          <div
            role="dialog"
            aria-label={PANEL_TITLES[openPanel]}
            className="absolute right-0 top-full mt-2 w-[min(92vw,460px)] max-h-[75vh] overflow-y-auto rounded-xl border border-hairlineStrong bg-white shadow-dropdown z-[100] animate-rise"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-hairline sticky top-0 bg-white">
              <h3 className="text-[14.5px] font-bold text-[#1e293b] font-sans flex items-center gap-2">
                <Info size={16} strokeWidth={1.9} className="text-[#2563eb]" />
                {PANEL_TITLES[openPanel]}
              </h3>
              <button
                type="button"
                onClick={() => setOpenPanel(null)}
                className="text-[#334155] hover:text-[#0c2d42] hover:bg-[#eaf4fb] rounded-md transition-colors p-1"
                aria-label="Close"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-4 text-[14px] text-[#1e293b] font-medium">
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

function Pill({ icon: Icon, label, active, onClick, statusDot }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${
        active
          ? 'bg-[#eaf4fb] text-[#0c2d42] border-[#cde5f5]'
          : 'bg-white text-[#1e293b] border-[#cbd9ea] hover:bg-[#f2f7fd]'
      }`}
    >
      {statusDot ? (
        <span className={`w-2 h-2 rounded-full ${statusDot === 'active' ? 'bg-[#10b981]' : 'bg-[#f59e0b]'}`} />
      ) : (
        <Icon size={14} strokeWidth={1.9} className="text-[#2563eb]" />
      )}
      <span>{label}</span>
      <ChevronDown size={12} strokeWidth={1.6} className={`text-dim transition-transform ${active ? 'rotate-180' : ''}`} />
    </button>
  );
}

function OriginsPanel({ origins, originInfo, originRoutes }) {
  if (!origins.length) return <p className="text-[13.5px] font-medium text-[#334155] leading-relaxed">No origin data available.</p>;
  return (
    <div className="space-y-2">
      {origins.map((key) => {
        const info = originInfo[key] || {};
        return (
          <div key={key} className="p-3 rounded-lg bg-[#f6f9fd] border border-[#d3deec] flex justify-between items-center">
            <div>
              <span className="font-bold text-[#1e293b] text-[14.5px]">{key}</span>
              <span className="text-[#334155] font-medium text-[13.5px] block">{info.country || key} · {info.vessel || 'Bulk Vessel'}</span>
            </div>
            <span className="font-mono font-semibold text-[#1e293b] bg-white px-2.5 py-0.5 rounded text-[13.5px] border border-[#c4d3e6]">
              {originRoutes[key] || 'Route'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function PortsPanel({ destinations, portInfo }) {
  if (!destinations.length) return <p className="text-[13.5px] font-medium text-[#334155] leading-relaxed">No port data available.</p>;
  return (
    <div className="space-y-2">
      {destinations.map((p) => {
        const spec = portInfo[p] || {};
        return (
          <div key={p} className="p-3 rounded-lg bg-[#f6f9fd] border border-[#d3deec] flex justify-between items-center">
            <div>
              <span className="font-bold text-[#1e293b] text-[14.5px]">{p}</span>
              <span className="text-[#334155] font-medium text-[13.5px] block">Draft limit: <strong className="text-[#1e293b] font-bold">{spec.draft || '11.0m'}</strong></span>
            </div>
            <span className="text-[13.5px] font-mono font-semibold text-[#1e293b]">
              {spec.max_vessels_at_port || spec.berth_count || 8} berths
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
        <div key={name} className="p-3 rounded-lg bg-[#f6f9fd] border border-[#d3deec] flex justify-between items-center">
          <div>
            <span className="font-bold text-[#1e293b] text-[14.5px]">{name}</span>
            <span className="text-[#334155] font-medium text-[13.5px] block">Draft: {s.draft}m · LOA: {s.loa || 220}m</span>
          </div>
          <span className="font-mono font-semibold text-[#1e293b] bg-white px-2.5 py-0.5 rounded text-[13.5px] border border-[#c4d3e6] tabular-nums">
            {s.capacity ? s.capacity.toLocaleString() : '80,000'} MT
          </span>
        </div>
      ))}
    </div>
  );
}

function ModelsPanel({ modelsReady }) {
  return (
    <div className="space-y-2.5 text-[14px] text-[#1e293b]">
      <div className="p-3 rounded-lg bg-[#f6f9fd] border border-[#d3deec]">
        <div className="flex items-center justify-between mb-1">
          <span className="font-bold text-[#1e293b] text-[14.5px]">Ensemble forecaster</span>
          <span className="text-[13px] font-mono font-semibold px-2 py-0.5 rounded bg-white border border-[#c4d3e6] text-[#1e293b]">
            {modelsReady ? 'Trained & ready' : 'Initializing'}
          </span>
        </div>
        <p className="text-[13.5px] font-medium text-[#334155] leading-relaxed">
          Combines Gradient Boosting (40%), Random Forest (40%), and Ridge Linear Regression (20%) with zero target leakage.
        </p>
      </div>

      <div className="p-3 rounded-lg bg-[#f6f9fd] border border-[#d3deec]">
        <span className="font-bold text-[#1e293b] text-[14.5px] block mb-1">Uncertainty calibration</span>
        <p className="text-[13.5px] font-medium text-[#334155] leading-relaxed">
          Interval width is calibrated on one holdout slice; the hit-rate is measured on a later, disjoint slice (small sample, indicative).
        </p>
      </div>
    </div>
  );
}
