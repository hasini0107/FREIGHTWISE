import React, { useMemo, useState } from 'react';
import { Navigation2, Clock, Gauge, Anchor, Info, Globe2, Compass, Ship, Route as RouteIcon } from 'lucide-react';
import IconChip from '../components/IconChip.jsx';
import RouteMap from '../components/RouteMap.jsx';
import StatTile from '../components/StatTile.jsx';
import OceanPageBanner from '../components/OceanPageBanner.jsx';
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
  const rateInfo = (marketData?.routes && marketData.routes[routeCode]) || marketData?.[routeCode];
  const destSpecs = (destinationPorts || {})[selDest];

  return (
    <div className="space-y-6 animate-rise">
      <OceanPageBanner
        icon={Globe2}
        tone="sky"
        eyebrow="Oceanic corridor network"
        title="Global Maritime Route Explorer"
        subtitle="Open-ocean sea lanes, strait chokepoints, and Bay of Bengal coastal approaches into East Coast India."
        meta={`${selOrigin} → ${selDest} corridor`}
      />

      {/* Route Explorer Map */}
      <div className="bg-white border border-hairline rounded-xl p-5 space-y-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <IconChip icon={RouteIcon} tone="sky" size="md" />
            <div>
              <h3 className="text-[16px] font-bold text-[#1b3a5c]">Route explorer</h3>
              <p className="text-[13.5px] font-medium text-[#334155] mt-0.5">Simulated rates &amp; port bathymetry from the chartering engine</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LabeledSelect label="Origin" value={selOrigin} onChange={(v) => { setSelOrigin(v); setSelSeaRoute(0); }} options={origins} />
            <LabeledSelect label="Destination" value={selDest} onChange={setSelDest} options={destinations} />
            {seaRoutes.length > 0 && <LabeledSelect label="Sea route" value={activeSeaRoute?.name || ''} onChange={(v) => setSelSeaRoute(Math.max(0, seaRoutes.findIndex((r) => r.name === v)))} options={seaRoutes.map((r) => r.name)} />}
          </div>
        </div>

        <RouteMap
          origins={originMarkers}
          destinations={destMarkers}
          height={460}
          routeWaypoints={activeSeaRoute ? [...activeSeaRoute.waypoints, DESTINATION_APPROACHES[selDest] || [19.5, 87.8], [DESTINATION_PORTS[selDest].lat, DESTINATION_PORTS[selDest].lon]] : null}
          vesselLabel={`${originInfo[selOrigin]?.vessel || 'Bulk Carrier'} · ${activeSeaRoute?.name || 'Sea corridor'}`}
        />

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <IconChip icon={Compass} tone="violet" size="sm" />
              <div>
                <h4 className="text-[15px] font-bold text-[#1b3a5c]">Available maritime corridors</h4>
                <p className="text-[13.5px] font-medium text-[#334155]">Alternative ocean fairways for {selOrigin} → {selDest}. Select one to plot waypoints.</p>
              </div>
            </div>
            <span className="text-xs font-mono text-mist">{routeOptions.length} routes</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {routeOptions.map((r) => {
              const active = r.index === selSeaRoute;
              return (
                <button
                  key={r.name}
                  type="button"
                  onClick={() => setSelSeaRoute(r.index)}
                  className={`text-left rounded-xl border p-3 transition-colors ${
                    active
                      ? 'border-[#0c2d42] bg-[#eaf4fb] text-[#0c2d42] ring-1 ring-[#0c2d42]/10'
                      : 'border-hairline bg-[#f8fafc] hover:bg-[#eaf4fb] text-frost hover:text-[#0c2d42]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{r.name}</span>
                    <span className={`text-[12px] font-mono font-semibold px-2 py-0.5 rounded border ${
                      active ? 'bg-[#0c2d42] text-white border-[#0c2d42]' : 'bg-white text-mist border-hairline'
                    }`}>SEA</span>
                  </div>
                  <div className="mt-1 text-[12.5px] text-dim font-mono tabular-nums">Approx. {r.distanceNm.toFixed(0)} NM · Oceanic waypoint corridor</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-hairline bg-[#fafafa] px-3.5 py-2.5 text-xs text-mist flex items-center gap-2">
          <Info size={16} strokeWidth={1.9} className="text-[#2563eb] shrink-0" />
          <span><strong className="text-frost font-medium">Sea-only routing:</strong> The selected vessel is visualized through ocean corridor waypoints and does not traverse land. Route choices are tactical planning visualizations.</span>
        </div>

        {route && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <StatTile tone="blue" icon={Navigation2} label="Fairway distance" value={`${route.nm.toFixed(0)} NM`} sub="Great-circle approximation" />
            <StatTile tone="violet" icon={Clock} label="Est. transit time" value={`${route.days.toFixed(1)} days`} sub={`At ~${TYPICAL_SPEED_KN} kn service speed`} />
            <StatTile tone="teal" icon={Gauge} label="Spot freight rate" value={rateInfo ? `$${rateInfo.current_rate.toFixed(2)}` : '—'} sub={`${selOrigin} corridor`} />
            <StatTile tone="amber" icon={Anchor} label="Discharge max draft" value={destSpecs ? `${destSpecs.draft} m` : '—'} sub={`${selDest} berth limit`} />
            <StatTile tone="rose" icon={Anchor} label="Berth queue" value={destSpecs?.max_vessels_at_port ? `${destSpecs.max_vessels_at_port} vessels` : '—'} sub="Operational capacity" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-hairline rounded-xl p-5 shadow-card">
          <h3 className="flex items-center gap-2.5 text-[15px] font-bold text-[#1b3a5c] mb-3"><IconChip icon={Ship} tone="teal" size="sm" />Origin loading corridors</h3>
          <div className="space-y-2">
            {origins.map((o) => {
              const active = o === selOrigin;
              return (
                <button
                  key={o}
                  type="button"
                  onClick={() => setSelOrigin(o)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-3 text-[14px] border transition-colors ${
                    active
                      ? 'border-[#0c2d42] bg-[#eaf4fb] text-[#0c2d42] font-semibold'
                      : 'border-hairline bg-[#f8fafc] hover:bg-[#eaf4fb] text-frost hover:text-[#0c2d42]'
                  }`}
                >
                  <span>{o}{ORIGIN_PORTS[o] ? ` · ${ORIGIN_PORTS[o].port}` : ''}</span>
                  <span className="text-[13.5px] font-mono font-bold text-frost">{originInfo[o]?.vessel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-hairline rounded-xl p-5 shadow-card">
          <h3 className="flex items-center gap-2.5 text-[15px] font-bold text-[#1b3a5c] mb-3"><IconChip icon={Anchor} tone="amber" size="sm" />East Coast India discharge terminals</h3>
          <div className="space-y-2">
            {destinations.map((d) => {
              const specs = (destinationPorts || {})[d];
              const active = d === selDest;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelDest(d)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-3 text-[14px] border transition-colors ${
                    active
                      ? 'border-[#0c2d42] bg-[#eaf4fb] text-[#0c2d42] font-semibold'
                      : 'border-hairline bg-[#f8fafc] hover:bg-[#eaf4fb] text-frost hover:text-[#0c2d42]'
                  }`}
                >
                  <span>{d}</span>
                  <span className="text-[13.5px] font-mono font-bold text-frost tabular-nums">{specs ? `${specs.draft}m draft · ${Number(specs.capacity).toLocaleString()} MT` : '—'}</span>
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
        className="bg-white border border-hairlineStrong text-xs rounded-lg px-3 py-1.5 text-frost focus:outline-none focus:border-neutral-500"
      >
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
