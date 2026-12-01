import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import {
  Ship, Navigation, Gauge, Radar, CheckCircle2, AlertTriangle, Search,
  CalendarDays, MapPin, Compass, ArrowRight, Route, ShieldCheck, ShieldAlert
} from 'lucide-react';
import RouteMap from '../components/RouteMap.jsx';
import {
  ORIGIN_PORTS, DESTINATION_PORTS, DESTINATION_APPROACHES, SEA_ROUTE_OPTIONS,
  TYPICAL_SPEED_KN,
} from '../data/geo.js';
import { bearingDeg, distanceNm, stableDemoValue } from '../utils/geo.js';
import SPEC_DOC from '../data/portSpecs.json';
import { parseCargoQty, formatCargoQty } from '../utils/cargo.js';

const VESSEL_TYPES = ['Handysize', 'Supramax', 'Panamax', 'Capesize'];

// Derived from the single source of truth (backend/data/port_specs.json).
const FALLBACK_VESSEL_SPECS = Object.fromEntries(
  VESSEL_TYPES.map((v) => {
    const spec = SPEC_DOC.vessel_classes[v];
    return [v, { capacity: spec.capacity, draft: spec.draft, loa: spec.loa, beam: spec.beam, speed: spec.speed }];
  }),
);

// Representative prototype vessels mapped to vessel classes
const DEFAULT_CLASS_VESSELS = {
  Capesize: {
    name: 'MV Pacific Trader',
    imo: '9891023',
    type: 'Capesize',
    dwt: 182000,
    capacity: 180000,
    draft: 12.5,
    loa: 292.0,
    beam: 45.0,
    speed_knots: 13.0,
    current_port: 'Newcastle',
    current_region: 'Australia / Pacific',
  },
  Panamax: {
    name: 'MV Eastern Pearl',
    imo: '9812456',
    type: 'Panamax',
    dwt: 82000,
    capacity: 80000,
    draft: 11.0,
    loa: 229.0,
    beam: 32.2,
    speed_knots: 13.4,
    current_port: 'Singapore',
    current_region: 'Southeast Asia',
  },
  Supramax: {
    name: 'MV Ocean Star',
    imo: '9876543',
    type: 'Supramax',
    dwt: 60000,
    capacity: 58000,
    draft: 9.5,
    loa: 199.0,
    beam: 32.2,
    speed_knots: 13.0,
    current_port: 'Nacala',
    current_region: 'East Africa',
  },
  Handysize: {
    name: 'MV Bay Runner',
    imo: '9765312',
    type: 'Handysize',
    dwt: 37000,
    capacity: 35000,
    draft: 8.5,
    loa: 180.0,
    beam: 28.5,
    speed_knots: 12.5,
    current_port: 'Colombo',
    current_region: 'South Asia',
  },
};

