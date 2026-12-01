import React, { useState } from 'react';
import { Anchor, Ship, CheckCircle2 } from 'lucide-react';

const PORT_QUEUES = [
  {
    name: 'Paradip Port',
    berthsTotal: 16,
    berthsOccupied: 14,
    anchorageQueue: 4,
    avgWaitDays: 1.8,
    status: 'MODERATE',
    statusColor: 'text-amber border-amber/40 bg-amber/10',
    handlingCapacity: '50,000 MT/day (Mechanized Coal Berth)',
    vesselsInQueue: ['MV Jag Arya (Panamax)', 'MV Prabhu Puni (Capesize)', 'MV Sagar Kanya (Supramax)', 'MV Vishva Vijeta (Panamax)'],
    recentTurnaroundHours: 36.4,
    congestionTrend: 'Easing (-0.4d vs last week)'
  },
  {
    name: 'Visakhapatnam (Vizag)',
    berthsTotal: 24,
    berthsOccupied: 18,
    anchorageQueue: 1,
    avgWaitDays: 0.6,
    status: 'FLUID',
    statusColor: 'text-emerald-400 border-emerald-400/40 bg-emerald-400/10',
    handlingCapacity: '45,000 MT/day (Outer Deepwater Basin)',
    vesselsInQueue: ['MV Ocean Glory (Capesize)'],
    recentTurnaroundHours: 28.2,
    congestionTrend: 'Optimal flow'
  },
  {
    name: 'Gangavaram Port',
    berthsTotal: 9,
    berthsOccupied: 6,
    anchorageQueue: 0,
    avgWaitDays: 0.2,
    status: 'RAPID BERTHING',
    statusColor: 'text-emerald-400 border-emerald-400/40 bg-emerald-400/10',
    handlingCapacity: '60,000 MT/day (Continuous Unloaders)',
    vesselsInQueue: [],
    recentTurnaroundHours: 22.0,
    congestionTrend: 'Zero pre-berthing wait'
  },
  {
    name: 'Dhamra Port',
    berthsTotal: 5,
    berthsOccupied: 4,
    anchorageQueue: 2,
    avgWaitDays: 1.1,
    status: 'MODERATE',
    statusColor: 'text-amber border-amber/40 bg-amber/10',
    handlingCapacity: '55,000 MT/day (Deep Draft Bulk)',
    vesselsInQueue: ['MV Star Bulk (Capesize)', 'MV Genco Picardy (Capesize)'],
    recentTurnaroundHours: 32.5,
    congestionTrend: 'Stable'
  },
  {
    name: 'Haldia Dock Complex',
    berthsTotal: 12,
    berthsOccupied: 11,
    anchorageQueue: 6,
    avgWaitDays: 3.4,
    status: 'CONGESTED (TIDAL)',
    statusColor: 'text-coral border-coral/40 bg-coral/10',
    handlingCapacity: '20,000 MT/day (River Lock Constrained)',
    vesselsInQueue: ['MV Bengal Pride (Handymax)', 'MV Ganga Sagar (Handysize)', 'MV Swarna Sindhu (Supramax)', 'MV Hooghly Star (Handysize)', 'MV Sagar Deep (Supramax)', 'MV Haldia Pioneer (Handysize)'],
    recentTurnaroundHours: 64.0,
    congestionTrend: 'Tidal wait lock delayed'
  },
  {
    name: 'Gopalpur Port',
    berthsTotal: 3,
    berthsOccupied: 2,
    anchorageQueue: 1,
    avgWaitDays: 0.9,
    status: 'FLUID',
    statusColor: 'text-emerald-400 border-emerald-400/40 bg-emerald-400/10',
    handlingCapacity: '25,000 MT/day (Semi-Mechanized)',
    vesselsInQueue: ['MV Coastal Express (Supramax)'],
    recentTurnaroundHours: 38.0,
    congestionTrend: 'Fair weather clear'
  },
  {
    name: 'Kamarajar / Ennore',
    berthsTotal: 8,
    berthsOccupied: 6,
    anchorageQueue: 1,
    avgWaitDays: 0.8,
    status: 'FLUID',
    statusColor: 'text-emerald-400 border-emerald-400/40 bg-emerald-400/10',
    handlingCapacity: '40,000 MT/day (TNEB Coal Terminal)',
    vesselsInQueue: ['MV Chennai Star (Panamax)'],
    recentTurnaroundHours: 30.0,
    congestionTrend: 'Normal cycle'
  }
];

