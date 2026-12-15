import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import {
  Ship, Radar, CheckCircle2, AlertTriangle, Search,
  CalendarDays, Compass, Route, ShieldCheck, ShieldAlert, XCircle
} from 'lucide-react';
import RouteMap from '../components/RouteMap.jsx';
import OceanPageBanner from '../components/OceanPageBanner.jsx';
import {
  ORIGIN_PORTS, DESTINATION_PORTS, DESTINATION_APPROACHES, SEA_ROUTE_OPTIONS,
  TYPICAL_SPEED_KN,
} from '../data/geo.js';
import { bearingDeg, distanceNm, stableDemoValue } from '../utils/geo.js';
import SPEC_DOC from '../data/portSpecs.json';
import { parseCargoQty, formatCargoQty } from '../utils/cargo.js';

const VESSEL_TYPES = ['Handysize', 'Supramax', 'Panamax', 'Capesize'];

const FALLBACK_VESSEL_SPECS = Object.fromEntries(
  VESSEL_TYPES.map((v) => {
    const spec = SPEC_DOC.vessel_classes[v];
    return [v, { capacity: spec.capacity, draft: spec.draft, loa: spec.loa, beam: spec.beam, speed: spec.speed }];
  }),
);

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
  destinations = Object.keys(DESTINATION_PORTS),
}) {
  const [fleet, setFleet] = useState(FALLBACK_VESSEL_SPECS);
  const [fleetLoading, setFleetLoading] = useState(false);
  const [portSpecs, setPortSpecs] = useState({});

  const [origin, setOrigin] = useState('Australia');
  const [destination, setDestination] = useState(
    destinations.includes('Paradip') ? 'Paradip' : (destinations[0] || 'Paradip'),
  );
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);

  const [selectedVesselClass, setSelectedVesselClass] = useState('Capesize');
  const [activeVessel, setActiveVessel] = useState(DEFAULT_CLASS_VESSELS.Capesize);

  const [cargoInput, setCargoInput] = useState('90,000');
  const [recommendation, setRecommendation] = useState(null);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState(null);

  const [bookingDate, setBookingDate] = useState('2026-09-18');
  const [vesselSearch, setVesselSearch] = useState('');
  const [availability, setAvailability] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(null);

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

  useEffect(() => {
    let cancelled = false;
    const fallbackPorts = SPEC_DOC.ports;
    setPortSpecs(fallbackPorts);
    axios.get(`${apiBase}/api/destination-ports`, { timeout: 5000 })
      .then((res) => {
        if (!cancelled && res.data && Object.keys(res.data).length) setPortSpecs(res.data);
      })
      .catch((err) => console.error('Error loading destination port limits:', err));
    return () => { cancelled = true; };
  }, [apiBase]);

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
      const suitable = res.data?.suitable_vessels || res.data;
      if (suitable?.error) {
        setRecommendation(null);
        setRecError(suitable.error);
      } else {
        setRecommendation(res.data);
        const vType = suitable?.vessel_type;
        if (vType && DEFAULT_CLASS_VESSELS[vType]) {
          setSelectedVesselClass(vType);
          setActiveVessel((prev) => ({
            ...DEFAULT_CLASS_VESSELS[vType],
            ...suitable,
            name: prev?.type === vType ? prev.name : DEFAULT_CLASS_VESSELS[vType].name,
            imo: prev?.type === vType ? prev.imo : DEFAULT_CLASS_VESSELS[vType].imo,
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

  useEffect(() => {
    runMatch(cargoInput, destination);
    /* eslint-disable-next-line */
  }, [destination]);

  useEffect(() => {
    runMatch(cargoInput, destination);
    /* eslint-disable-next-line */
  }, [apiBase]);

  const checkAvailability = async (queryOverride) => {
    setAvailabilityLoading(true);
    setAvailabilityError(null);
    const query = (queryOverride !== undefined ? queryOverride : vesselSearch).trim();
    try {
      const res = await axios.get(`${apiBase}/api/vessel-availability`, {
        params: {
          date: bookingDate,
          destination,
          query: query || undefined,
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

  const handleSelectVesselClass = (vClass) => {
    setSelectedVesselClass(vClass);
    const defaultV = DEFAULT_CLASS_VESSELS[vClass] || DEFAULT_CLASS_VESSELS.Panamax;
    setActiveVessel(defaultV);
    setVesselSearch(defaultV.name);
    checkAvailability(defaultV.name);
  };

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

  const activePort = portSpecs[destination] || { draft: 10.5, max_loa: 260.0, max_beam: 40.0 };
  const portDraftLimit = Number(activePort.draft || 10.5);
  const portLoaLimit = Number(activePort.max_loa || 280.0);
  const portBeamLimit = Number(activePort.max_beam || 45.0);

  const vesselDraft = Number(activeVessel.draft || fleet[selectedVesselClass]?.draft || 11.0);
  const vesselLoa = Number(activeVessel.loa || fleet[selectedVesselClass]?.loa || 225.0);
  const vesselBeam = Number(activeVessel.beam || fleet[selectedVesselClass]?.beam || 32.2);

  const ukcMargin = SPEC_DOC.ukc_margin_m || 0.5;
  const availableDraft = Number((portDraftLimit - ukcMargin).toFixed(2));
  const draftOk = vesselDraft <= availableDraft + 1e-9;
  const loaOk = vesselLoa <= portLoaLimit;
  const beamOk = vesselBeam <= portBeamLimit;
  const isFullyCompatible = draftOk && loaOk && beamOk;
  const draftMargin = Number((availableDraft - vesselDraft).toFixed(2));

  const originPortData = ORIGIN_PORTS[origin] || ORIGIN_PORTS.Australia;
  const destPortData = DESTINATION_PORTS[destination] || DESTINATION_PORTS.Paradip;
  const availableSeaRoutes = SEA_ROUTE_OPTIONS[origin] || SEA_ROUTE_OPTIONS.Australia || [];
  const currentSeaRoute = availableSeaRoutes[selectedRouteIdx] || availableSeaRoutes[0] || { waypoints: [] };

  const fullRouteWaypoints = useMemo(() => {
    if (!currentSeaRoute.waypoints || !currentSeaRoute.waypoints.length) return null;
    const pts = currentSeaRoute.waypoints.slice();
    const approach = DESTINATION_APPROACHES[destination] || [19.5, 87.8];
    pts.push(approach);
    pts.push([destPortData.lat, destPortData.lon]);
    return pts;
  }, [currentSeaRoute, destination, destPortData]);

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

  const matchedSuitability = recommendation?.suitable_vessels || recommendation;

  return (
    <div className="space-y-6 animate-rise">

      <OceanPageBanner
        icon={Radar}
        tone="violet"
        eyebrow="Deep-sea fleet & berth clearance"
        title="Fleet Registry & Physical Feasibility"
        subtitle="Evaluate hull draft, LOA, and beam against port bathymetry across 24 bulk carriers and 7 East Coast Indian terminals."
        meta="Non-AIS prototype schedules"
      />

      <div role="note" className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-4 py-3 text-[13.5px] text-[#7c2d12]" data-testid="not-ais-banner">
        <strong>Prototype data, not live AIS.</strong> Vessel records, positions, ETAs and voyage progress on this page are
        deterministic demonstration values. Specifications (draft, LOA, beam) follow real vessel classes, but nothing here
        reflects where a real ship is. Connect an AIS or broker feed before any commercial use.
      </div>

      {/* Corridor & Route Controls Bar */}
      <div className="bg-white border border-hairline rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-card">
        <div className="flex items-center gap-2 text-frost">
          <Route size={16} strokeWidth={1.5} className="text-mist" />
          <span className="text-sm font-semibold text-frost">Maritime route corridor &amp; vessel selector</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-mist">
            Origin
            <select
              value={origin}
              onChange={(e) => { setOrigin(e.target.value); setSelectedRouteIdx(0); }}
              className="bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost focus:outline-none focus:border-neutral-500"
            >
              {origins.map((o) => <option key={o} value={o}>{o} ({ORIGIN_PORTS[o]?.port})</option>)}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs text-mist">
            Destination
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost focus:outline-none focus:border-neutral-500"
            >
              {destinations.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>

          {availableSeaRoutes.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-mist">
              Sea corridor
              <select
                value={selectedRouteIdx}
                onChange={(e) => setSelectedRouteIdx(Number(e.target.value))}
                className="bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost focus:outline-none focus:border-neutral-500"
              >
                {availableSeaRoutes.map((r, idx) => (
                  <option key={r.name} value={idx}>{r.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* Tracked vessel & interactive Route Map */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="bg-white border border-hairline rounded-xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-mist font-medium font-mono">
                <Radar size={14} strokeWidth={1.5} /> Active tracked vessel
              </span>
              <span className={`text-[12.5px] px-2.5 py-0.5 rounded-full font-mono font-medium border ${
                isFullyCompatible
                  ? 'border-[#99f6e4] text-[#0f766e] bg-[#ccfbf1]'
                  : 'border-[#fecaca] text-[#b91c1c] bg-[#fee2e2]'
              }`}>
                {isFullyCompatible ? 'Port compatible' : 'Port incompatible'}
              </span>
            </div>

            <div className="flex items-center gap-3 mb-2">
              <span className="w-10 h-10 rounded-lg bg-raised border border-hairline flex items-center justify-center text-frost shrink-0">
                <Ship size={18} strokeWidth={1.5} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-frost truncate">{activeVessel.name}</h3>
                <p className="text-xs text-mist font-mono">
                  {activeVessel.type} · IMO {activeVessel.imo} · {Number(activeVessel.capacity).toLocaleString()} MT
                </p>
              </div>
            </div>

            {/* Quick Vessel Class Buttons */}
            <div className="mt-3">
              <p className="text-xs text-dim mb-1.5 font-medium">Switch vessel class</p>
              <div className="grid grid-cols-4 gap-1.5">
                {VESSEL_TYPES.map((vClass) => (
                  <button
                    key={vClass}
                    type="button"
                    onClick={() => handleSelectVesselClass(vClass)}
                    className={`text-xs py-1.5 px-1 rounded-lg border font-medium transition-colors text-center ${
                      selectedVesselClass === vClass
                        ? 'border-[#0c2d42] bg-[#0c2d42] text-white'
                        : 'border-[#cde5f5] bg-[#eaf4fb] text-[#0c2d42] hover:bg-[#dbeeff]'
                    }`}
                  >
                    {vClass}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
              <Field label="Operating speed" value={`${activeVessel.speed_knots || 12.8} kn`} />
              <Field label="Compass course" value={`${course}°`} />
              <Field label="Voyage distance" value={`${routeMetrics.distanceNm.toLocaleString()} NM`} />
              <Field label="Est. transit time" value={`${routeMetrics.days} days`} />
              <Field label="Origin port" value={`${originPortData.port}`} />
              <Field label="Destination port" value={destination} />
            </div>

            {/* Berth Compatibility Check */}
            <div className="mt-4 p-3 rounded-xl border border-hairline bg-[#fafafa] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-frost flex items-center gap-1.5">
                  {isFullyCompatible ? <ShieldCheck size={14} strokeWidth={1.6} className="text-[#0f766e]" /> : <ShieldAlert size={14} strokeWidth={1.6} className="text-[#b91c1c]" />}
                  Berth check ({destination})
                </span>
                <span className={`text-[12.5px] font-mono font-semibold tabular-nums ${draftMargin >= 0 ? 'text-[#0f766e]' : 'text-[#b91c1c]'}`}>
                  {draftMargin >= 0 ? `+${draftMargin}m net UKC` : `${draftMargin}m deficit`}
                </span>
              </div>

              <div className="text-[12.5px] space-y-1 text-mist font-mono tabular-nums">
                <div className="flex justify-between">
                  <span>Draft: {vesselDraft}m vs {availableDraft}m avail.</span>
                  <span className={`font-semibold flex items-center gap-1 ${draftOk ? 'text-[#0f766e]' : 'text-[#b91c1c]'}`}>
                    {draftOk ? <><CheckCircle2 size={11} strokeWidth={1.6} /> Safe</> : <><XCircle size={11} strokeWidth={1.6} /> Exceeds</>}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>LOA: {vesselLoa}m vs max {portLoaLimit}m</span>
                  <span className={`font-semibold flex items-center gap-1 ${loaOk ? 'text-[#0f766e]' : 'text-[#b91c1c]'}`}>
                    {loaOk ? <><CheckCircle2 size={11} strokeWidth={1.6} /> Safe</> : <><XCircle size={11} strokeWidth={1.6} /> Exceeds</>}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Beam: {vesselBeam}m vs max {portBeamLimit}m</span>
                  <span className={`font-semibold flex items-center gap-1 ${beamOk ? 'text-[#0f766e]' : 'text-[#b91c1c]'}`}>
                    {beamOk ? <><CheckCircle2 size={11} strokeWidth={1.6} /> Safe</> : <><XCircle size={11} strokeWidth={1.6} /> Exceeds</>}
                  </span>
                </div>
              </div>

              {!isFullyCompatible && (
                <p className="text-[12.5px] text-[#9a3412] pt-1.5 border-t border-hairline leading-snug flex items-start gap-1.5">
                  <AlertTriangle size={13} strokeWidth={1.6} className="shrink-0 mt-0.5 text-[#9a3412]" />
                  <span>{activeVessel.type} exceeds {destination} constraints. Recommend Gangavaram (14.0m) or Sagar-Sandheads (15.0m).</span>
                </p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs text-mist mb-1 font-mono tabular-nums">
              <span>Simulated voyage progress</span>
              <span className="text-frost font-medium">{progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#e2e8f0] overflow-hidden">
              <div className="h-full bg-[#0c2d42] rounded-full" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>

        {/* Dynamic Route Map */}
        <div className="xl:col-span-2 flex flex-col">
          <div className="bg-white border border-hairline rounded-xl p-4 flex-1 flex flex-col shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h4 className="text-sm font-semibold text-frost">Maritime sea corridor visualization</h4>
                <p className="text-xs text-mist">{currentSeaRoute.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-2 py-0.5 rounded-md border border-hairline bg-raised text-mist tabular-nums">
                  {fullRouteWaypoints ? `${fullRouteWaypoints.length} waypoints` : 'Ocean route'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-md border border-hairline bg-raised text-mist font-mono tabular-nums">
                  {routeMetrics.distanceNm.toLocaleString()} NM
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-3">
              {availableSeaRoutes.map((r, i) => (
                <button
                  key={r.name}
                  type="button"
                  onClick={() => setSelectedRouteIdx(i)}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-colors text-left ${
                    selectedRouteIdx === i
                      ? 'border-[#0c2d42] bg-[#0c2d42] text-white font-medium'
                      : 'border-[#cde5f5] bg-[#eaf4fb] text-[#0c2d42] hover:bg-[#dbeeff]'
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

            <div className="mt-3 flex flex-wrap items-center justify-between text-xs text-mist gap-2">
              <span className="flex items-center gap-1.5">
                <Compass size={13} strokeWidth={1.5} className="text-dim" />
                Planning maritime fairway avoiding shallow headlands &amp; land polygons.
              </span>
              <span className="font-mono tabular-nums">Laden speed ~{activeVessel.speed_knots || 12.8} kn</span>
            </div>
          </div>
        </div>
      </div>

      {/* Cargo Vessel Optimization Engine */}
      <div className="bg-white border border-hairline rounded-xl p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-frost">Cargo vessel optimization engine</h3>
            <p className="text-xs text-mist mt-0.5">
              Determines optimal vessel class and voyage breakdown for your cargo volume against destination port draft limits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost focus:outline-none focus:border-neutral-500"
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
              placeholder="e.g. 180,000"
              className="w-36 bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost font-mono focus:outline-none focus:border-neutral-500"
            />
            <button
              type="button"
              onClick={() => runMatch(cargoInput, destination)}
              disabled={recLoading}
              className="rounded-lg bg-[#0c2d42] hover:bg-[#092233] text-white font-semibold text-xs px-4 py-1.5 transition-colors disabled:opacity-60"
            >
              {recLoading ? 'Matching…' : 'Match vessel'}
            </button>
          </div>
        </div>

        {recError && (
          <p className="text-xs text-[#b91c1c] flex items-center gap-2 mb-3"><AlertTriangle size={14} strokeWidth={1.5} /> {recError}</p>
        )}

        {matchedSuitability && matchedSuitability.vessel_type && (
          <div className="flex items-center gap-3 bg-[#f8fbfd] border border-[#cde5f5] rounded-lg p-3.5">
            <span className="w-8 h-8 rounded-lg bg-[#ccfbf1] border border-[#99f6e4] flex items-center justify-center text-[#0f766e] shrink-0">
              <CheckCircle2 size={16} strokeWidth={1.6} />
            </span>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-frost font-medium">
                  {matchedSuitability.vessel_type} is recommended for {Number(matchedSuitability.cargo_qty || parseCargoQty(cargoInput) || 0).toLocaleString()} MT to {matchedSuitability.destination || destination}
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectVesselClass(matchedSuitability.vessel_type)}
                  className="text-xs bg-[#eaf4fb] hover:bg-[#dbeeff] text-[#0c2d42] border border-[#cde5f5] rounded-md px-2.5 py-1 font-medium transition-colors"
                >
                  Track on map →
                </button>
              </div>
              <p className="text-xs text-dim mt-0.5 font-mono tabular-nums">
                Capacity {Number(matchedSuitability.capacity || 0).toLocaleString()} MT · Draft {matchedSuitability.draft}m ·
                {' '}Port compatible · {matchedSuitability.voyages_required || 1} voyage(s)
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Prototype Vessel Registry & Availability Search */}
      <div className="bg-white border border-hairline rounded-xl p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-frost flex items-center gap-2">
              <CalendarDays size={16} strokeWidth={1.5} className="text-mist" />
              Prototype vessel registry &amp; availability search
            </h3>
            <p className="text-xs text-mist mt-1 max-w-2xl">
              Check vessel existence, date availability schedule, and port draft compatibility. Click any row below to inspect and track it.
            </p>
          </div>
          <span className="text-[12.5px] px-2 py-0.5 rounded-md border border-hairline text-mist bg-raised font-mono">
            Prototype fleet registry
          </span>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          <input
            type="date"
            value={bookingDate}
            onChange={(e) => setBookingDate(e.target.value)}
            className="bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost font-mono outline-none"
          />
          <select
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost outline-none"
          >
            {destinations.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <div className="flex items-center bg-white border border-hairlineStrong rounded-lg overflow-hidden flex-1 min-w-[220px]">
            <Search size={14} strokeWidth={1.5} className="ml-3 text-dim" />
            <input
              value={vesselSearch}
              onChange={(e) => setVesselSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && checkAvailability()}
              placeholder="Search vessel by name or IMO"
              className="w-full bg-transparent text-xs px-2.5 py-1.5 text-frost outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => checkAvailability()}
            disabled={availabilityLoading}
            className="rounded-lg bg-[#0c2d42] hover:bg-[#092233] text-white font-semibold text-xs px-4 py-1.5 transition-colors disabled:opacity-60"
          >
            {availabilityLoading ? 'Checking…' : 'Check availability'}
          </button>
        </div>

        {availabilityError && <p className="text-xs text-frost mb-3">{availabilityError}</p>}

        {availability && (
          <div className="space-y-3">
            {vesselSearch.trim() && (() => {
              const found = availability.vessel_found;
              const available = availability.requested_vessel_available;
              const portCompat = availability.requested_vessel_port_compatible;

              let outcomeLabel, outcomeDesc;

              if (!found) {
                outcomeLabel = 'Outcome C: Vessel not found';
                outcomeDesc = `"${vesselSearch.trim()}" was not found in the prototype vessel registry. Verify the name or IMO number.`;
              } else if (found && !available) {
                outcomeLabel = 'Outcome B: Found — not available on date';
                outcomeDesc = `Vessel found in registry but committed on charter or maintenance on ${availability.booking_date}.`;
              } else if (found && available && portCompat === false) {
                outcomeLabel = 'Outcome D: Available — port incompatible';
                outcomeDesc = `Vessel is open on ${availability.booking_date}, but dimensions exceed ${destination} permissible draft/LOA limits.`;
              } else {
                outcomeLabel = 'Outcome A/E: Found — available & port compatible';
                outcomeDesc = `Vessel found, available on ${availability.booking_date}, and compatible with ${destination} port constraints.`;
              }

              return (
                <div className="rounded-xl border border-hairlineStrong bg-[#fafafa] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-frost">{outcomeLabel}</div>
                    {found && availability.requested_vessel_detail && (
                      <button
                        type="button"
                        onClick={() => handleSelectSpecificVessel({
                          name: availability.requested_vessel_detail.name || vesselSearch.trim(),
                          ...availability.requested_vessel_detail
                        })}
                        className="text-xs bg-[#eaf4fb] hover:bg-[#dbeeff] text-[#0c2d42] border border-[#cde5f5] rounded-md px-2.5 py-1 font-medium transition-colors"
                      >
                        Set as active tracked vessel →
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-mist mt-1">{outcomeDesc}</div>
                  <div className="text-xs text-dim mt-1">Queried: <span className="text-frost font-medium">{vesselSearch.trim()}</span> · Booking date: {availability.booking_date}</div>
                  {availability.requested_vessel_detail && (
                    <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {availability.requested_vessel_detail.imo && <div className="bg-white border border-hairline rounded p-2"><span className="text-dim block text-[12.5px]">IMO</span><div className="text-frost font-mono">{availability.requested_vessel_detail.imo}</div></div>}
                      {availability.requested_vessel_detail.type && <div className="bg-white border border-hairline rounded p-2"><span className="text-dim block text-[12.5px]">Type</span><div className="text-frost">{availability.requested_vessel_detail.type}</div></div>}
                      {availability.requested_vessel_detail.capacity && <div className="bg-white border border-hairline rounded p-2"><span className="text-dim block text-[12.5px]">Capacity</span><div className="text-frost font-mono tabular-nums">{Number(availability.requested_vessel_detail.capacity).toLocaleString()} MT</div></div>}
                      {availability.requested_vessel_detail.draft && <div className="bg-white border border-hairline rounded p-2"><span className="text-dim block text-[12.5px]">Draft</span><div className="text-frost font-mono tabular-nums">{availability.requested_vessel_detail.draft}m</div></div>}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Field label="Available vessels" value={availability.available_count ?? 0} />
              <Field label="Fleet evaluated" value={availability.fleet_count || availability.total_fleet_count || 24} />
              <Field label="Booking date" value={availability.booking_date || bookingDate} />
              <Field label="Destination port" value={destination} />
            </div>

            {/* Interactive Vessel Registry Table */}
            <div className="overflow-x-auto rounded-xl border border-hairline">
              <table className="w-full text-xs">
                <thead className="bg-[#fafafa] text-mist border-b border-hairline">
                  <tr>
                    <th className="text-left px-3 py-2.5 font-medium">Vessel name</th>
                    <th className="text-left px-3 py-2.5 font-medium">Class</th>
                    <th className="text-left px-3 py-2.5 font-medium">Capacity</th>
                    <th className="text-left px-3 py-2.5 font-medium">Draft</th>
                    <th className="text-left px-3 py-2.5 font-medium">Date status</th>
                    <th className="text-left px-3 py-2.5 font-medium">Port compatibility ({destination})</th>
                    <th className="text-right px-3 py-2.5 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(availability.vessels || []).map((v) => {
                    const isSelected = activeVessel.name === v.name;
                    const statusBadge =
                      v.status === 'Available'
                        ? 'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]'
                        : v.status === 'On Charter'
                          ? 'bg-[#eaf4fb] text-[#0369a1] border-[#cde5f5]'
                          : v.status === 'Under Maintenance'
                            ? 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]'
                            : 'bg-[#f1f5f9] text-[#475569] border-[#e2e8f0]';
                    return (
                      <tr
                        key={v.imo}
                        onClick={() => handleSelectSpecificVessel(v)}
                        className={`border-t border-hairline cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#f0f7fc]' : 'hover:bg-[#f8fafc]'
                        }`}
                      >
                        <td className="px-3 py-2.5 text-frost font-medium">
                          {v.name}
                          <div className="text-[12.5px] text-dim font-mono">IMO {v.imo} · {v.current_port || 'En route'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-mist">{v.type}</td>
                        <td className="px-3 py-2.5 text-mist font-mono tabular-nums">{Number(v.capacity).toLocaleString()} MT</td>
                        <td className="px-3 py-2.5 text-mist font-mono tabular-nums">{v.draft} m</td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-block text-[12.5px] font-medium px-2.5 py-0.5 rounded-full border ${statusBadge}`}>
                            {v.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          {v.port_compatible ? (
                            <span className="inline-flex items-center gap-1 text-[12.5px] font-medium px-2.5 py-0.5 rounded-full border bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]">
                              <CheckCircle2 size={11} strokeWidth={1.6} /> Compatible
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[12.5px] font-medium px-2.5 py-0.5 rounded-full border bg-[#fee2e2] text-[#b91c1c] border-[#fecaca]">
                              <XCircle size={11} strokeWidth={1.6} /> Exceeds {destination} limit
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            className={`text-[12.5px] px-3 py-1 rounded-lg border transition-colors ${
                              isSelected
                                ? 'border-[#0c2d42] text-white bg-[#0c2d42] font-semibold'
                                : 'border-[#cde5f5] text-[#0c2d42] bg-[#eaf4fb] hover:bg-[#dbeeff] font-medium'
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
            <p className="text-[12.5px] text-dim">{availability.note || availability.disclaimer}</p>
          </div>
        )}
      </div>

      {/* Fleet — Ship Classes Available */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-frost">Fleet — ship classes available</h3>
          <span className="text-xs text-mist">Select a vessel class to test live port compatibility</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VESSEL_TYPES.map((v) => {
            const specs = fleet[v] || FALLBACK_VESSEL_SPECS[v];
            const isSelected = selectedVesselClass === v;
            const isBestMatch = matchedSuitability?.vessel_type === v;
            const port = portSpecs[destination] || activePort;
            const portDraft = Number(port?.draft || 10.5);
            const vesselD = Number(specs.draft);
            const portAvailDraft = Number((portDraft - ukcMargin).toFixed(2));
            const physicallyCompatible = Number.isFinite(portAvailDraft) && Number.isFinite(vesselD)
              ? vesselD <= portAvailDraft + 1e-9
              : null;
            const cargoQty = parseCargoQty(cargoInput);
            const voyages = cargoQty && Number(specs.capacity) > 0
              ? Math.ceil(cargoQty / Number(specs.capacity))
              : null;

            return (
              <div
                key={v}
                onClick={() => handleSelectVesselClass(v)}
                className={`bg-white border rounded-xl p-4 transition-colors cursor-pointer text-left shadow-card ${
                  isSelected
                    ? 'border-[#0c2d42] bg-[#f8fbfd] ring-1 ring-[#0c2d42]/15'
                    : isBestMatch
                      ? 'border-[#94a3b8] hover:bg-[#f8fafc]'
                      : 'border-hairline hover:bg-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                    isSelected ? 'bg-[#0c2d42] text-white border-[#0c2d42]' : 'bg-[#f8fafc] text-[#0c2d42] border-hairline'
                  }`}>
                    <Ship size={15} strokeWidth={1.5} />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isBestMatch && (
                      <span className="text-[12px] px-2 py-0.5 rounded-md border border-[#94a3b8] text-frost bg-white font-semibold font-mono">
                        Best match
                      </span>
                    )}
                    {isSelected && (
                      <span className="text-[12px] px-2 py-0.5 rounded-md bg-[#0c2d42] text-white font-semibold font-mono">
                        Selected
                      </span>
                    )}
                  </div>
                </div>

                <h4 className="font-semibold text-frost text-sm">{v}</h4>

                {fleetLoading || !specs ? (
                  <p className="text-xs text-mist mt-2">Loading…</p>
                ) : (
                  <div className="mt-2 space-y-2 text-xs text-mist">
                    <div className="flex justify-between">
                      <span>Capacity</span>
                      <span className="text-frost font-mono tabular-nums">{Number(specs.capacity).toLocaleString()} MT</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Draft</span>
                      <span className="text-frost font-mono tabular-nums">{specs.draft} m</span>
                    </div>
                    <div className="flex justify-between">
                      <span>LOA / Beam</span>
                      <span className="text-frost font-mono tabular-nums">{specs.loa || 200}m / {specs.beam || 32}m</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-hairline">
                      <span>Compatibility</span>
                      {physicallyCompatible === true ? (
                        <span className="bg-[#ccfbf1] text-[#0f766e] border border-[#99f6e4] rounded-full px-2.5 py-0.5 text-[12.5px] font-medium inline-flex items-center gap-1">
                          <CheckCircle2 size={11} strokeWidth={1.6} /> Compatible
                        </span>
                      ) : physicallyCompatible === false ? (
                        <span className="bg-[#ffedd5] text-[#9a3412] border border-[#fed7aa] rounded-full px-2.5 py-0.5 text-[12.5px] font-medium inline-flex items-center gap-1">
                          <AlertTriangle size={11} strokeWidth={1.6} /> Exceeds draft
                        </span>
                      ) : (
                        <span className="text-dim">Checking…</span>
                      )}
                    </div>

                    {physicallyCompatible === false && (
                      <p className="text-[12.5px] text-dim">
                        Draft {vesselD.toFixed(1)}m exceeds {destination} usable {portAvailDraft.toFixed(1)}m.
                      </p>
                    )}

                    {physicallyCompatible === true && voyages && voyages > 1 && (
                      <p className="text-[12.5px] text-mist font-mono tabular-nums">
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
    <div className="bg-[#fafafa] border border-hairline rounded-lg px-3 py-2">
      <div className="text-[12.5px] text-dim">{label}</div>
      <div className="text-sm font-mono text-frost mt-0.5 tabular-nums">{value}</div>
    </div>
  );
}
