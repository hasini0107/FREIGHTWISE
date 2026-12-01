import React, { useMemo, useState } from 'react';
import { Navigation2, Clock, Gauge, Anchor, Globe2 } from 'lucide-react';
import RouteMap from '../components/RouteMap.jsx';
import StatTile from '../components/StatTile.jsx';
import {
  ORIGIN_PORTS, DESTINATION_PORTS, DESTINATION_APPROACHES, TYPICAL_SPEED_KN, SEA_ROUTE_OPTIONS,
} from '../data/geo.js';
import { distanceNm, bearingDeg } from '../utils/geo.js';

export default function GlobalViewPage({
  origins, originInfo, originRoutes, marketData, destinationPorts,
}) {
  const [selOrigin, setSelOrigin] = useState(origins[0] || 'Australia');
  const [selDest, setSelDest] = useState('Paradip');
  const [selSeaRoute, setSelSeaRoute] = useState(0);

  const destinations = Object.keys(destinationPorts || DESTINATION_PORTS);
  const seaRoutes = SEA_ROUTE_OPTIONS[selOrigin] || [];
  const activeSeaRoute = seaRoutes[selSeaRoute] || seaRoutes[0];
  const routeOptions = seaRoutes.map((r, index) => ({
    ...r,
    index,
    distanceNm: routeDistanceNm(r.waypoints, selDest),
  }));

  const originMarkers = origins
    .filter((o) => ORIGIN_PORTS[o])
    .map((o) => ({
      key: o,
      name: `${o} (${ORIGIN_PORTS[o].port})`,
      lat: ORIGIN_PORTS[o].lat,
      lon: ORIGIN_PORTS[o].lon,
      active: o === selOrigin,
    }));

  const destMarkers = destinations
    .filter((d) => DESTINATION_PORTS[d])
    .map((d) => ({
      key: d,
      name: d,
      lat: DESTINATION_PORTS[d].lat,
      lon: DESTINATION_PORTS[d].lon,
      active: d === selDest,
    }));

  const route = useMemo(() => {
    const o = ORIGIN_PORTS[selOrigin];
    const d = DESTINATION_PORTS[selDest];
    if (!o || !d) return null;
    const nm = distanceNm(o, d);
    const brg = bearingDeg(o, d);
    const days = nm / TYPICAL_SPEED_KN / 24;
    return { nm, brg, days };
  }, [selOrigin, selDest]);

  const routeCode = originRoutes[selOrigin];
  const rateInfo = marketData[routeCode];
  const destSpecs = (destinationPorts || {})[selDest];

  return (
    <div className="space-y-6 animate-rise">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sky-400">
          <Globe2 size={18} />
          <span className="text-sm font-semibold text-frost">Global Maritime Route Network</span>
        </div>
        <span className="text-[11px] font-mono text-mist">{selOrigin} → {selDest} Maritime Corridor</span>
      </div>

      {/* Route Explorer Map */}
      <div className="bg-[#131722] border border-hairline rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-frost">Route Explorer</h3>
            <p className="text-[11px] text-mist mt-0.5">Simulated rates &amp; port bathymetry from the chartering engine</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LabeledSelect label="Origin" value={selOrigin} onChange={(v) => { setSelOrigin(v); setSelSeaRoute(0); }} options={origins} />
            <LabeledSelect label="Destination" value={selDest} onChange={setSelDest} options={destinations} />
            {seaRoutes.length > 0 && <LabeledSelect label="Sea Route" value={activeSeaRoute?.name || ''} onChange={(v) => setSelSeaRoute(Math.max(0, seaRoutes.findIndex((r) => r.name === v)))} options={seaRoutes.map((r) => r.name)} />}
          </div>
        </div>

        <RouteMap
          origins={originMarkers}
          destinations={destMarkers}
          height={480}
          routeWaypoints={activeSeaRoute ? [...activeSeaRoute.waypoints, DESTINATION_APPROACHES[selDest] || [19.5, 87.8], [DESTINATION_PORTS[selDest].lat, DESTINATION_PORTS[selDest].lon]] : null}
          vesselLabel={`${originInfo[selOrigin]?.vessel || 'Bulk Carrier'} · ${activeSeaRoute?.name || 'Sea corridor'}`}
        />

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-frost">Available Maritime Corridors</h4>
              <p className="text-[10px] text-mist">Alternative ocean fairways for {selOrigin} → {selDest}. Select one to plot waypoints.</p>
            </div>
            <span className="text-[11px] font-mono text-sky-400 font-medium">{routeOptions.length} routes</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {routeOptions.map((r) => (
              <button key={r.name} onClick={() => setSelSeaRoute(r.index)} className={`text-left rounded-lg border p-3 transition-colors ${r.index === selSeaRoute ? 'border-sky-500/40 bg-sky-500/10 text-frost' : 'border-hairline bg-[#1b212f]/50 hover:bg-[#1b212f] hover:border-hairlineStrong text-mist'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-frost">{r.name}</span>
                  <span className="text-[10px] font-mono font-medium text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded border border-sky-500/20">SEA</span>
                </div>
                <div className="mt-1 text-[11px] text-mist font-mono">Approx. {r.distanceNm.toFixed(0)} NM · Oceanic waypoint corridor</div>
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-hairline bg-[#1b212f]/40 px-3.5 py-2 text-[11px] text-mist flex items-center gap-2">
          <span className="text-sky-400 font-mono text-xs">ℹ</span>
          <span><strong className="text-frost font-medium">Sea-only routing:</strong> The selected vessel is visualized through ocean corridor waypoints and does not traverse land. Route choices are tactical planning visualizations.</span>
        </div>

        {route && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <StatTile icon={Navigation2} label="Fairway distance" value={`${route.nm.toFixed(0)} NM`} sub="Great-circle approximation" />
            <StatTile icon={Clock} label="Est. transit time" value={`${route.days.toFixed(1)} days`} sub={`At ~${TYPICAL_SPEED_KN} kn service speed`} tone="amber" />
            <StatTile icon={Gauge} label="Spot freight rate" value={rateInfo ? `$${rateInfo.current_rate.toFixed(2)}` : '—'} sub={`${selOrigin} corridor`} tone="frost" />
            <StatTile icon={Anchor} label="Discharge max draft" value={destSpecs ? `${destSpecs.draft} m` : '—'} sub={`${selDest} berth limit`} />
            <StatTile icon={Anchor} label="Berth queue" value={destSpecs?.max_vessels_at_port ? `${destSpecs.max_vessels_at_port} vessels` : '—'} sub="Operational capacity" tone="amber" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#131722] border border-hairline rounded-xl p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-mist mb-3">Origin Loading Corridors</h3>
          <div className="space-y-2">
            {origins.map((o) => (
              <button
                key={o}
                onClick={() => setSelOrigin(o)}
                className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-xs border transition-colors
                  ${o === selOrigin ? 'border-sky-500/40 bg-sky-500/10 text-frost font-medium' : 'border-hairline bg-[#1b212f]/50 text-mist hover:bg-[#1b212f] hover:text-frost'}`}
              >
                <span>{o}{ORIGIN_PORTS[o] ? ` · ${ORIGIN_PORTS[o].port}` : ''}</span>
                <span className="text-[11px] font-mono text-mist">{originInfo[o]?.vessel}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="bg-[#131722] border border-hairline rounded-xl p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-mist mb-3">East Coast India Discharge Terminals</h3>
          <div className="space-y-2">
            {destinations.map((d) => {
              const specs = (destinationPorts || {})[d];
              return (
                <button
                  key={d}
                  onClick={() => setSelDest(d)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-xs border transition-colors
                    ${d === selDest ? 'border-sky-500/40 bg-sky-500/10 text-frost font-medium' : 'border-hairline bg-[#1b212f]/50 text-mist hover:bg-[#1b212f] hover:text-frost'}`}
                >
                  <span>{d}</span>
                  <span className="text-[11px] font-mono text-mist">{specs ? `${specs.draft}m draft · ${Number(specs.capacity).toLocaleString()} MT` : '—'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function routeDistanceNm(waypoints, destination) {
  if (!Array.isArray(waypoints) || waypoints.length < 2) return 0;
  const final = DESTINATION_PORTS[destination];
  const pts = final ? [...waypoints, [final.lat, final.lon]] : waypoints;
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    total += distanceNm({ lat: pts[i - 1][0], lon: pts[i - 1][1] }, { lat: pts[i][0], lon: pts[i][1] });
  }
  return total;
}

function LabeledSelect({ label, value, onChange, options }) {
  return (
    <label className="flex items-center gap-2 text-xs text-mist">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-[#1b212f] border border-hairline text-xs rounded-lg px-3 py-1.5 text-frost focus:outline-none focus:border-sky-500/50"
      >
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