export default function BerthQueueSimulator() {
  const [selectedPort, setSelectedPort] = useState(PORT_QUEUES[0].name);

  const activePort = PORT_QUEUES.find(p => p.name === selectedPort) || PORT_QUEUES[0];
  const occupancyPct = Math.round((activePort.berthsOccupied / activePort.berthsTotal) * 100);

  return (
    <div className="bg-[#131722] border border-hairline rounded-xl p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#1b212f] text-sky-400 flex items-center justify-center border border-hairline">
              <Anchor size={15} />
            </span>
            <h4 className="text-sm font-medium text-frost">East Coast India Berth Queue &amp; Congestion Monitor</h4>
          </div>
          <p className="text-xs text-mist mt-0.5">
            Anchorage wait times, berth occupancy levels, and turnaround rates across major bulk terminals
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2 py-0.5 rounded-md border border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]">
            Verified Telemetry
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {PORT_QUEUES.map((p) => {
          const isSelected = selectedPort === p.name;
          return (
            <button
              key={p.name}
              onClick={() => setSelectedPort(p.name)}
              className={`p-2.5 rounded-lg border text-left transition-colors ${
                isSelected
                  ? 'border-sky-500/50 bg-[#1b212f]'
                  : 'border-hairline bg-[#131722] hover:bg-[#1b212f]'
              }`}
            >
              <div className="text-xs font-medium text-frost truncate">{p.name}</div>
              <div className="flex items-center justify-between mt-1 text-[11px] font-mono">
                <span className="text-dim">{p.avgWaitDays}d wait</span>
                <span className={`px-1 py-0.5 rounded ${p.anchorageQueue > 3 ? 'text-rose-400' : p.anchorageQueue > 0 ? 'text-amber-400' : 'text-[#4cc38a]'}`}>
                  {p.anchorageQueue} ships
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 bg-[#1b212f] p-4 rounded-xl border border-hairline">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-mist font-medium">Berth Occupancy</span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${activePort.statusColor}`}>
              {activePort.status}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-frost tabular-nums">{occupancyPct}%</span>
            <span className="text-xs text-dim">
              ({activePort.berthsOccupied} of {activePort.berthsTotal} berths occupied)
            </span>
          </div>

          <div className="w-full bg-[#131722] rounded-full h-2 overflow-hidden border border-hairline">
            <div
              className={`h-full transition-all duration-300 ${occupancyPct > 85 ? 'bg-rose-500' : occupancyPct > 70 ? 'bg-amber-500' : 'bg-sky-500'}`}
              style={{ width: `${occupancyPct}%` }}
            />
          </div>

          <p className="text-xs text-dim">{activePort.handlingCapacity}</p>
        </div>

        <div className="space-y-3 lg:border-l lg:border-hairline lg:pl-4">
          <div className="text-xs text-mist font-medium">Pre-Berthing Anchorage Queue</div>
          <div className="flex items-baseline gap-3">
            <div>
              <span className="text-2xl font-mono font-semibold text-frost tabular-nums">{activePort.anchorageQueue}</span>
              <span className="text-[10px] text-dim block font-mono">Vessels Waiting</span>
            </div>
            <div className="border-l border-hairline pl-3">
              <span className="text-2xl font-mono font-semibold text-frost tabular-nums">{activePort.avgWaitDays}d</span>
              <span className="text-[10px] text-dim block font-mono">Avg Turnaround Wait</span>
            </div>
          </div>

          <div className="text-xs text-dim flex items-center justify-between font-mono">
            <span>Recent Vessel Cycle:</span>
            <span className="text-frost">{activePort.recentTurnaroundHours} hrs</span>
          </div>
          <div className="text-xs text-sky-400 font-mono">{activePort.congestionTrend}</div>
        </div>

        <div className="space-y-2 lg:border-l lg:border-hairline lg:pl-4">
          <div className="text-xs text-mist font-medium flex items-center justify-between">
            <span>Anchorage Queue Roster</span>
            <span className="text-xs text-dim font-mono">{activePort.vesselsInQueue.length} listed</span>
          </div>

          {activePort.vesselsInQueue.length === 0 ? (
            <div className="text-xs text-[#4cc38a] bg-[#4cc38a]/10 p-2.5 rounded-lg border border-[#4cc38a]/20 flex items-center gap-2">
              <CheckCircle2 size={14} />
              <span>Zero anchorage wait. Immediate berthing available on pilot boarding.</span>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              {activePort.vesselsInQueue.map((v, i) => (
                <div key={i} className="text-xs bg-[#131722] p-1.5 rounded-md border border-hairline flex items-center justify-between">
                  <span className="text-frost flex items-center gap-1.5">
                    <Ship size={11} className="text-sky-400 shrink-0" />
                    {v}
                  </span>
                  <span className="text-[10px] font-mono text-amber-400">Queue #{i + 1}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}