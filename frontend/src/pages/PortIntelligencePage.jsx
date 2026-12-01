import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Anchor, Ship } from 'lucide-react';
import { formatDraftDisplay, formatCapacityDisplay } from '../utils/normalize.js';
import CargoStowageCalculator from '../components/CargoStowageCalculator.jsx';
import BerthQueueSimulator from '../components/BerthQueueSimulator.jsx';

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
      {/* Real-time Berth Queue & Congestion Simulator */}
      <BerthQueueSimulator />

      {/* Naval Cargo Stowage & Clearance Calculator */}
      <CargoStowageCalculator />

      {/* East Coast India Destination Ports */}
      <Section
        title="East Coast India — Destination Discharge Ports"
        subtitle="Draft constraints, lock gate conditions, and discharge capacity from chartering engine"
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
        title="International Origin Countries"
        subtitle="Bulk commodity export hubs and regional loading capacities"
        icon={Ship}
        entries={origins}
        fields={(name, specs) => [
          { label: 'Region', value: specs.region || 'N/A' },
          { label: 'Loading capacity', value: formatCapacityDisplay(specs.capacity) },
        ]}
      />
    </div>
  );
}

function Section({ title, subtitle, icon: Icon, entries, fields, availability }) {
  return (
    <div>
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-frost">{title}</h3>
        <p className="text-xs text-mist mt-0.5">{subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {entries.length === 0 && (
          <p className="text-sm text-mist">Loading port data…</p>
        )}
        {entries.map(([name, specs]) => {
          const portAvail = availability ? availability[name] : null;
          return (
            <div key={name} className="bg-[#131722] border border-hairline rounded-xl p-4 hover:border-hairlineStrong transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <span className="w-9 h-9 rounded-lg bg-[#1b212f] border border-hairline flex items-center justify-center text-sky-400 shrink-0"><Icon size={16} /></span>
                <h4 className="font-medium text-frost text-sm">{name}</h4>
              </div>
              <div className="space-y-1.5 text-xs text-mist">
                {fields(name, specs).map((f) => (
                  <div key={f.label} className="flex justify-between">
                    <span className="text-dim">{f.label}</span>
                    <span className="text-frost font-mono">{f.value}</span>
                  </div>
                ))}
              </div>
              {availability && (
                <div className="mt-3 pt-3 border-t border-hairline">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-dim">Model availability:</span>
                    {portAvail ? (
                      <span className={`font-mono font-medium ${portAvail.available_berths > 0 ? 'text-[#4cc38a]' : 'text-[#e5484d]'}`}>
                        {portAvail.available_berths} / {portAvail.max_berths} berths
                      </span>
                    ) : (
                      <span className="text-dim font-mono">predicting…</span>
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
