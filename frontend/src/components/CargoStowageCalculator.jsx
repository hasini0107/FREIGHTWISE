import React, { useState } from 'react';
import { Ruler, Waves, Clock } from 'lucide-react';
import SPEC_DOC from '../data/portSpecs.json';

// Physical limits (LOA / beam / draft / capacity) come from the single source of
// truth: backend/data/port_specs.json (copied to src/data/portSpecs.json by
// backend/scripts/sync_specs.py). Do NOT hard-code them here.
//
// OPERATIONAL_EXTRAS are illustrative UI-only values (no backend source yet):
// fairway width, discharge rate and tidal/operational advisory text.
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
  const ukcMargin = SPEC_DOC.ukc_margin_m; // same margin the backend engine subtracts from port draft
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
    <div className="bg-[#131722] border border-hairline rounded-xl p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#1b212f] text-sky-400 flex items-center justify-center border border-hairline">
              <Ruler size={15} />
            </span>
            <h4 className="text-sm font-medium text-frost">Vessel Stowage &amp; Dimensional Clearance Calculator</h4>
          </div>
          <p className="text-xs text-mist mt-0.5">
            Automated check of LOA, Beam, Laden Draft vs UKC, and Sagar-Sandheads lightering requirement
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono px-2 py-0.5 rounded-md border border-hairline bg-[#1b212f] text-dim">
            Naval Architecture
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#1b212f] p-3.5 rounded-lg border border-hairline">
        <div>
          <label className="text-xs font-medium text-dim mb-1 block">Discharge Port</label>
          <select
            value={selectedPort}
            onChange={(e) => setSelectedPort(e.target.value)}
            className="w-full bg-[#131722] border border-hairline rounded-lg px-2.5 py-1.5 text-xs text-frost focus:ring-1 focus:ring-sky-500"
          >
            {Object.keys(PORT_DIMENSIONS).map(p => <option key={p} value={p}>{p} ({PORT_DIMENSIONS[p].type})</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-dim mb-1 block">Vessel Class</label>
          <select
            value={selectedVessel}
            onChange={(e) => {
              setSelectedVessel(e.target.value);
              setCargoTons(Math.min(cargoTons, VESSEL_SPECS[e.target.value].maxCargo));
            }}
            className="w-full bg-[#131722] border border-hairline rounded-lg px-2.5 py-1.5 text-xs text-frost focus:ring-1 focus:ring-sky-500"
          >
            {Object.keys(VESSEL_SPECS).map(v => <option key={v} value={v}>{v} (Max {VESSEL_SPECS[v].maxCargo.toLocaleString()} MT)</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-dim mb-1 block">Cargo Quantity (MT)</label>
          <input
            type="number"
            value={cargoTons}
            onChange={(e) => setCargoTons(Math.max(1000, parseInt(e.target.value) || 0))}
            className="w-full bg-[#131722] border border-hairline rounded-lg px-2.5 py-1.5 text-xs text-frost font-mono focus:ring-1 focus:ring-sky-500"
            step={5000}
            max={vessel.maxCargo}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${isLoaOk ? 'border-emerald-400/30 bg-emerald-400/5' : 'border-coral/40 bg-coral/10'}`}>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-mist">LOA Clearance</span>
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${isLoaOk ? 'text-emerald-400 bg-emerald-400/10' : 'text-coral bg-coral/10'}`}>
                {isLoaOk ? 'CLEAR' : 'EXCEEDS BERTH'}
              </span>
            </div>
            <div className="text-lg font-mono font-bold text-frost">
              {loaClearance > 0 ? `+${loaClearance}m` : `${loaClearance}m`}
            </div>
            <p className="text-[10px] text-mist mt-1">
              Ship LOA {vessel.loa}m vs Berth LOA {port.berthLoa}m
            </p>
          </div>
          <div className="text-[10px] font-mono text-mist/80 mt-2">
            Margin: {loaClearance > 0 ? 'Safe Bollard Span' : 'Berth Extension Required'}
          </div>
        </div>

        <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${isBeamOk ? 'border-emerald-400/30 bg-emerald-400/5' : 'border-coral/40 bg-coral/10'}`}>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-mist">Beam & Basin Width</span>
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${isBeamOk ? 'text-emerald-400 bg-emerald-400/10' : 'text-coral bg-coral/10'}`}>
                {isBeamOk ? 'PASS' : 'RESTRICTED'}
              </span>
            </div>
            <div className="text-lg font-mono font-bold text-frost">
              {beamClearance > 0 ? `+${beamClearance}m` : `${beamClearance}m`}
            </div>
            <p className="text-[10px] text-mist mt-1">
              Ship Beam {vessel.beam}m vs Max {port.maxBeam}m
            </p>
          </div>
          <div className="text-[10px] font-mono text-mist/80 mt-2">
            Channel: {port.channelWidth ? `${port.channelWidth}m fairway` : 'open anchorage'}
          </div>
        </div>

        <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${isDraftOk ? 'border-emerald-400/30 bg-emerald-400/5' : 'border-amber/40 bg-amber/10'}`}>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-mist">Under Keel Clearance (UKC)</span>
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${isDraftOk ? 'text-emerald-400 bg-emerald-400/10' : 'text-amber bg-amber/10'}`}>
                {isDraftOk ? 'SUFFICIENT UKC' : 'LIGHTERING NEEDED'}
              </span>
            </div>
            <div className={`text-lg font-mono font-bold ${isDraftOk ? 'text-frost' : 'text-amber'}`}>
              {ukc > 0 ? `+${ukc}m UKC` : `${ukc}m DEFICIT`}
            </div>
            <p className="text-[10px] text-mist mt-1">
              Laden Draft {actualDraft}m vs Permissible {port.channelDraft}m
            </p>
          </div>
          <div className="text-[10px] font-mono text-mist/80 mt-2">
            Required Safety Cushion: ≥ {ukcMargin.toFixed(1)}m
          </div>
        </div>

        <div className="p-3.5 rounded-lg border border-hairline bg-[#1b212f] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-dim">Port Turnaround</span>
              <Clock size={12} className="text-sky-400" />
            </div>
            <div className="text-lg font-mono font-semibold text-frost">
              {turnaroundDays} Days
            </div>
            <p className="text-[11px] text-dim mt-1">
              {turnaroundHours} operational discharge hours
            </p>
          </div>
          <div className="text-[11px] font-mono text-dim mt-2">
            Rate: {port.dischargeRateMtDay.toLocaleString()} MT/day
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-hairline bg-[#1b212f] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isDraftOk ? 'bg-[#4cc38a]/15 text-[#4cc38a]' : 'bg-amber-400/15 text-amber-400'}`}>
            <Waves size={18} />
          </div>
          <div>
            <div className="text-xs font-medium text-frost flex items-center gap-2">
              <span>Tidal &amp; Operational Advisory: {port.tidalWindow}</span>
            </div>
            <p className="text-xs text-mist mt-0.5">
              {lighteringTonsNeeded > 0 ? (
                <span className="text-amber-400">
                  ⚠️ Draft exceeds port fairway depth. Pre-berthing STS lightering required at Sagar-Sandheads deep anchorage: Transfer {lighteringTonsNeeded.toLocaleString()} MT onto daughter barges to achieve safe {ukcMargin.toFixed(1)}m UKC.
                </span>
              ) : (
                <span className="text-[#4cc38a]">
                  ✓ Full vessel cargo parcel is 100% compliant with port draft and berth limits. Direct berthing authorized with zero offshore lightering required.
                </span>
              )}
            </p>
          </div>
        </div>

        {lighteringTonsNeeded > 0 && (
          <div className="text-xs font-mono bg-[#131722] border border-amber-500/30 rounded-lg px-3 py-1.5 text-amber-400 text-right">
            <span className="text-[10px] text-dim block">LIGHTERING TARGET</span>
            <span className="font-semibold">{lighteringTonsNeeded.toLocaleString()} MT at Sandheads</span>
          </div>
        )}
      </div>
    </div>
  );
}