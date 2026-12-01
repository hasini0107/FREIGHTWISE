import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  AlertTriangle, ShieldAlert, Siren, Compass, Anchor, Route, ArrowRight,
  CheckCircle2, DollarSign, Clock, FileText, RefreshCw, Zap, Wind, Flame,
  Radio, Milestone, LifeBuoy
} from 'lucide-react';
import RouteMap from '../components/RouteMap.jsx';
import {
  ORIGIN_PORTS, DESTINATION_PORTS, DESTINATION_APPROACHES, SEA_ROUTE_OPTIONS
} from '../data/geo.js';

const DISASTER_PRESETS = [
  {
    id: 'cyclone_bay_of_bengal',
    title: 'Bay of Bengal Severe Tropical Cyclone (Cat 4)',
    icon: Wind,
    category: 'Natural Disaster',
    badge: 'CRITICAL',
    badgeColor: 'text-coral border-coral/40 bg-coral/10',
    affected: 'Paradip, Dhamra, Gopalpur ports shutdown',
    safeAlternate: 'Gangavaram (Protected deepwater basin)',
    action: 'DIVERT TO GANGAVARAM',
    closureDays: 6,
    demurrageDaily: 28000,
    detourNm: 185,
    detourDays: 0.6,
    detourCost: 10920,
    netSavings: 157080,
    description: 'Severe cyclonic storm approaching Odisha coast with 120 km/h gales and 2.5m storm surges. Port operations and pilots suspended. Ships ordered to sea to avoid grounding.',
    legalClause: 'Invoke Force Majeure (BIMCO/GENCON Clause 33) & Weather Working Days (WWD) suspension.',
    checklist: [
      'Issue immediate Notice of Force Majeure to charterer & cargo receiver',
      'Order vessel out of anchorage zone into open waters south of 18°N',
      'Redirect bulk carrier to Gangavaram natural deepwater basin',
      'Coordinate railway rake placement from Paradip siding to Gangavaram'
    ],
    timeline: [
      { day: 'Day 1 (T-72h)', phase: 'Genesis & Warning', detail: 'IMD issues cyclone depression warning. Port signal No. 3 hoisted at Paradip & Dhamra.', status: 'alert' },
      { day: 'Day 2 (T-48h)', phase: 'Evacuation', detail: 'Upgraded to VSCS (Cat 4). Great Danger Signal No. 8. All vessels ordered out of anchorage.', status: 'warning' },
      { day: 'Day 3 (Landfall)', phase: 'Total Suspension', detail: '125 km/h winds, 3m storm surges. Port gates and gantries secured. Berth operations zeroed.', status: 'critical' },
      { day: 'Day 4 (T+24h)', phase: 'Emergency Diversion', detail: 'FREIGHTWISE automated rerun redirects Capesize to Gangavaram protected deep basin.', status: 'reroute' },
      { day: 'Day 5–7', phase: 'Safe Discharge & Normalcy', detail: 'Gangavaram rapid discharge completes. Port backlog avoided; $157,080 saved.', status: 'success' },
    ]
  },
  {
    id: 'red_sea_chokepoint',
    title: 'Red Sea / Bab-el-Mandeb Chokepoint Crisis',
    icon: Siren,
    category: 'Geopolitical Conflict',
    badge: 'HIGH RISK',
    badgeColor: 'text-amber border-amber/40 bg-amber/10',
    affected: 'US Gulf & Brazil voyages via Suez Canal',
    safeAlternate: 'Cape of Good Hope Deepwater Corridor',
    action: 'REROUTE VIA CAPE OF GOOD HOPE',
    closureDays: 12,
    demurrageDaily: 22000,
    detourNm: 3350,
    detourDays: 11.2,
    detourCost: 203840,
    netSavings: 60160,
    description: 'Armed attacks on commercial shipping in Bab-el-Mandeb Strait. War-risk insurance surged 300%. Maritime security directive advises avoiding Suez transit.',
    legalClause: 'Invoke BIMCO Conwartime 2013 / Voywar 2013 safe route detour protection.',
    checklist: [
      'Switch vessel navigation fairway to South Atlantic and Cape of Good Hope',
      'Re-calculate bunker replenishment at Durban or Port Louis, Mauritius',
      'Issue revised ETA notice (+11.2 days) to receivers',
      'Claim War-Risk Insurance premium exemption via Cape routing'
    ],
    timeline: [
      { day: 'Day 1', phase: 'Security Flash', detail: 'UKMTO issues advisory in Southern Red Sea. War-risk premium jumps +300%.', status: 'alert' },
      { day: 'Day 2', phase: 'Legal Trigger', detail: 'Charterer exercises BIMCO Conwartime 2013 clause for safe navigational route.', status: 'warning' },
      { day: 'Day 3–7', phase: 'Cape Deviation', detail: 'Vessel rounds Cape of Good Hope into open deepwater South Atlantic corridor.', status: 'reroute' },
      { day: 'Day 8–10', phase: 'Bunker Stop', detail: 'Refueling completed at Port Louis / Durban without canal delay penalties.', status: 'neutral' },
      { day: 'Day 11–12', phase: 'Safe Arrival', detail: 'Vessel reaches East Coast of India with zero vessel hazard exposure.', status: 'success' },
    ]
  },
  {
    id: 'malacca_strait_closure',
    title: 'Malacca Strait Tanker Collision & Channel Closure',
    icon: AlertTriangle,
    category: 'Maritime Navigation Blockade',
    badge: 'HIGH RISK',
    badgeColor: 'text-amber border-amber/40 bg-amber/10',
    affected: 'Russia (Vostochny), Indonesia & Australia fairways',
    safeAlternate: 'Lombok Strait Deepwater Corridor',
    action: 'DIVERT VIA LOMBOK STRAIT',
    closureDays: 5,
    demurrageDaily: 24000,
    detourNm: 480,
    detourDays: 1.6,
    detourCost: 29120,
    netSavings: 90880,
    description: 'ULCC collision in Phillip Channel (Singapore Strait) blocks eastbound and westbound fairways. Salvage operations estimated at 5 to 7 days.',
    legalClause: 'Notify shipper of unavoidable maritime deviation under Hague-Visby Rules Art. IV(4).',
    checklist: [
      'Reroute vessel southward into Makassar Strait and Lombok Strait fairway',
      'Leverage Lombok Strait deep draft (>250m) with zero vessel draft restrictions',
      'Update destination port arrival notice with 38-hour transit delta',
      'Maintain continuous communication with Singapore VTIS and P&I Club'
    ],
    timeline: [
      { day: 'Day 1', phase: 'Channel Incident', detail: 'Collision in Singapore Phillip Channel. Navigational fairway closed to all bulk carriers.', status: 'alert' },
      { day: 'Day 2', phase: 'VTIS Notice', detail: 'Notice to Mariners issued; 35+ bulkers stuck in queue waiting for salvage clearance.', status: 'warning' },
      { day: 'Day 3', phase: 'Lombok Waypoint', detail: 'FREIGHTWISE re-routes vessel through unconstrained deepwater Lombok Strait (>250m draft).', status: 'reroute' },
      { day: 'Day 4', phase: 'Open Indian Ocean', detail: 'Vessel enters Indian Ocean with minimal delay, maintaining full speed ahead.', status: 'neutral' },
      { day: 'Day 5', phase: 'Berth Arrival', detail: 'Vessel discharges on schedule, avoiding $90,880 in anchorage demurrage.', status: 'success' },
    ]
  },
  {
    id: 'bunker_fuel_shock',
    title: 'Global VLSFO Bunker Fuel Price Shock (+40% Spike)',
    icon: Flame,
    category: 'Energy Market Crisis',
    badge: 'ECONOMIC',
    badgeColor: 'text-cyan border-cyan/40 bg-cyan/10',
    affected: 'All international bulk carrier voyages',
    safeAlternate: 'Super-Eco Slow Steaming Protocol (11.0 kn)',
    action: 'ENGAGE SUPER-ECO SPEED',
    closureDays: 0,
    demurrageDaily: 20000,
    detourNm: 0,
    detourDays: 3.2,
    detourCost: -132000,
    netSavings: 132000,
    description: 'Sudden refinery disruption causes VLSFO marine fuel to jump from $620/MT to $868/MT. Fuel consumption becomes 60% of total voyage operational expense.',
    legalClause: 'Execute BIMCO Slow Steaming Clause for Time and Voyage Charters.',
    checklist: [
      'Reduce service speed from 13.0 knots to 11.0 knots (Super-Eco mode)',
      'Daily fuel consumption drops from 34 MT/day to 21 MT/day (-38% fuel burn)',
      'Total voyage fuel burn reduced by $132,000 net despite higher unit fuel price',
      'Adjust laycan window with receiver to accommodate slightly extended voyage'
    ],
    timeline: [
      { day: 'Day 1', phase: 'Refinery Spike', detail: 'Singapore VLSFO surges +40% from $620 to $868/MT. Voyage fuel budget breached.', status: 'alert' },
      { day: 'Day 2', phase: 'Eco Throttling', detail: 'Engine rpm dialed down to 11.0 kn under BIMCO Slow Steaming Clause.', status: 'warning' },
      { day: 'Day 3–4', phase: 'Burn Reduction', detail: 'Vessel fuel consumption plummets from 34 MT/day to 21 MT/day (-38%).', status: 'reroute' },
      { day: 'Day 5', phase: 'Supply Chain Sync', detail: 'Indian port rail sidings notified of new laycan window; zero demurrage assessed.', status: 'neutral' },
      { day: 'Day 6–7', phase: 'Net Savings Realized', detail: 'Trip completed with $132,000 net savings over standard full-speed burn.', status: 'success' },
    ]
  },
  {
    id: 'berth_crane_breakdown',
    title: 'Major Unloader Failure & Gridlock at Haldia / Paradip',
    icon: Anchor,
    category: 'Port Terminal Disaster',
    badge: 'CRITICAL',
    badgeColor: 'text-coral border-coral/40 bg-coral/10',
    affected: 'Haldia & Paradip mechanized bulk berths',
    safeAlternate: 'Sagar-Sandheads STS Lightering Protocol',
    action: 'INITIATE STS LIGHTERING AT SAGAR-SANDHEADS',
    closureDays: 9,
    demurrageDaily: 26000,
    detourNm: 60,
    detourDays: 0.2,
    detourCost: 24000,
    netSavings: 210000,
    description: 'Catastrophic gantry collapse on mechanized unloader at berth. 14 vessels stranded at anchor with pre-berthing waiting time surging to over 10 days.',
    legalClause: 'Exercise Right of Alternative Discharge Port under charter party laytime provisions.',
    checklist: [
      'Direct vessel to Sagar Island / Sandheads deepwater anchorage (15.0m draft)',
      'Mobilize twin-crane daughter barges for offshore STS (Ship-to-Ship) transfer',
      'Discharge 40,000 MT at anchorage to safely bring mother vessel draft to 8.8m',
      'Vessel sails directly into river lock gates, avoiding the 9-day berth queue',
      'Saves $210,000 net in avoided demurrage penalties'
    ],
    timeline: [
      { day: 'Day 1', phase: 'Gantry Failure', detail: 'Twin continuous unloader breakdown. Berth throughput drops from 50k MT/day to 0.', status: 'alert' },
      { day: 'Day 2', phase: 'Queue Congestion', detail: 'Anchorage waiting queue reaches 14 bulk carriers; demurrage clock starts ticking.', status: 'warning' },
      { day: 'Day 3', phase: 'STS Mobilization', detail: 'Sandheads offshore STS protocol authorized; mobile crane barges dispatched.', status: 'reroute' },
      { day: 'Day 4–5', phase: 'Lightering Transfer', detail: '40,000 MT lightered at Sagar-Sandheads anchorage; vessel draft safely reduced.', status: 'neutral' },
      { day: 'Day 6–7', phase: 'Direct Berthing', detail: 'Lightened ship berths directly in secondary lock; $210,000 demurrage saved.', status: 'success' },
    ]
  }
];

