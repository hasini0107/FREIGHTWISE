import React from 'react';
import { Ship, Gauge, Clock, MapPin, ChevronRight } from 'lucide-react';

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

  return (
    <div
      className={`w-72 sm:w-80 rounded-xl border border-hairline bg-white shadow-card overflow-hidden ${className}`}
    >
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <div className="w-10 h-10 rounded-lg bg-raised border border-hairline flex items-center justify-center text-frost shrink-0">
          <Ship size={18} strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-frost truncate">{vesselName || 'Vessel unavailable'}</h3>
            <ChevronRight size={14} strokeWidth={1.5} className="text-dim shrink-0" />
          </div>
          <p className="text-[12.5px] text-mist truncate font-mono">
            IMO {imo || '--'}{vesselClass ? ` · ${vesselClass}` : ''}
          </p>
        </div>
      </div>

      <div className="px-4 pb-3 flex items-center gap-2">
        <span className={`w-1.5 h-1.5 rounded-full ${status ? 'bg-frost' : 'bg-dim'}`} />
        <span className="text-xs font-medium text-frost">{status || 'Status unavailable'}</span>
        {!isLive && (
          <span className="ml-auto text-[12px] text-dim border border-hairline rounded-md bg-raised px-1.5 py-0.5 font-mono">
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
    <div className="bg-white px-3 py-2.5">
      <div className="flex items-center gap-1 text-[12.5px] text-dim mb-1">
        <Icon size={12} strokeWidth={1.5} />
        <span>{label}</span>
      </div>
      <div className="text-xs font-semibold font-mono text-frost truncate tabular-nums">{value}</div>
    </div>
  );
}
