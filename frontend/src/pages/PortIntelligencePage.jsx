import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Anchor, Ship } from 'lucide-react';
import { formatDraftDisplay, formatCapacityDisplay } from '../utils/normalize.js';
import CargoStowageCalculator from '../components/CargoStowageCalculator.jsx';
import BerthQueueSimulator from '../components/BerthQueueSimulator.jsx';
import OceanPageBanner from '../components/OceanPageBanner.jsx';

export default function PortIntelligencePage({ apiBase, originPorts, destinationPorts }) {
  const origins = Object.entries(originPorts || {});
  const destinations = Object.entries(destinationPorts || {});
  const [availability, setAvailability] = useState({});

  useEffect(() => {
    let cancelled = false;
    const destNames = Object.keys(destinationPorts || {});
    if (!destNames.length) return undefined;
    (async () => {
      const results = await Promise.allSettled(
        destNames.map((name) => axios.get(`${apiBase}/api/port-availability`, { params: { port: name }, timeout: 7000 })),
      );
      if (cancelled) return;
      const next = {};
      results.forEach((r, i) => {
        if (r.status === 'fulfilled' && r.value?.data && !r.value.data.error) next[destNames[i]] = r.value.data;
      });
      setAvailability(next);
    })();
    return () => { cancelled = true; };
  }, [apiBase, destinationPorts]);

  return (
    <div className="space-y-6 animate-rise">
      <OceanPageBanner
        icon={Anchor}
        tone="teal"
        eyebrow="Coastal bathymetry & tidal windows"
        title="East Coast India Port Intelligence"
        subtitle="Under-keel clearance limits, river lock restrictions, offshore STS lightering at Sagar-Sandheads, and M/M/c berth queue estimates."
        meta={`${destinations.length || 7} discharge ports`}
      />

      {/* Real-time Berth Queue & Congestion Simulator */}
      <BerthQueueSimulator />

      {/* Naval Cargo Stowage & Clearance Calculator */}
      <CargoStowageCalculator />

      {/* East Coast India Destination Ports */}
      <Section
        title="East Coast India — discharge ports"
        subtitle="Draft constraints, lock gate conditions, and discharge capacity from the chartering engine"
        icon={Anchor}
        entries={destinations}
        fields={(name, specs) => [
          { label: 'Max draft', value: formatDraftDisplay(specs.draft) },
          { label: 'Discharge capacity', value: formatCapacityDisplay(specs.capacity) },
          { label: 'Berths / vessels at port', value: specs.max_vessels_at_port ? `${specs.max_vessels_at_port} vessels` : 'N/A' },
        ]}
        availability={availability}
      />

      {/* Origin Countries */}
      <Section
        title="International origin hubs"
        subtitle="Bulk commodity export ports and regional loading corridors"
        icon={Ship}
        entries={origins}
        fields={(name, specs) => [
          { label: 'Loading port', value: specs.port || 'N/A' },
          { label: 'Region', value: specs.region || 'N/A' },
        ]}
      />
    </div>
  );
}

function Section({ title, subtitle, icon: Icon, entries, fields, availability }) {
  return (
    <div className="bg-white border border-hairline rounded-xl p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-frost">{title}</h3>
          <p className="text-xs text-mist mt-0.5">{subtitle}</p>
        </div>
        <span className="text-[12.5px] font-mono px-2.5 py-1 rounded-md border border-hairline bg-[#f8fafc] text-dim tabular-nums">
          {entries.length} {availability ? 'active terminals' : 'global hubs'}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {entries.length === 0 && (
          <p className="text-sm text-mist">Loading port data…</p>
        )}
        {entries.map(([name, specs]) => {
          const portAvail = availability ? availability[name] : null;
          const totalBerths = portAvail?.berths_total ?? specs.max_vessels_at_port;
          const occupiedBerths = portAvail?.berths_occupied ?? 0;
          const freeBerths = totalBerths != null ? Math.max(0, totalBerths - occupiedBerths) : null;
          const waitDays = portAvail?.estimated_waiting_days;
          const isElevatedWait = waitDays != null && Number(waitDays) >= 0.5;
          return (
            <div key={name} className="bg-[#f8fafc] border border-hairline rounded-xl p-4 hover:border-hairlineStrong transition-colors">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-white border border-hairline flex items-center justify-center text-[#0c2d42] shrink-0">
                    <Icon size={15} strokeWidth={1.6} />
                  </span>
                  <h4 className="font-semibold text-frost text-sm truncate">{name}</h4>
                </div>
                {availability && waitDays != null && (
                  <span className={`text-[12.5px] font-mono font-medium px-2.5 py-0.5 rounded-full border shrink-0 tabular-nums ${
                    isElevatedWait
                      ? 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]'
                      : 'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]'
                  }`}>
                    {waitDays}d wait
                  </span>
                )}
              </div>
              <div className="space-y-1.5 text-xs text-mist">
                {fields(name, specs).map((f) => (
                  <div key={f.label} className="flex justify-between">
                    <span className="text-dim">{f.label}</span>
                    <span className="text-frost font-mono tabular-nums">{f.value}</span>
                  </div>
                ))}
              </div>
              {availability && (
                <div className="mt-3 pt-3 border-t border-hairline">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-dim">Modelled berths</span>
                    {portAvail && freeBerths != null ? (
                      <span className="font-mono font-semibold text-frost tabular-nums">
                        {freeBerths} / {totalBerths} free
                      </span>
                    ) : (
                      <span className="text-dim font-mono">Estimating…</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