export default function VesselTrackingPage({
  apiBase, origins = ['Australia', 'US', 'Brazil', 'Mozambique', 'Indonesia', 'Russia'],
  originInfo = {}, destinations = Object.keys(DESTINATION_PORTS),
}) {
  const [fleet, setFleet] = useState(FALLBACK_VESSEL_SPECS);
  const [fleetLoading, setFleetLoading] = useState(false);
  const [portSpecs, setPortSpecs] = useState({});

  // Route and Port Selection
  const [origin, setOrigin] = useState('Australia');
  const [destination, setDestination] = useState(
    destinations.includes('Paradip') ? 'Paradip' : (destinations[0] || 'Paradip'),
  );
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);

  // Active vessel being tracked and evaluated for compatibility
  const [selectedVesselClass, setSelectedVesselClass] = useState('Capesize');
  const [activeVessel, setActiveVessel] = useState(DEFAULT_CLASS_VESSELS.Capesize);

  // Cargo matching state
  const [cargoInput, setCargoInput] = useState('90,000');
  const [recommendation, setRecommendation] = useState(null);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState(null);

  // Availability query state
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vesselSearch, setVesselSearch] = useState('');
  const [availability, setAvailability] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(null);

  // Load real backend specs for each vessel class
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setFleetLoading(true);
        const results = await Promise.allSettled(
          VESSEL_TYPES.map((v) => axios.get(`${apiBase}/api/vessel-specs`, { params: { vessel: v }, timeout: 5000 })),
        );
        if (cancelled) return;
        const next = { ...FALLBACK_VESSEL_SPECS };
        results.forEach((r, i) => {
          if (r.status === 'fulfilled' && r.value?.data?.specs) next[VESSEL_TYPES[i]] = r.value.data.specs;
        });
        setFleet(next);
      } catch (err) {
        console.error('Error loading vessel specs:', err);
      } finally {
        if (!cancelled) setFleetLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [apiBase]);

  // Load destination port limits
  useEffect(() => {
    let cancelled = false;
    // Fallback comes from the single source of truth (backend/data/port_specs.json).
    const fallbackPorts = SPEC_DOC.ports;
    setPortSpecs(fallbackPorts);
    axios.get(`${apiBase}/api/destination-ports`, { timeout: 5000 })
      .then((res) => {
        if (!cancelled && res.data && Object.keys(res.data).length) setPortSpecs(res.data);
      })
      .catch((err) => console.error('Error loading destination port limits:', err));
    return () => { cancelled = true; };
  }, [apiBase]);

  // Run vessel recommendation match against backend
  const runMatch = async (rawInput, targetDest) => {
    const dest = targetDest || destination;
    const parsed = parseCargoQty(rawInput !== undefined ? rawInput : cargoInput);

    if (parsed === null) {
      setRecommendation(null);
      setRecError('Enter a valid cargo quantity greater than zero.');
      return;
    }

    setRecLoading(true);
    setRecError(null);
    try {
      const res = await axios.post(`${apiBase}/api/vessel-recommendation`, {
        cargo_qty: parsed,
        destination: dest,
      });
      const suitable = res.data?.suitable_vessels;
      if (suitable?.error) {
        setRecommendation(null);
        setRecError(suitable.error);
      } else {
        setRecommendation(res.data);
        // Automatically align active vessel class with recommendation if available
        if (suitable?.vessel_type && DEFAULT_CLASS_VESSELS[suitable.vessel_type]) {
          setSelectedVesselClass(suitable.vessel_type);
          setActiveVessel((prev) => ({
            ...DEFAULT_CLASS_VESSELS[suitable.vessel_type],
            ...suitable,
            name: prev?.type === suitable.vessel_type ? prev.name : DEFAULT_CLASS_VESSELS[suitable.vessel_type].name,
            imo: prev?.type === suitable.vessel_type ? prev.imo : DEFAULT_CLASS_VESSELS[suitable.vessel_type].imo,
          }));
        }
      }
    } catch (err) {
      console.error('Error getting vessel recommendation:', err);
      setRecommendation(null);
      setRecError('Unable to retrieve vessel compatibility data. Check that the backend is running.');
    } finally {
      setRecLoading(false);
    }
  };

  // Re-run matching whenever destination changes
  useEffect(() => {
    runMatch(cargoInput, destination);
    /* eslint-disable-next-line */
  }, [destination]);

  // Initial load
  useEffect(() => {
    runMatch(cargoInput, destination);
    /* eslint-disable-next-line */
  }, [apiBase]);

  // Vessel availability query
  const checkAvailability = async (queryOverride) => {
    setAvailabilityLoading(true);
    setAvailabilityError(null);
    const query = queryOverride !== undefined ? queryOverride : vesselSearch.trim();
    try {
      const res = await axios.get(`${apiBase}/api/vessel-availability`, {
        params: {
          date: bookingDate,
          destination,
          vessel: query || undefined,
        },
        timeout: 7000,
      });
      setAvailability(res.data);
    } catch (err) {
      console.error('Error checking vessel availability:', err);
      setAvailability(null);
      setAvailabilityError('Unable to check vessel availability. Make sure the Flask backend is running.');
    } finally {
      setAvailabilityLoading(false);
    }
  };

  useEffect(() => {
    checkAvailability();
    /* eslint-disable-next-line */
  }, [apiBase, destination, bookingDate]);

  // Handle vessel class selection (e.g. user clicks on Handysize, Supramax, Panamax, Capesize)
  const handleSelectVesselClass = (vClass) => {
    setSelectedVesselClass(vClass);
    const defaultV = DEFAULT_CLASS_VESSELS[vClass] || DEFAULT_CLASS_VESSELS.Panamax;
    setActiveVessel(defaultV);
    setVesselSearch(defaultV.name);
    checkAvailability(defaultV.name);
  };

  // Handle selecting a specific vessel from the registry table
  const handleSelectSpecificVessel = (v) => {
    setSelectedVesselClass(v.type || 'Panamax');
    setActiveVessel({
      name: v.name,
      imo: v.imo,
      type: v.type,
      dwt: v.dwt || v.capacity,
      capacity: v.capacity,
      draft: v.draft,
      loa: v.loa || 225.0,
      beam: v.beam || 32.2,
      speed_knots: v.speed_knots || 12.8,
      current_port: v.current_port || v.home_port || 'En Route',
      current_region: v.current_region || 'Ocean Passage',
    });
    setVesselSearch(v.name);
    checkAvailability(v.name);
  };

  // Current Port Specs and Compatibility Calculation for Active Vessel
  const activePort = portSpecs[destination] || { draft: 10.5, max_loa: 260.0, max_beam: 40.0 };
  const portDraftLimit = Number(activePort.draft || 10.5);
  const portLoaLimit = Number(activePort.max_loa || 280.0);
  const portBeamLimit = Number(activePort.max_beam || 45.0);

  const vesselDraft = Number(activeVessel.draft || fleet[selectedVesselClass]?.draft || 11.0);
  const vesselLoa = Number(activeVessel.loa || fleet[selectedVesselClass]?.loa || 225.0);
  const vesselBeam = Number(activeVessel.beam || fleet[selectedVesselClass]?.beam || 32.2);

  const draftOk = vesselDraft <= portDraftLimit;
  const loaOk = vesselLoa <= portLoaLimit;
  const beamOk = vesselBeam <= portBeamLimit;
  const isFullyCompatible = draftOk && loaOk && beamOk;
  const draftMargin = Number((portDraftLimit - vesselDraft).toFixed(2));

  // Ship route calculation
  const originPortData = ORIGIN_PORTS[origin] || ORIGIN_PORTS.Australia;
  const destPortData = DESTINATION_PORTS[destination] || DESTINATION_PORTS.Paradip;
  const availableSeaRoutes = SEA_ROUTE_OPTIONS[origin] || SEA_ROUTE_OPTIONS.Australia || [];
  const currentSeaRoute = availableSeaRoutes[selectedRouteIdx] || availableSeaRoutes[0] || { waypoints: [] };

  // Calculate full route waypoints (origin -> corridor waypoints -> offshore approach -> port)
  const fullRouteWaypoints = useMemo(() => {
    if (!currentSeaRoute.waypoints || !currentSeaRoute.waypoints.length) return null;
    const pts = currentSeaRoute.waypoints.slice();
    const approach = DESTINATION_APPROACHES[destination] || [19.5, 87.8];
    pts.push(approach);
    pts.push([destPortData.lat, destPortData.lon]);
    return pts;
  }, [currentSeaRoute, destination, destPortData]);

  // Route metrics
  const routeMetrics = useMemo(() => {
    if (!fullRouteWaypoints || fullRouteWaypoints.length < 2) return { distanceNm: 0, days: 0 };
    let dist = 0;
    for (let i = 1; i < fullRouteWaypoints.length; i += 1) {
      dist += distanceNm(
        { lat: fullRouteWaypoints[i - 1][0], lon: fullRouteWaypoints[i - 1][1] },
        { lat: fullRouteWaypoints[i][0], lon: fullRouteWaypoints[i][1] }
      );
    }
    const speed = Number(activeVessel.speed_knots || TYPICAL_SPEED_KN);
    const days = dist / (speed * 24);
    return {
      distanceNm: Math.round(dist),
      days: Number(days.toFixed(1)),
    };
  }, [fullRouteWaypoints, activeVessel.speed_knots]);

  const course = Math.round(bearingDeg(originPortData, destPortData));
  const progress = stableDemoValue(`${destination}-${origin}-${selectedVesselClass}-prog`, 25, 80);

  return (
    <div className="space-y-6 animate-rise">

      {/* Data Provenance & Prototype Registry Disclosure Banner */}
      <div className="bg-[#0b1320] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-sky-400" />
          <span className="text-slate-300 font-mono text-[11px]">
            <b className="text-sky-300">PROTOTYPE FLEET REGISTRY</b> — 24 Verified Bulk Carrier Technical Specifications (Capesize, Panamax, Supramax, Handysize)
          </span>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-700">
          Non-AIS Simulated Schedules
        </span>
      </div>

      {/* Corridor & Route Controls Bar */}
      <div className="bg-panel border border-hairline rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-card">
        <div className="flex items-center gap-2 text-cyan">
          <Route size={18} />
          <span className="text-sm font-semibold text-frost">Maritime Route Corridor &amp; Vessel Selector</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Origin selector */}
          <label className="flex items-center gap-2 text-xs text-mist">
            Origin:
            <select
              value={origin}
              onChange={(e) => { setOrigin(e.target.value); setSelectedRouteIdx(0); }}
              className="bg-panel2 border border-hairline text-sm rounded-lg px-3 py-1.5 text-frost focus:ring-1 focus:ring-cyan outline-none"
            >
              {origins.map((o) => <option key={o} value={o}>{o} ({ORIGIN_PORTS[o]?.port})</option>)}
            </select>
          </label>

          {/* Destination port selector */}
          <label className="flex items-center gap-2 text-xs text-mist">
            Destination:
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="bg-panel2 border border-hairline text-sm rounded-lg px-3 py-1.5 text-frost focus:ring-1 focus:ring-cyan outline-none"
            >
              {destinations.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>

          {/* Ship route corridor selector */}
          {availableSeaRoutes.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-mist">
              Ship Route:
              <select
                value={selectedRouteIdx}
                onChange={(e) => setSelectedRouteIdx(Number(e.target.value))}
                className="bg-panel2 border border-hairline text-sm rounded-lg px-3 py-1.5 text-frost focus:ring-1 focus:ring-cyan outline-none"
              >
                {availableSeaRoutes.map((r, idx) => (
                  <option key={r.name} value={idx}>{r.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* Tracked vessel hero & interactive Route Map */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Vessel Info & Physical Compatibility Card */}
        <div className="bg-[#131722] border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 text-xs tracking-wider text-sky-400 font-medium font-mono">
                <Radar size={14} /> ACTIVE TRACKED VESSEL
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded font-mono border ${
                isFullyCompatible
                  ? 'border-[#4cc38a]/40 text-[#4cc38a] bg-[#4cc38a]/10'
                  : 'border-[#e5484d]/40 text-[#e5484d] bg-[#e5484d]/10'
              }`}>
                {isFullyCompatible ? 'PORT COMPATIBLE' : 'PORT INCOMPATIBLE'}
              </span>
            </div>

            <div className="flex items-center gap-3 mb-2">
              <span className="w-10 h-10 rounded-lg bg-[#1b212f] border border-hairline flex items-center justify-center text-sky-400 shrink-0">
                <Ship size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-frost truncate">{activeVessel.name}</h3>
                <p className="text-xs text-mist">
                  {activeVessel.type} Class · IMO {activeVessel.imo} · {Number(activeVessel.capacity).toLocaleString()} MT Cap.
                </p>
              </div>
            </div>

            {/* Quick Vessel Class Buttons */}
            <div className="mt-3">
              <p className="text-xs text-dim mb-1.5 font-medium">Switch Vessel Class for Live Compatibility:</p>
              <div className="grid grid-cols-4 gap-1.5">
                {VESSEL_TYPES.map((vClass) => (
                  <button
                    key={vClass}
                    onClick={() => handleSelectVesselClass(vClass)}
                    className={`text-xs py-1.5 px-1 rounded-lg border font-medium transition-colors text-center ${
                      selectedVesselClass === vClass
                        ? 'border-sky-500/50 bg-[#1b212f] text-frost'
                        : 'border-hairline bg-[#131722] text-mist hover:text-frost hover:bg-[#1b212f]'
                    }`}
                  >
                    {vClass}
                  </button>
                ))}
              </div>
            </div>

            {/* Vessel Specs Grid */}
            <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
              <Field label="Operating Speed" value={`${activeVessel.speed_knots || 12.8} kn`} />
              <Field label="Compass Course" value={`${course}°`} />
              <Field label="Voyage Distance" value={`${routeMetrics.distanceNm.toLocaleString()} NM`} />
              <Field label="Est. Transit Time" value={`${routeMetrics.days} Days`} />
              <Field label="Origin Port" value={`${originPortData.port}`} />
              <Field label="Destination Port" value={destination} />
            </div>

            {/* Vessel Compatibility Detailed Check with Destination */}
            <div className="mt-4 p-3 rounded-xl border border-hairline/80 bg-[#1b212f] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-frost flex items-center gap-1.5">
                  {isFullyCompatible ? <ShieldCheck size={14} className="text-emerald-400" /> : <ShieldAlert size={14} className="text-coral" />}
                  Berth Compatibility Check ({destination})
                </span>
                <span className={`text-[11px] font-mono font-semibold ${draftOk ? 'text-emerald-400' : 'text-coral'}`}>
                  {draftMargin >= 0 ? `+${draftMargin}m headroom` : `${draftMargin}m deficit`}
                </span>
              </div>

              <div className="text-[11px] space-y-1 text-mist">
                <div className="flex justify-between">
                  <span>Draft: {vesselDraft}m vs {destination} max {portDraftLimit}m</span>
                  <span className={draftOk ? 'text-emerald-400 font-semibold' : 'text-coral font-bold'}>
                    {draftOk ? '✓ Safe' : '✕ Exceeds limit'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>LOA: {vesselLoa}m vs max {portLoaLimit}m</span>
                  <span className={loaOk ? 'text-emerald-400' : 'text-coral'}>
                    {loaOk ? '✓ Safe' : '✕ Exceeds berth'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Beam: {vesselBeam}m vs max {portBeamLimit}m</span>
                  <span className={beamOk ? 'text-emerald-400' : 'text-coral'}>
                    {beamOk ? '✓ Safe' : '✕ Exceeds fairway'}
                  </span>
                </div>
              </div>

              {!isFullyCompatible && (
                <p className="text-[10px] text-coral/90 pt-1 border-t border-hairline leading-tight">
                  ⚠ {activeVessel.type} exceeds {destination} physical constraints. Recommend discharging at Gangavaram (14.0m) or Sagar-Sandheads (15.0m).
                </p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs text-mist mb-1 font-mono">
              <span>Simulated Voyage Progress</span>
              <span className="text-sky-400 font-medium">{progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#1b212f] overflow-hidden">
              <div className="h-full bg-sky-500 rounded-full" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>

        {/* Dynamic Route Map */}
        <div className="xl:col-span-2 flex flex-col">
          <div className="bg-[#131722] border border-hairline rounded-xl p-4 flex-1 flex flex-col shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h4 className="text-sm font-medium text-frost">Maritime Sea Corridor Visualization</h4>
                <p className="text-xs text-mist">{currentSeaRoute.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-2 py-0.5 rounded-md border border-hairline bg-[#1b212f] text-dim">
                  {fullRouteWaypoints ? `${fullRouteWaypoints.length} WAYPOINTS` : 'OCEAN ROUTE'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-md border border-hairline bg-[#1b212f] text-dim font-mono">
                  {routeMetrics.distanceNm.toLocaleString()} NM
                </span>
              </div>
            </div>

            {/* Route corridor selection pills */}
            <div className="flex flex-wrap gap-2 mb-3">
              {availableSeaRoutes.map((r, i) => (
                <button
                  key={r.name}
                  onClick={() => setSelectedRouteIdx(i)}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-colors text-left ${
                    selectedRouteIdx === i
                      ? 'border-sky-500/50 bg-[#1b212f] text-frost font-medium'
                      : 'border-hairline bg-[#131722] text-mist hover:text-frost hover:bg-[#1b212f]'
                  }`}
                >
                  {r.name.split('·')[1]?.trim() || r.name}
                </button>
              ))}
            </div>

            <div className="flex-1 rounded-xl overflow-hidden border border-hairline">
              <RouteMap
                origins={[{ key: origin, name: `${origin} (${originPortData.port})`, ...originPortData, active: true }]}
                destinations={[{ key: destination, name: destination, ...destPortData, active: true }]}
                vesselLabel={`${activeVessel.name} (${activeVessel.type})`}
                routeWaypoints={fullRouteWaypoints}
                height={350}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between text-[11px] text-mist gap-2">
              <span className="flex items-center gap-1.5">
                <Compass size={13} className="text-cyan" />
                Planning maritime fairway avoiding shallow headlands &amp; land polygons.
              </span>
              <span>Laden speed ~{activeVessel.speed_knots || 12.8} kn</span>
            </div>
          </div>
        </div>
      </div>

      {/* AI vessel matching — real backend call */}
      <div className="bg-panel border border-hairline rounded-2xl p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-frost">Cargo Vessel Optimization Engine</h3>
            <p className="text-xs text-mist mt-0.5">
              Determines optimal vessel class and voyage breakdown for your cargo volume against destination port draft limits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="bg-panel2 border border-hairline text-sm rounded-lg px-3 py-1.5 text-frost focus:outline-none focus:ring-1 focus:ring-cyan"
            >
              {destinations.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input
              type="text"
              inputMode="numeric"
              value={cargoInput}
              onChange={(e) => setCargoInput(e.target.value)}
              onBlur={() => {
                const parsed = parseCargoQty(cargoInput);
                if (parsed !== null) {
                  setCargoInput(formatCargoQty(parsed));
                  runMatch(parsed, destination);
                }
              }}
              placeholder="e.g. 1,80,000"
              className="w-36 bg-[#1b212f] border border-hairline text-xs rounded-lg px-3 py-1.5 text-frost font-mono focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
            </input>
            <button
              onClick={() => runMatch(cargoInput, destination)}
              disabled={recLoading}
              className="rounded-lg bg-[#eef0f5] text-[#090b10] font-medium text-xs px-3.5 py-1.5 hover:bg-white transition-colors disabled:opacity-60"
            >
              {recLoading ? 'Matching…' : 'Match Vessel'}
            </button>
          </div>
        </div>

        {recError && (
          <p className="text-xs text-rose-400 flex items-center gap-2 mb-3"><AlertTriangle size={14} /> {recError}</p>
        )}

        {recommendation && (
          <div className="flex items-center gap-3 bg-[#1b212f] border border-hairline rounded-lg p-3.5">
            <span className="w-8 h-8 rounded-lg bg-[#131722] border border-hairline flex items-center justify-center text-[#4cc38a] shrink-0">
              <CheckCircle2 size={16} />
            </span>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-frost font-medium">
                  {recommendation.suitable_vessels?.vessel_type || '—'} is recommended for {Number(recommendation.cargo_qty).toLocaleString()} MT to {recommendation.destination}
                </p>
                <button
                  onClick={() => {
                    if (recommendation.suitable_vessels?.vessel_type) {
                      handleSelectVesselClass(recommendation.suitable_vessels.vessel_type);
                    }
                  }}
                  className="text-xs text-sky-400 hover:text-sky-300 font-medium"
                >
                  Track on map →
                </button>
              </div>
              <p className="text-xs text-dim mt-0.5">
                Capacity {Number(recommendation.suitable_vessels?.capacity || 0).toLocaleString()} MT · Draft {recommendation.suitable_vessels?.draft}m ·
                {' '}Port compatible · {recommendation.suitable_vessels?.voyages_required || 1} voyage(s) ·
                {' '}Score {Math.round((recommendation.suitable_vessels?.suitability_score || 0) * 100)}%
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Booking-date vessel availability & 5-State Search */}
      <div className="bg-panel border border-hairline rounded-2xl p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-frost flex items-center gap-2">
              <CalendarDays size={16} /> Prototype Vessel Registry &amp; Availability Search
            </h3>
            <p className="text-xs text-mist mt-1 max-w-2xl">
              Check vessel existence, date availability schedule, and port draft compatibility. Click any vessel row in the table below to inspect and track it.
            </p>
          </div>
          <span className="text-[10px] px-2 py-1 rounded-full border border-amber/40 text-amber bg-amber/10 font-semibold">
            PROTOTYPE FLEET REGISTRY
          </span>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          <input
            type="date"
            value={bookingDate}
            onChange={(e) => setBookingDate(e.target.value)}
            className="bg-panel2 border border-hairline text-sm rounded-lg px-3 py-1.5 text-frost outline-none"
          />
          <select
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="bg-panel2 border border-hairline text-sm rounded-lg px-3 py-1.5 text-frost outline-none"
          >
            {destinations.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <div className="flex items-center bg-panel2 border border-hairline rounded-lg overflow-hidden flex-1 min-w-[220px]">
            <Search size={14} className="ml-3 text-mist" />
            <input
              value={vesselSearch}
              onChange={(e) => setVesselSearch(e.target.value)}
              placeholder="Search vessel by name or IMO..."
              className="w-full bg-transparent text-sm px-2 py-1.5 text-frost outline-none"
            />
          </div>
          <button
            onClick={() => checkAvailability()}
            disabled={availabilityLoading}
            className="rounded-lg bg-cyan text-abyss font-semibold text-sm px-4 py-1.5 disabled:opacity-60"
          >
            {availabilityLoading ? 'Checking…' : 'Check Availability'}
          </button>
        </div>

        {availabilityError && <p className="text-sm text-coral mb-3">{availabilityError}</p>}

        {availability && (
          <div className="space-y-3">
            {/* 5-State Outcome Evaluation Card */}
            {vesselSearch.trim() && (() => {
              const found = availability.vessel_found;
              const available = availability.requested_vessel_available;
              const portCompat = availability.requested_vessel_port_compatible;

              let outcomeLabel, outcomeColor, outcomeBorder, outcomeBg, outcomeDesc;

              if (!found) {
                outcomeLabel = '✕ Outcome C: Vessel NOT FOUND';
                outcomeColor = 'text-coral';
                outcomeBorder = 'border-coral/30';
                outcomeBg = 'bg-coral/5';
                outcomeDesc = `"${vesselSearch.trim()}" was not found in the prototype vessel registry. Please verify the name or IMO number.`;
              } else if (found && !available) {
                outcomeLabel = '⚠ Outcome B: Found — NOT AVAILABLE on date';
                outcomeColor = 'text-amber';
                outcomeBorder = 'border-amber/30';
                outcomeBg = 'bg-amber/5';
                outcomeDesc = `Vessel found in registry but is committed on charter or maintenance on ${availability.booking_date}.`;
              } else if (found && available && portCompat === false) {
                outcomeLabel = '⚠ Outcome D: Available — Port INCOMPATIBLE';
                outcomeColor = 'text-amber';
                outcomeBorder = 'border-amber/30';
                outcomeBg = 'bg-amber/5';
                outcomeDesc = `Vessel is open and available on ${availability.booking_date}, but vessel dimensions exceed ${destination} permissible draft/LOA limits.`;
              } else {
                outcomeLabel = '✓ Outcome A/E: Found — AVAILABLE & Port Compatible';
                outcomeColor = 'text-emerald-400';
                outcomeBorder = 'border-emerald-400/30';
                outcomeBg = 'bg-emerald-400/5';
                outcomeDesc = `Vessel found, available on ${availability.booking_date}, and physically compatible with ${destination} port constraints.`;
              }

              return (
                <div className={`rounded-xl border ${outcomeBorder} ${outcomeBg} p-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className={`text-sm font-bold ${outcomeColor}`}>{outcomeLabel}</div>
                    {found && availability.requested_vessel_detail && (
                      <button
                        onClick={() => handleSelectSpecificVessel({
                          name: vesselSearch.trim(),
                          ...availability.requested_vessel_detail
                        })}
                        className="text-xs text-cyan underline hover:text-cyan/80 font-medium"
                      >
                        Set as Active Tracked Vessel →
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-mist mt-1">{outcomeDesc}</div>
                  <div className="text-xs text-mist mt-1">Queried: <span className="text-frost font-medium">{vesselSearch.trim()}</span> · Booking Date: {availability.booking_date}</div>
                  {availability.requested_vessel_detail && (
                    <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      {availability.requested_vessel_detail.imo && <div className="bg-panel2 rounded p-1.5"><span className="text-mist">IMO</span><div className="text-frost font-mono">{availability.requested_vessel_detail.imo}</div></div>}
                      {availability.requested_vessel_detail.type && <div className="bg-panel2 rounded p-1.5"><span className="text-mist">Type</span><div className="text-frost">{availability.requested_vessel_detail.type}</div></div>}
                      {availability.requested_vessel_detail.capacity && <div className="bg-panel2 rounded p-1.5"><span className="text-mist">Capacity</span><div className="text-frost font-mono">{Number(availability.requested_vessel_detail.capacity).toLocaleString()} MT</div></div>}
                      {availability.requested_vessel_detail.draft && <div className="bg-panel2 rounded p-1.5"><span className="text-mist">Draft</span><div className="text-frost font-mono">{availability.requested_vessel_detail.draft}m</div></div>}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Field label="Available Vessels" value={availability.available_count} />
              <Field label="Fleet Evaluated" value={availability.fleet_count || availability.total_fleet_count || 24} />
              <Field label="Booking Date" value={availability.booking_date} />
              <Field label="Destination Port" value={destination} />
            </div>

            {/* Interactive Vessel Registry Table */}
            <div className="overflow-x-auto rounded-xl border border-hairline">
              <table className="w-full text-xs">
                <thead className="bg-panel2 text-mist">
                  <tr>
                    <th className="text-left px-3 py-2">Vessel Name</th>
                    <th className="text-left px-3 py-2">Class</th>
                    <th className="text-left px-3 py-2">Capacity</th>
                    <th className="text-left px-3 py-2">Draft</th>
                    <th className="text-left px-3 py-2">Date Status</th>
                    <th className="text-left px-3 py-2">Port Compatibility ({destination})</th>
                    <th className="text-right px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(availability.vessels || []).map((v) => {
                    const isSelected = activeVessel.name === v.name;
                    return (
                      <tr
                        key={v.imo}
                        onClick={() => handleSelectSpecificVessel(v)}
                        className={`border-t border-hairline/70 cursor-pointer transition-colors ${
                          isSelected ? 'bg-cyan/10' : 'hover:bg-panel2/60'
                        }`}
                      >
                        <td className="px-3 py-2 text-frost font-medium">
                          {v.name}
                          <div className="text-[10px] text-mist">IMO {v.imo} · {v.current_port || 'En Route'}</div>
                        </td>
                        <td className="px-3 py-2 text-mist">{v.type}</td>
                        <td className="px-3 py-2 text-mist font-mono">{Number(v.capacity).toLocaleString()} MT</td>
                        <td className="px-3 py-2 text-mist font-mono">{v.draft} m</td>
                        <td className={`px-3 py-2 font-semibold ${(v.is_available || v.available) ? 'text-emerald-400' : 'text-amber'}`}>
                          {v.status}
                        </td>
                        <td className={`px-3 py-2 font-semibold ${v.port_compatible ? 'text-emerald-400' : 'text-coral'}`}>
                          {v.port_compatible ? '✓ Compatible' : `✕ Exceeds ${destination} limit`}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            className={`text-[10px] px-2 py-0.5 rounded border ${
                              isSelected ? 'border-cyan text-cyan bg-cyan/10' : 'border-hairline text-mist hover:text-frost'
                            }`}
                          >
                            {isSelected ? 'Active' : 'Track'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[10px] text-mist">{availability.note}</p>
          </div>
        )}
      </div>

      {/* Fleet — Ship Classes Available (Interactive Clickable Cards) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-frost">Fleet — Ship Classes Available</h3>
          <span className="text-[11px] text-mist">Click any vessel card to test live port compatibility</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VESSEL_TYPES.map((v) => {
            const specs = fleet[v] || FALLBACK_VESSEL_SPECS[v];
            const isSelected = selectedVesselClass === v;
            const isBestMatch = recommendation?.suitable_vessels?.vessel_type === v;
            const port = portSpecs[destination] || activePort;
            const portDraft = Number(port?.draft || 10.5);
            const vesselD = Number(specs.draft);
            const physicallyCompatible = Number.isFinite(portDraft) && Number.isFinite(vesselD)
              ? vesselD <= portDraft
              : null;
            const cargoQty = parseCargoQty(cargoInput);
            const voyages = cargoQty && Number(specs.capacity) > 0
              ? Math.ceil(cargoQty / Number(specs.capacity))
              : null;

            return (
              <div
                key={v}
                onClick={() => handleSelectVesselClass(v)}
                className={`bg-[#131722] border rounded-xl p-4 transition-colors cursor-pointer text-left ${
                  isSelected
                    ? 'border-sky-500/50 bg-[#1b212f]'
                    : isBestMatch
                    ? 'border-hairlineStrong'
                    : 'border-hairline hover:bg-[#1b212f]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center border border-hairline ${
                    isSelected ? 'bg-sky-500 text-[#090b10]' : 'bg-[#1b212f] text-sky-400'
                  }`}>
                    <Ship size={15} />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isBestMatch && (
                      <span className="text-[10px] px-2 py-0.5 rounded border border-sky-500/30 text-sky-400 bg-sky-950/20 font-mono">
                        Best Match
                      </span>
                    )}
                    {isSelected && (
                      <span className="text-[10px] px-2 py-0.5 rounded border border-sky-500/50 text-frost bg-[#1b212f] font-mono">
                        Selected
                      </span>
                    )}
                  </div>
                </div>

                <h4 className="font-semibold text-frost text-sm">{v}</h4>

                {fleetLoading || !specs ? (
                  <p className="text-xs text-mist mt-2">Loading…</p>
                ) : (
                  <div className="mt-2 space-y-2 text-[11px] text-mist">
                    <div className="flex justify-between">
                      <span>Capacity</span>
                      <span className="text-frost/80 font-mono">{Number(specs.capacity).toLocaleString()} MT</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Draft</span>
                      <span className="text-frost/80 font-mono">{specs.draft} m</span>
                    </div>
                    <div className="flex justify-between">
                      <span>LOA / Beam</span>
                      <span className="text-frost/80 font-mono">{specs.loa || 200}m / {specs.beam || 32}m</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-hairline/60">
                      <span>Compatibility ({destination})</span>
                      {physicallyCompatible === true ? (
                        <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 size={12} /> Compatible
                        </span>
                      ) : physicallyCompatible === false ? (
                        <span className="text-coral font-semibold inline-flex items-center gap-1">
                          <AlertTriangle size={12} /> Exceeds Draft
                        </span>
                      ) : (
                        <span className="text-mist">Checking…</span>
                      )}
                    </div>

                    {physicallyCompatible === false && (
                      <p className="text-[10px] text-coral/90">
                        Draft {vesselD.toFixed(1)}m exceeds {destination}'s {portDraft.toFixed(1)}m port limit.
                      </p>
                    )}

                    {physicallyCompatible === true && voyages && voyages > 1 && (
                      <p className="text-[10px] text-amber/90">
                        Cargo fit: {voyages} voyages for {Number(cargoQty).toLocaleString()} MT.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div className="bg-panel2 border border-hairline rounded-lg px-3 py-2">
      <div className="text-[10px] text-mist">{label}</div>
      <div className="text-sm font-mono text-frost mt-0.5">{value}</div>
    </div>
  );
}
