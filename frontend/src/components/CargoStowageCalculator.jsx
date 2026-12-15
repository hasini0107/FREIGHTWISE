import React, { useState } from 'react';
import { Ruler, Waves, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import SPEC_DOC from '../data/portSpecs.json';

const OPERATIONAL_EXTRAS = {
  Paradip: { channelWidth: 190, dischargeRateMtDay: 50000, tidalWindow: 'Tidal assistance required above 10.0m draft', type: 'Major Port' },
  Visakhapatnam: { channelWidth: 200, dischargeRateMtDay: 45000, tidalWindow: 'Inner harbour / outer deepwater berths', type: 'Major Port' },
  Gangavaram: { channelWidth: 260, dischargeRateMtDay: 60000, tidalWindow: 'All-weather deepwater basin (24/7)', type: 'Deepwater Port' },
  Dhamra: { channelWidth: 250, dischargeRateMtDay: 55000, tidalWindow: 'High-tide window for deep-draft arrivals', type: 'Private Port' },
  Haldia: { channelWidth: 100, dischargeRateMtDay: 20000, tidalWindow: 'Tidal lock gate restricted (high tide only)', type: 'Riverine Lock Port' },
  Gopalpur: { channelWidth: 140, dischargeRateMtDay: 25000, tidalWindow: 'Fair-weather semi-enclosed harbour', type: 'Private Port' },
  'Sagar-Sandheads': { channelWidth: null, dischargeRateMtDay: 30000, tidalWindow: 'Deepwater STS lightering anchorage', type: 'Anchorage' },
};

const VESSEL_EXTRAS = {
  Capesize: { airDraft: 48.0, tpcm: 110 },
  Panamax: { airDraft: 42.0, tpcm: 65 },
  Supramax: { airDraft: 38.0, tpcm: 55 },
  Handysize: { airDraft: 32.0, tpcm: 40 },
};

const PORT_DIMENSIONS = Object.fromEntries(
  Object.entries(SPEC_DOC.ports).map(([name, spec]) => [
    name,
    {
      berthLoa: spec.max_loa,
      channelDraft: spec.draft,
      maxBeam: spec.max_beam,
      ...(OPERATIONAL_EXTRAS[name] || { channelWidth: null, dischargeRateMtDay: 30000, tidalWindow: 'n/a', type: 'Port' }),
    },
  ]),
);

const VESSEL_SPECS = Object.fromEntries(
  Object.entries(SPEC_DOC.vessel_classes).map(([name, spec]) => [
    name,
    {
      loa: spec.loa,
      beam: spec.beam,
      draft: spec.draft,
      defaultDwt: spec.dwt,
      maxCargo: spec.capacity,
      ...(VESSEL_EXTRAS[name] || { airDraft: 0, tpcm: 60 }),
    },
  ]),
);

export default function CargoStowageCalculator() {
  const [selectedPort, setSelectedPort] = useState('Paradip');
  const [selectedVessel, setSelectedVessel] = useState('Capesize');
  const [cargoTons, setCargoTons] = useState(120000);

  const port = PORT_DIMENSIONS[selectedPort] || PORT_DIMENSIONS.Paradip;
  const vessel = VESSEL_SPECS[selectedVessel] || VESSEL_SPECS.Capesize;

  const ballastDraft = vessel.draft * 0.45;
  const immersionMeters = (cargoTons / (vessel.maxCargo || 1)) * (vessel.draft - ballastDraft);
  const actualDraft = Math.min(vessel.draft, +(ballastDraft + immersionMeters).toFixed(2));

  const ukc = +(port.channelDraft - actualDraft).toFixed(2);
  const ukcMargin = SPEC_DOC.ukc_margin_m;
  const isDraftOk = ukc >= ukcMargin;

  const draftExcess = +(actualDraft - (port.channelDraft - ukcMargin)).toFixed(2);
  const lighteringTonsNeeded = draftExcess > 0 ? Math.ceil(draftExcess * 100 * (vessel.tpcm || 60)) : 0;

  const loaClearance = +(port.berthLoa - vessel.loa).toFixed(1);
  const isLoaOk = loaClearance >= 15.0;

  const beamClearance = +(port.maxBeam - vessel.beam).toFixed(1);
  const isBeamOk = beamClearance >= 2.0;

  const turnaroundDays = +(cargoTons / port.dischargeRateMtDay).toFixed(1);
  const turnaroundHours = Math.round(turnaroundDays * 24);

  return (
    <div className="bg-white border border-hairline rounded-xl p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-raised text-frost flex items-center justify-center border border-hairline">
              <Ruler size={15} strokeWidth={1.5} />
            </span>
            <h4 className="text-sm font-semibold text-frost">Vessel stowage &amp; dimensional clearance calculator</h4>
          </div>
          <p className="text-xs text-mist mt-1">
            Automated check of LOA, beam, laden draft vs UKC, and Sagar-Sandheads lightering requirement
          </p>
        </div>

        <span className="text-xs font-mono px-2 py-0.5 rounded-md border border-hairline bg-raised text-dim">
          Naval architecture
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#fafafa] p-3.5 rounded-lg border border-hairline">
        <div>
          <label className="text-xs font-medium text-mist mb-1 block">Discharge port</label>
          <select
            value={selectedPort}
            onChange={(e) => setSelectedPort(e.target.value)}
            className="w-full bg-white border border-hairlineStrong rounded-lg px-2.5 py-1.5 text-xs text-frost focus:outline-none focus:ring-1 focus:ring-neutral-500"
          >
            {Object.keys(PORT_DIMENSIONS).map(p => <option key={p} value={p}>{p} ({PORT_DIMENSIONS[p].type})</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-mist mb-1 block">Vessel class</label>
          <select
            value={selectedVessel}
            onChange={(e) => {
              setSelectedVessel(e.target.value);
              setCargoTons(Math.min(cargoTons, VESSEL_SPECS[e.target.value].maxCargo));
            }}
            className="w-full bg-white border border-hairlineStrong rounded-lg px-2.5 py-1.5 text-xs text-frost focus:outline-none focus:ring-1 focus:ring-neutral-500"
          >
            {Object.keys(VESSEL_SPECS).map(v => <option key={v} value={v}>{v} (Max {VESSEL_SPECS[v].maxCargo.toLocaleString()} MT)</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-mist mb-1 block">Cargo quantity (MT)</label>
          <input
            type="number"
            value={cargoTons}
            onChange={(e) => setCargoTons(Math.max(1000, parseInt(e.target.value, 10) || 0))}
            className="w-full bg-white border border-hairlineStrong rounded-lg px-2.5 py-1.5 text-xs text-frost font-mono focus:outline-none focus:ring-1 focus:ring-neutral-500"
            step={5000}
            max={vessel.maxCargo}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-hairline bg-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
              <span className="text-mist font-medium">LOA clearance</span>
              <span className={`text-[12px] font-mono font-semibold px-2 py-0.5 rounded-full border ${isLoaOk ? 'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]' : 'bg-[#b91c1c] text-white border-[#b91c1c]'}`}>
                {isLoaOk ? 'Clear' : 'Exceeds berth'}
              </span>
            </div>
            <div className={`text-lg font-mono font-semibold tabular-nums ${isLoaOk ? 'text-frost' : 'text-[#b91c1c]'}`}>
              {loaClearance > 0 ? `+${loaClearance}m` : `${loaClearance}m`}
            </div>
            <p className="text-[12.5px] text-dim mt-1">
              Ship LOA {vessel.loa}m vs berth {port.berthLoa}m
            </p>
          </div>
          <div className="text-[12.5px] font-mono text-mist mt-2">
            {loaClearance > 0 ? 'Safe bollard span' : 'Berth extension required'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-hairline bg-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
              <span className="text-mist font-medium">Beam &amp; basin width</span>
              <span className={`text-[12px] font-mono font-semibold px-2 py-0.5 rounded-full border ${isBeamOk ? 'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]' : 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]'}`}>
                {isBeamOk ? 'Pass' : 'Restricted'}
              </span>
            </div>
            <div className={`text-lg font-mono font-semibold tabular-nums ${isBeamOk ? 'text-frost' : 'text-[#9a3412]'}`}>
              {beamClearance > 0 ? `+${beamClearance}m` : `${beamClearance}m`}
            </div>
            <p className="text-[12.5px] text-dim mt-1">
              Ship beam {vessel.beam}m vs max {port.maxBeam}m
            </p>
          </div>
          <div className="text-[12.5px] font-mono text-mist mt-2">
            Channel: {port.channelWidth ? `${port.channelWidth}m fairway` : 'open anchorage'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-hairline bg-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
              <span className="text-mist font-medium">Under keel clearance</span>
              <span className={`text-[12px] font-mono font-semibold px-2 py-0.5 rounded-full border ${isDraftOk ? 'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]' : 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]'}`}>
                {isDraftOk ? 'Sufficient UKC' : 'Lightering needed'}
              </span>
            </div>
            <div className={`text-lg font-mono font-semibold tabular-nums mt-1 ${isDraftOk ? 'text-frost' : 'text-frost'}`}>
              {ukc > 0 ? `+${ukc}m UKC` : `${ukc}m deficit`}
            </div>
            <p className="text-[12.5px] text-dim mt-1">
              Laden draft {actualDraft}m vs permissible {port.channelDraft}m
            </p>
          </div>
          <div className="text-[12.5px] font-mono text-mist mt-2">
            Safety cushion: ≥ {ukcMargin.toFixed(1)}m
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-hairline bg-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-mist font-medium">Port turnaround</span>
              <Clock size={13} strokeWidth={1.5} className="text-dim" />
            </div>
            <div className="text-lg font-mono font-semibold text-frost tabular-nums">
              {turnaroundDays} days
            </div>
            <p className="text-[12.5px] text-dim mt-1">
              {turnaroundHours} operational discharge hours
            </p>
          </div>
          <div className="text-[12.5px] font-mono text-mist mt-2 tabular-nums">
            Rate: {port.dischargeRateMtDay.toLocaleString()} MT/day
          </div>
        </div>
      </div>

      <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
        lighteringTonsNeeded > 0 ? 'border-[#fed7aa] bg-[#fff7ed]' : 'border-[#a7f3d0] bg-[#ecfdf5]'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg bg-white border flex items-center justify-center shrink-0 ${
            lighteringTonsNeeded > 0 ? 'border-[#fed7aa] text-[#9a3412]' : 'border-[#a7f3d0] text-[#0f766e]'
          }`}>
            <Waves size={16} strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-xs font-semibold text-frost">
              Tidal &amp; operational advisory: {port.tidalWindow}
            </div>
            <p className="text-xs text-mist mt-0.5 flex items-start gap-1.5">
              {lighteringTonsNeeded > 0 ? (
                <>
                  <AlertTriangle size={14} strokeWidth={1.6} className="text-[#9a3412] shrink-0 mt-0.5" />
                  <span>
                    Draft exceeds port fairway depth. Pre-berthing STS lightering required at Sagar-Sandheads deep anchorage: transfer {lighteringTonsNeeded.toLocaleString()} MT onto daughter barges to achieve safe {ukcMargin.toFixed(1)}m UKC.
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} strokeWidth={1.6} className="text-[#0f766e] shrink-0 mt-0.5" />
                  <span>
                    Full vessel cargo parcel complies with port draft and berth limits. Direct berthing authorized without offshore lightering.
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {lighteringTonsNeeded > 0 && (
          <div className="text-xs font-mono bg-white border border-[#fed7aa] rounded-lg px-3 py-1.5 text-[#9a3412] text-right">
            <span className="text-[12px] text-dim block">Lightering target</span>
            <span className="font-semibold tabular-nums">{lighteringTonsNeeded.toLocaleString()} MT at Sandheads</span>
          </div>
        )}
      </div>
    </div>
  );
}