export default function DisasterPage({
  apiBase, origins = ['Australia', 'US', 'Brazil', 'Mozambique', 'Indonesia', 'Russia'],
  destinations = ['Paradip', 'Visakhapatnam', 'Gangavaram', 'Gopalpur', 'Dhamra', 'Sagar-Sandheads', 'Haldia']
}) {
  const [selectedDisasterId, setSelectedDisasterId] = useState('cyclone_bay_of_bengal');
  const [origin, setOrigin] = useState('Australia');
  const [destination, setDestination] = useState('Paradip');
  const [vesselType, setVesselType] = useState('Capesize');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationResult, setSimulationResult] = useState(null);

  const activePreset = DISASTER_PRESETS.find(d => d.id === selectedDisasterId) || DISASTER_PRESETS[0];
  const IconComponent = activePreset.icon;

  const runSimulation = async (disasterId = selectedDisasterId) => {
    setIsSimulating(true);
    try {
      const res = await axios.post(`${apiBase}/api/disaster-simulation`, {
        scenario_id: disasterId,
        origin,
        destination,
        cargo_qty: 100000,
        vessel_type: vesselType,
        current_freight_rate: 85.0
      });
      setSimulationResult(res.data);
    } catch (err) {
      console.warn('Backend simulation endpoint fallback:', err);
      setSimulationResult({
        scenario: activePreset,
        is_affected: true, // offline preset only; live results come from the backend scope check
        origin,
        current_destination: destination,
        recommended_alternate_port: activePreset.id === 'cyclone_bay_of_bengal' ? 'Gangavaram' : destination,
        closure_or_delay_days: activePreset.closureDays,
        demurrage_risk_usd: activePreset.closureDays * activePreset.demurrageDaily,
        detour_additional_nm: activePreset.detourNm,
        detour_additional_days: activePreset.detourDays,
        detour_cost_usd: activePreset.detourCost,
        net_benefit_usd: activePreset.netSavings,
        recommended_action: activePreset.action,
        legal_notice: activePreset.legalClause,
        checklist: activePreset.checklist
      });
    } finally {
      setIsSimulating(false);
    }
  };

  useEffect(() => {
    runSimulation(selectedDisasterId);
    /* eslint-disable-next-line */
  }, [selectedDisasterId, origin, destination, vesselType]);

  const originPortData = ORIGIN_PORTS[origin] || ORIGIN_PORTS.Australia;
  const originalDestData = DESTINATION_PORTS[destination] || DESTINATION_PORTS.Paradip;
  const emergencyDest = activePreset.id === 'cyclone_bay_of_bengal' ? 'Gangavaram' : destination;
  const emergencyDestData = DESTINATION_PORTS[emergencyDest] || DESTINATION_PORTS.Gangavaram;

  const baseSeaRoutes = SEA_ROUTE_OPTIONS[origin] || SEA_ROUTE_OPTIONS.Australia || [];
  const primaryRoute = baseSeaRoutes[0] || { waypoints: [] };

  const emergencyWaypoints = React.useMemo(() => {
    if (!primaryRoute.waypoints || !primaryRoute.waypoints.length) return null;
    const pts = primaryRoute.waypoints.slice();
    const approach = DESTINATION_APPROACHES[emergencyDest] || [17.2, 83.8];
    pts.push(approach);
    pts.push([emergencyDestData.lat, emergencyDestData.lon]);
    return pts;
  }, [primaryRoute, emergencyDest, emergencyDestData]);

  const sim = simulationResult || {
    demurrage_risk_usd: activePreset.closureDays * activePreset.demurrageDaily,
    detour_additional_nm: activePreset.detourNm,
    detour_additional_days: activePreset.detourDays,
    detour_cost_usd: activePreset.detourCost,
    net_benefit_usd: activePreset.netSavings,
    recommended_alternate_port: activePreset.id === 'cyclone_bay_of_bengal' ? 'Gangavaram' : destination,
    legal_notice: activePreset.legalClause,
    checklist: activePreset.checklist
  };

  return (
    <div className="space-y-6 animate-rise">

      {/* Emergency Header Banner */}
      <div className="bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#1b212f] border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldAlert size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-rose-400 font-medium uppercase tracking-wider">Contingency Response</span>
            </div>
            <h2 className="text-base font-semibold text-frost">Maritime Disruption &amp; Contingency Simulator</h2>
            <p className="text-xs text-mist mt-0.5">
              Simulate cyclones, geopolitical chokepoint closures, fuel shocks, and port breakdowns with automated contingency rerouting.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => runSimulation()}
            disabled={isSimulating}
            className="flex items-center gap-2 rounded-lg bg-[#eef0f5] hover:bg-white text-[#090b10] font-medium text-xs px-3.5 py-2 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} className={isSimulating ? 'animate-spin' : ''} />
            {isSimulating ? 'Computing Detour…' : 'Recalculate Contingency'}
          </button>
        </div>
      </div>

      {/* Live Simulated Incident Telemetry Broadcast */}
      <div className="bg-[#131722] border-l-2 border-l-rose-500 border border-hairline rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          <span className="font-mono text-rose-400 font-medium uppercase tracking-wider text-[11px]">Active Advisory</span>
          <span className="text-dim hidden sm:inline">│</span>
          <span className="text-frost text-xs">
            {activePreset.id === 'cyclone_bay_of_bengal' && 'IMD Bulletin: Severe Cyclone BOB-04 at 17.8°N 86.4°E · Wind 125 km/h · Danger Signal 8 at Paradip & Dhamra'}
            {activePreset.id === 'red_sea_chokepoint' && 'UKMTO Warning: Active anti-ship drone activity in Bab-el-Mandeb · High War-Risk Zone active'}
            {activePreset.id === 'malacca_strait_closure' && 'VTIS Singapore: Phillip Channel blocked by disabled VLCC · Marine fairway closed'}
            {activePreset.id === 'bunker_fuel_shock' && 'Rotterdam/Singapore: VLSFO bunker benchmark surged to $868/MT (+40%) · Super-Eco fuel saving active'}
            {activePreset.id === 'berth_crane_breakdown' && 'Port Dispatch: Mechanical unloader failure at Paradip Berth 2 · 14 vessels in anchorage queue'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-dim">
          <span className="px-1.5 py-0.5 rounded bg-[#1b212f] border border-hairline text-rose-400">CRITICAL</span>
          <span>SIMULATED</span>
        </div>
      </div>

      {/* Scenario Selector Cards */}
      <div>
        <h3 className="text-xs font-medium text-dim uppercase tracking-wider mb-2 font-mono">
          Select Disruption Scenario:
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {DISASTER_PRESETS.map((p) => {
            const isSelected = selectedDisasterId === p.id;
            const CardIcon = p.icon;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedDisasterId(p.id)}
                className={`rounded-lg border p-3 cursor-pointer transition-colors text-left flex flex-col justify-between ${
                  isSelected
                    ? 'border-rose-500/50 bg-[#1b212f] text-frost'
                    : 'border-hairline bg-[#131722] hover:bg-[#1b212f]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-7 h-7 rounded-lg bg-[#131722] border border-hairline flex items-center justify-center text-rose-400">
                      <CardIcon size={14} />
                    </span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${p.badgeColor}`}>
                      {p.badge}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-frost leading-snug mb-1">{p.title}</h4>
                  <p className="text-[10px] text-mist line-clamp-2">{p.description}</p>
                </div>

                <div className="mt-3 pt-2 border-t border-hairline flex items-center justify-between text-[10px]">
                  <span className="text-mist">{p.category}</span>
                  <span className="text-coral font-mono font-semibold">
                    {p.closureDays > 0 ? `${p.closureDays}d shutdown` : 'Price Shock'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Origin / Destination Override for testing */}
      <div className="bg-panel border border-hairline rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-mist uppercase tracking-wider">Test Scenario On Route:</span>
          <div className="flex items-center gap-2">
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="bg-panel2 border border-hairline rounded-lg px-2.5 py-1.5 text-xs text-frost focus:ring-1 focus:ring-coral"
            >
              {origins.map(o => <option key={o} value={o}>Origin: {o}</option>)}
            </select>
            <ArrowRight size={14} className="text-mist" />
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="bg-panel2 border border-hairline rounded-lg px-2.5 py-1.5 text-xs text-frost focus:ring-1 focus:ring-coral"
            >
              {destinations.map(d => <option key={d} value={d}>Discharge: {d}</option>)}
            </select>
          </div>
        </div>

        <div className="text-xs text-mist flex items-center gap-2">
          <span>Target Vessel:</span>
          <select
            value={vesselType}
            onChange={(e) => setVesselType(e.target.value)}
            className="bg-panel2 border border-hairline rounded-lg px-2.5 py-1.5 text-xs text-frost font-mono focus:ring-1 focus:ring-coral"
          >
            {['Handysize', 'Supramax', 'Panamax', 'Capesize'].map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      </div>

      {/* Incident Impact & Recovery Timeline */}
      <div className="bg-[#131722] border border-hairline rounded-xl p-5 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="text-sm font-medium text-frost flex items-center gap-2">
              <Milestone size={15} className="text-sky-400" />
              Incident Impact &amp; Operational Recovery Sequence
            </h4>
            <p className="text-xs text-mist">Chronological sequence from disruption onset through automated diversion and final discharge</p>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded-md border border-hairline bg-[#1b212f] text-dim">
            {activePreset.closureDays > 0 ? `${activePreset.closureDays}-Day Disruption Window` : 'Continuous Dynamic Steaming'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {(activePreset.timeline || []).map((step, idx) => (
            <div key={idx} className="relative rounded-lg border border-hairline bg-[#1b212f] p-3 flex flex-col justify-between hover:border-hairlineStrong transition-colors">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono text-sky-400 font-medium">{step.day}</span>
                  <span className={`w-2 h-2 rounded-full ${idx === 2 ? 'bg-rose-500' : idx > 2 ? 'bg-[#4cc38a]' : 'bg-amber-400'}`} />
                </div>
                <h5 className="text-xs font-medium text-frost mb-1">{step.phase}</h5>
                <p className="text-xs text-dim leading-relaxed">{step.detail}</p>
              </div>
              <div className="mt-3 pt-2 border-t border-hairline flex items-center justify-between text-[10px]">
                <span className="text-dim">Phase {idx + 1} of 5</span>
                <span className={`font-mono ${idx >= 3 ? 'text-[#4cc38a]' : idx === 2 ? 'text-rose-400' : 'text-amber-400'}`}>
                  {idx === 2 ? 'Peak Disruption' : idx >= 3 ? 'Mitigated' : 'Pre-Warning'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Simulation Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* Financial & Operational Impact Metrics */}
        <div className="bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-8 h-8 rounded-lg bg-[#1b212f] text-rose-400 border border-hairline flex items-center justify-center">
                <DollarSign size={16} />
              </span>
              <div>
                <h4 className="text-sm font-medium text-frost">Financial Risk vs. Diversion Benefit</h4>
                <p className="text-xs text-dim">Impact on chartering cost &amp; demurrage</p>
              </div>
            </div>

            {sim.is_affected === false && (
              <div className="mt-4 bg-emerald-400/10 border border-emerald-400/30 rounded-xl p-3.5 text-xs text-emerald-400">
                <div className="font-semibold mb-0.5">Selected voyage not affected</div>
                <div className="text-[11px] text-emerald-400/90">{sim.impact_reason}</div>
              </div>
            )}

            <div className="space-y-3 mt-4">
              <div className="bg-coral/10 border border-coral/30 rounded-xl p-3.5">
                <div className="flex justify-between items-center text-xs text-mist mb-1">
                  <span>Gross Demurrage Risk (No Action):</span>
                  <span className="font-mono text-coral font-bold text-sm">
                    ${(sim.demurrage_risk_usd || 0).toLocaleString()}
                  </span>
                </div>
                <div className="text-[10px] text-coral/80">
                  {sim.closure_or_delay_days ?? activePreset.closureDays} days delay × ${activePreset.demurrageDaily.toLocaleString()}/day demurrage rate
                </div>
              </div>

              <div className="bg-panel2 border border-hairline rounded-xl p-3.5">
                <div className="flex justify-between items-center text-xs text-mist mb-1">
                  <span>Detour Fuel &amp; Sea Time Cost:</span>
                  <span className="font-mono text-amber font-bold text-sm">
                    {sim.detour_cost_usd < 0
                      ? `-$${Math.abs(sim.detour_cost_usd).toLocaleString()} (Fuel Saved)`
                      : `+$${(sim.detour_cost_usd || 0).toLocaleString()}`}
                  </span>
                </div>
                <div className="text-[10px] text-mist">
                  {sim.detour_additional_nm} NM detour ({sim.detour_additional_days} days transit delta){sim.vessel_daily_fuel_mt ? ` · ${sim.vessel_type}: ${sim.vessel_daily_fuel_mt} MT/day @ ${sim.vessel_speed_kn} kn` : ''}
                </div>
              </div>

              <div className="bg-emerald-400/10 border border-emerald-400/30 rounded-xl p-3.5">
                <div className="flex justify-between items-center text-xs text-mist mb-1">
                  <span className="font-semibold text-frost">Net System Cost Benefit:</span>
                  <span className="font-mono text-emerald-400 font-bold text-base">
                    +${(sim.net_benefit_usd || 0).toLocaleString()}
                  </span>
                </div>
                <div className="text-[10px] text-emerald-400/90 font-medium">
                  Demurrage Avoidance Savings minus detour operating fuel expenses
                </div>
              </div>
            </div>

            <div className="mt-5 p-3.5 rounded-lg bg-[#1b212f] border border-hairline">
              <div className="text-[11px] text-sky-400 font-medium uppercase tracking-wider mb-1 font-mono">
                System Advisory Decision:
              </div>
              <div className="text-sm font-medium text-frost">
                {sim.is_affected === false ? 'NO ACTION REQUIRED' : activePreset.action}
              </div>
              <div className="text-xs text-mist mt-1">
                Safe alternate terminal: <span className="text-frost font-medium">{sim.recommended_alternate_port}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 text-[10px] text-dim font-mono">
            Calculated in accordance with Baltic Exchange time charter equivalents and BIMCO Force Majeure guidelines.
          </div>
        </div>

        {/* Emergency Rerouting Map */}
        <div className="xl:col-span-2 bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h4 className="text-sm font-medium text-frost">Emergency Maritime Corridor Visualizer</h4>
                <p className="text-xs text-mist">
                  {activePreset.id === 'cyclone_bay_of_bengal'
                    ? `Diverting from affected ${destination} into safe deepwater ${emergencyDest}`
                    : `Safe corridor avoiding disaster chokepoints`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-2 py-0.5 rounded-md border border-rose-500/30 bg-rose-950/20 text-rose-400">
                  Hazard Avoidance
                </span>
                <span className="text-xs font-mono px-2 py-0.5 rounded-md border border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]">
                  Safe Passage
                </span>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-hairline">
              <RouteMap
                origins={[{ key: origin, name: `${origin} (${originPortData.port})`, ...originPortData, active: true }]}
                destinations={[{ key: emergencyDest, name: `${emergencyDest} (Safe Port)`, ...emergencyDestData, active: true }]}
                vesselLabel={`EMERGENCY REROUTE · ${activePreset.action}`}
                routeWaypoints={emergencyWaypoints}
                height={350}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-hairline">
            <div className="text-xs">
              <span className="font-medium text-frost block mb-1">Contractual / Legal Notice:</span>
              <p className="text-mist text-xs bg-[#1b212f] p-2.5 rounded-lg border border-hairline leading-relaxed">
                {activePreset.legalClause}
              </p>
            </div>
            <div className="text-xs">
              <span className="font-medium text-frost block mb-1">PSU Operational Checklist:</span>
              <ul className="space-y-1.5 text-xs text-mist">
                {(activePreset.checklist || []).slice(0, 3).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 size={13} className="text-[#4cc38a] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}