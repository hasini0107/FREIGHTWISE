import React from 'react';
import { Ship, Gauge, Clock, MapPin, ChevronRight } from 'lucide-react';

/**
 * Floating glassmorphism vessel panel for the Global View map.
 *
 * Dynamic data interface — never hardcoded. Every field is read from the
 * `vessel` prop and falls back to a clearly-safe placeholder ('--') when
 * the value isn't available yet, so a missing/loading field can never
 * break this panel or the map behind it. Fields that this app's backend
 * doesn't currently expose (e.g. vessel name/IMO — there is no AIS feed)
 * are labelled "Illustrative" rather than presented as if they were a
 * live feed, the same convention RouteMap/HeroGlobe already use
 * elsewhere in this app for demo/illustrative data.
 */
export default function VesselInfoCard({ vessel = {}, className = '' }) {
  const {
    vesselName,
    imo,
    vesselClass,
    status,
    speed,
    eta,
    destination,
    isLive = false,
  } = vessel;

  const statusTone = status === 'In Transit'
    ? 'text-sky-400'
    : status === 'At Anchor'
      ? 'text-amber-400'
      : status === 'Delayed'
        ? 'text-rose-400'
        : 'text-mist';

  return (
    <div
      className={`w-72 sm:w-80 rounded-xl border border-hairline bg-[#131722]/90 backdrop-blur-xl overflow-hidden ${className}`}
    >
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <div className="w-11 h-11 rounded-xl bg-[#1b212f] border border-hairline flex items-center justify-center text-sky-400 shrink-0">
          <Ship size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-frost truncate">{vesselName || 'Vessel unavailable'}</h3>
            <ChevronRight size={14} className="text-mist shrink-0" />
          </div>
          <p className="text-[11px] text-mist truncate">
            IMO {imo || '--'}{vesselClass ? ` · ${vesselClass}` : ''}
          </p>
        </div>
      </div>

      <div className="px-4 pb-3 flex items-center gap-2">
        <span className={`w-1.5 h-1.5 rounded-full ${status ? 'bg-current' : 'bg-mist'} ${statusTone}`} />
        <span className={`text-xs font-medium ${statusTone}`}>{status || 'Status unavailable'}</span>
        {!isLive && (
          <span className="ml-auto text-[9px] tracking-wide uppercase text-mist/70 border border-hairline rounded-full px-1.5 py-0.5">
            Illustrative
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-px bg-hairline border-t border-hairline">
        <Metric icon={Gauge} label="Speed" value={speed || '--'} />
        <Metric icon={Clock} label="ETA" value={eta || '--'} />
        <Metric icon={MapPin} label="Destination" value={destination || '--'} />
      </div>
    </div>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div className="bg-panel/70 px-3 py-2.5">
      <div className="flex items-center gap-1 text-[10px] text-mist mb-1">
        <Icon size={11} />
        <span className="uppercase tracking-wide">{label}</span>
      </div>
      <div className="text-xs font-semibold font-mono text-frost truncate">{value}</div>
    </div>
  );
}
