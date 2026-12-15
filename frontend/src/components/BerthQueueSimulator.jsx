import React, { useState } from 'react';
import { Anchor, Ship, CheckCircle2 } from 'lucide-react';

const PORT_QUEUES = [
  {
    name: 'Paradip Port',
    berthsTotal: 16,
    berthsOccupied: 14,
    anchorageQueue: 4,
    avgWaitDays: 1.8,
    status: 'Moderate',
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
    status: 'Fluid',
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
    status: 'Rapid berthing',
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
    status: 'Moderate',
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
    status: 'Congested (tidal)',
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
    status: 'Fluid',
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
    status: 'Fluid',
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
    <div className="bg-white border border-hairline rounded-xl p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-raised text-frost flex items-center justify-center border border-hairline">
              <Anchor size={15} strokeWidth={1.5} />
            </span>
            <h4 className="text-sm font-semibold text-frost">East Coast India berth queue &amp; congestion monitor</h4>
          </div>
          <p className="text-xs text-mist mt-1">
            Anchorage wait times, berth occupancy levels, and turnaround rates across major bulk terminals
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2 py-0.5 rounded-md border border-hairline bg-raised text-mist">
            Modelled snapshot
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {PORT_QUEUES.map((p) => {
          const isSelected = selectedPort === p.name;
          const isHighQueue = p.anchorageQueue >= 5;
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => setSelectedPort(p.name)}
              className={`p-2.5 rounded-xl border text-left transition-colors ${
                isSelected
                  ? 'border-[#0c2d42] bg-[#eaf4fb] text-frost ring-1 ring-[#0c2d42]/15'
                  : 'border-hairline bg-[#f8fafc] hover:bg-[#f1f5f9] text-frost'
              }`}
            >
              <div className="text-xs font-semibold truncate">{p.name}</div>
              <div className="flex items-center justify-between mt-1.5 text-[12.5px] font-mono">
                <span className="text-dim">{p.avgWaitDays}d wait</span>
                <span className={`font-semibold tabular-nums ${isHighQueue ? 'text-[#b91c1c]' : 'text-frost'}`}>
                  {p.anchorageQueue} {p.anchorageQueue === 1 ? 'ship' : 'ships'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 bg-[#f8fafc] p-4 rounded-xl border border-hairline">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-mist font-semibold">Berth occupancy</span>
            <span className={`text-[12.5px] font-mono font-medium px-2.5 py-0.5 rounded-full border ${
              activePort.status.includes('Congested') || occupancyPct > 90
                ? 'bg-[#fee2e2] text-[#b91c1c] border-[#fecaca]'
                : activePort.status === 'Moderate' || occupancyPct >= 80
                  ? 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]'
                  : 'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]'
            }`}>
              {activePort.status}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-frost tabular-nums">{occupancyPct}%</span>
            <span className="text-xs text-dim">
              ({activePort.berthsOccupied} of {activePort.berthsTotal} berths occupied)
            </span>
          </div>

          <div className="w-full bg-[#e2e8f0] rounded-full h-2 overflow-hidden">
            <div
              className="h-full bg-[#0c2d42] rounded-full transition-[width] duration-300"
              style={{ width: `${occupancyPct}%` }}
            />
          </div>

          <p className="text-xs text-dim">{activePort.handlingCapacity}</p>
        </div>

        <div className="space-y-3 lg:border-l lg:border-hairline lg:pl-4">
          <div className="text-xs text-mist font-semibold">Pre-berthing anchorage queue</div>
          <div className="flex items-baseline gap-4">
            <div>
              <span className="text-2xl font-mono font-semibold text-frost tabular-nums">{activePort.anchorageQueue}</span>
              <span className="text-[12.5px] text-dim block font-mono">Vessels waiting</span>
            </div>
            <div className="border-l border-hairline pl-4">
              <span className="text-2xl font-mono font-semibold text-frost tabular-nums">{activePort.avgWaitDays}d</span>
              <span className="text-[12.5px] text-dim block font-mono">Avg turnaround wait</span>
            </div>
          </div>

          <div className="text-xs text-dim flex items-center justify-between font-mono">
            <span>Recent vessel cycle:</span>
            <span className="text-frost font-medium tabular-nums">{activePort.recentTurnaroundHours} hrs</span>
          </div>
          <div className={`text-xs font-mono font-medium ${
            activePort.congestionTrend.includes('delayed') ? 'text-[#b91c1c]' : 'text-[#0f766e]'
          }`}>
            {activePort.congestionTrend}
          </div>
        </div>

        <div className="space-y-2 lg:border-l lg:border-hairline lg:pl-4">
          <div className="text-xs text-mist font-medium flex items-center justify-between">
            <span>Anchorage queue roster</span>
            <span className="text-xs text-dim font-mono tabular-nums">{activePort.vesselsInQueue.length} listed</span>
          </div>

          {activePort.vesselsInQueue.length === 0 ? (
            <div className="text-xs text-frost bg-white p-2.5 rounded-lg border border-hairline flex items-center gap-2">
              <CheckCircle2 size={14} strokeWidth={1.5} className="text-mist shrink-0" />
              <span>Zero anchorage wait. Immediate berthing available on pilot boarding.</span>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              {activePort.vesselsInQueue.map((v, i) => (
                <div key={i} className="text-xs bg-white p-1.5 rounded-md border border-hairline flex items-center justify-between">
                  <span className="text-frost flex items-center gap-1.5">
                    <Ship size={12} strokeWidth={1.5} className="text-dim shrink-0" />
                    {v}
                  </span>
                  <span className="text-[12.5px] font-mono text-dim tabular-nums">Queue #{i + 1}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
