import React, { useMemo, useState, useId } from 'react';
import {
  Plus, Minus, Navigation, Ship, MapPin, Radar,
} from 'lucide-react';
import { CONTINENTS } from '../data/worldContinents.js';
import { SEA_ROUTE_OPTIONS, DESTINATION_APPROACHES } from '../data/geo.js';

/**
 * 2D "Global Freight Intelligence" map — a dark, satellite-style world map
 * with glowing curved shipping routes and animated cargo-ship icons that
 * continuously travel from each origin toward India's East Coast.
 *
 * This is a pure SVG + HTML component (no WebGL, no external map tiles,
 * no new npm dependency), built on the same lon/lat data the rest of the
 * app already uses (`ORIGIN_PORTS` / `DESTINATION_PORTS` in data/geo.js,
 * passed down as the `origins` / `destinations` props — same shape the
 * previous 3D globe accepted). It does not call the backend or touch the
 * ML model; it only visualizes data the parent page already has.
 */

const VIEW_W = 1000;
const VIEW_H = 520;
// Cropped equirectangular range (skips the far poles) so the populated
// world fills the frame, matching a typical maritime-tracking map crop.
const LAT_MIN = -58;
const LAT_MAX = 78;

function project(lat, lon) {
  const x = ((lon + 180) / 360) * VIEW_W;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * VIEW_H;
  return [x, y];
}

function continentPath(points) {
  return `${points.map(([lon, lat], i) => {
    const [x, y] = project(lat, lon);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ')} Z`;
}

const CONTINENT_PATHS = CONTINENTS.map((c) => ({ ...c, d: continentPath(c.points) }));

// Stable route color per origin key — also drives the legend swatches.
const ORIGIN_COLORS = {
  Australia: '#F5A524',
  US: '#3B82F6',
  Brazil: '#C084FC',
  Mozambique: '#34D399',
  Indonesia: '#22D3EE',
};
const ORIGIN_DISPLAY = { US: 'USA' };
const INDIA_COLOR = '#FB7185';
const FALLBACK_COLOR = '#7C93B3';
// Rough relative distances -> varied animation timing so ships don't move
// in lockstep. Falls back to a middle value for any unlisted origin.
const ORIGIN_DURATION = {
  Australia: 24, US: 27, Brazil: 21, Mozambique: 17, Indonesia: 15,
};

function buildArc(x1, y1, x2, y2, bend = 1) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const bulge = Math.min(115, dist * 0.22) * bend;
  const cx = mx + nx * bulge;
  const cy = my + ny * bulge;
  return {
    d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
  };
}

export default function WorldFreightMap({
  height = 640,
  vessel = {}, // eslint-disable-line no-unused-vars -- kept for API compatibility with the previous GlobalMap; rendered by the parent's VesselInfoCard
  origins = [],
  destinations = [],
  originRoutes = {},
  selOrigin = null,
  selDest = null,
  seaRouteIndex = 0,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [zoom, setZoom] = useState(1);

  const indiaAnchor = useMemo(() => {
    if (!destinations.length) return { lat: 19.3, lon: 85.5 };
    const avgLat = destinations.reduce((s, d) => s + d.lat, 0) / destinations.length;
    const avgLon = destinations.reduce((s, d) => s + d.lon, 0) / destinations.length;
    return { lat: avgLat, lon: avgLon };
  }, [destinations]);

  const [indiaX, indiaY] = project(indiaAnchor.lat, indiaAnchor.lon);

  const routes = useMemo(() => origins.map((o, i) => {
    const [x1, y1] = project(o.lat, o.lon);
    const color = ORIGIN_COLORS[o.key] || FALLBACK_COLOR;
    const selected = o.key === selOrigin;
    const options = SEA_ROUTE_OPTIONS[o.key] || [];
    const corridor = options[selected ? seaRouteIndex : (i % Math.max(1, options.length))] || null;
    const selectedDestination = destinations.find((d) => d.key === selDest) || { lat: indiaAnchor.lat, lon: indiaAnchor.lon };
    const approach = DESTINATION_APPROACHES[selDest] || [selectedDestination.lat + 0.3, selectedDestination.lon + 1.2];
    const corridorPoints = corridor ? corridor.waypoints.slice() : [[o.lat, o.lon], [12, 88]];
    const last = corridorPoints[corridorPoints.length - 1];
    // All final legs are explicitly routed via an offshore approach point.
    const finalPoints = [...corridorPoints, approach, [selectedDestination.lat, selectedDestination.lon]];
    const points = finalPoints.map(([lat, lon]) => project(lat, lon));
    const destPoint = project(selectedDestination.lat, selectedDestination.lon);
    const d = points.length > 2
      ? `M ${points.map(([x,y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')}`
      : buildArc(x1, y1, destPoint[0], destPoint[1], i % 2 === 0 ? 1 : -1).d;
    const code = originRoutes[o.key];
    const displayName = ORIGIN_DISPLAY[o.key] || o.key;
    const duration = ORIGIN_DURATION[o.key] || 20;
    return {
      ...o,
      corridorName: corridor?.name || 'Sea corridor',
      x: x1,
      y: y1,
      color,
      d,
      code,
      displayName,
      duration,
      routeId: `rt-${uid}-${i}`,
    };
  }), [origins, destinations, indiaX, indiaY, indiaAnchor, originRoutes, selOrigin, selDest, seaRouteIndex, uid]);

  const activeDestKey = selDest;
  const destPoints = useMemo(() => destinations.map((d) => {
    const [x, y] = project(d.lat, d.lon);
    return { ...d, x, y };
  }), [destinations]);

  const zoomIn = () => setZoom((z) => Math.min(1.8, +(z + 0.2).toFixed(2)));
  const zoomOut = () => setZoom((z) => Math.max(0.8, +(z - 0.2).toFixed(2)));
  const resetZoom = () => setZoom(1);

  return (
    <div
      className="relative w-full rounded-3xl overflow-hidden border border-hairline shadow-card select-none h-[440px] sm:h-[540px] lg:h-[640px]"
      style={{ background: 'radial-gradient(ellipse 120% 90% at 42% 8%, #0E2A44 0%, #071626 45%, #030A14 100%)' }}
    >
      {/* Live indicator */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-1.5 rounded-full border border-hairline bg-[#131722]/80 backdrop-blur-md px-2.5 sm:px-3 py-1.5 z-20 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
        <span className="text-[9px] sm:text-[10px] font-medium tracking-wide text-sky-400 uppercase font-mono">Simulated · Global Freight</span>
      </div>

      {/* Zoom / view controls */}
      <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 flex flex-col gap-2 z-20">
        <MapButton icon={Plus} onClick={zoomIn} label="Zoom in" />
        <MapButton icon={Minus} onClick={zoomOut} label="Zoom out" />
        <MapButton icon={Navigation} onClick={resetZoom} label="Reset view" />
      </div>

      {/* Desktop legend — floats top-right over the map */}
      <div className="hidden lg:block absolute top-4 right-4 z-20 w-60">
        <RouteLegend routes={routes} />
      </div>

      {/* Map canvas: SVG (continents + routes + ships) + HTML label overlay,
          both positioned from the same lon/lat projection so they always
          line up, and both scaled together for the zoom control. */}
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{ transform: `scale(${zoom})`, transformOrigin: '50% 55%' }}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          <defs>
            <filter id={`glow-${uid}`} x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id={`softglow-${uid}`} x="-120%" y="-120%" width="340%" height="340%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            {CONTINENT_PATHS.map((c) => (
              <linearGradient key={c.name} id={`land-${uid}-${c.name}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={c.colors[0]} />
                <stop offset="1" stopColor={c.colors[1]} />
              </linearGradient>
            ))}
            <symbol id={`ship-${uid}`} viewBox="-14 -6 28 13">
              <g>
                <path
                  d="M -12,2.4 L 9,2.4 L 13,5.2 L 8,7 L -12,7 Z M -8,2.4 L -8,-2.6 L -4.2,-2.6 L -4.2,2.4 Z M -2.6,2.4 L -2.6,-4 L 1.4,-4 L 1.4,2.4 Z M 3,2.4 L 3,-1.8 L 6.2,-1.8 L 6.2,2.4 Z"
                  fill="#EAF3FF"
                  stroke="#0A1626"
                  strokeWidth="0.5"
                />
              </g>
            </symbol>
          </defs>

          {/* Graticule */}
          <g stroke="rgba(125,233,251,0.07)" strokeWidth="1">
            {Array.from({ length: 13 }, (_, i) => -180 + i * 30).map((lon) => {
              const [x] = project(0, lon);
              return <line key={`v${lon}`} x1={x} y1="0" x2={x} y2={VIEW_H} />;
            })}
            {Array.from({ length: 6 }, (_, i) => -50 + i * 25).map((lat) => {
              const [, y] = project(lat, 0);
              return <line key={`h${lat}`} x1="0" y1={y} x2={VIEW_W} y2={y} />;
            })}
          </g>

          {/* Landmasses */}
          <g opacity="0.92">
            {CONTINENT_PATHS.map((c) => (
              <path
                key={c.name}
                d={c.d}
                fill={`url(#land-${uid}-${c.name})`}
                stroke="rgba(142,222,200,0.28)"
                strokeWidth="1"
              />
            ))}
          </g>

          {/* Route arcs, glow halo + dashed flow line */}
          {routes.map((r) => (
            <g key={`route-${r.key}`}>
              <path d={r.d} fill="none" stroke={r.color} strokeWidth="4.5" opacity="0.12" filter={`url(#softglow-${uid})`} />
              <path
                id={r.routeId}
                d={r.d}
                fill="none"
                stroke={r.color}
                strokeWidth={r.key === selOrigin ? 2.6 : 1.8}
                strokeDasharray="1 7"
                strokeLinecap="round"
                opacity={r.key === selOrigin ? 0.95 : 0.65}
                filter={`url(#glow-${uid})`}
              />
            </g>
          ))}

          {/* Flow pulses — small glowing blips riding each route, on top
              of the ship, to sell the "actively moving freight" feel. */}
          {routes.map((r) => (
            <circle key={`pulse-${r.key}`} r="2.6" fill={r.color} filter={`url(#glow-${uid})`}>
              <animateMotion dur={`${r.duration}s`} begin={`-${(r.duration / 3).toFixed(1)}s`} repeatCount="indefinite" rotate="auto">
                <mpath href={`#${r.routeId}`} />
              </animateMotion>
            </circle>
          ))}

          {/* Moving ship icons */}
          {routes.map((r) => (
            <g key={`ship-${r.key}`} filter={`url(#glow-${uid})`}>
              <use href={`#ship-${uid}`} width="26" height="13" x="-13" y="-6.5">
                <animateMotion dur={`${r.duration}s`} repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${r.routeId}`} />
                </animateMotion>
              </use>
            </g>
          ))}

          {/* Dim, non-selected destination ports */}
          {destPoints.filter((d) => d.key !== activeDestKey).map((d) => (
            <circle key={d.key} cx={d.x} cy={d.y} r="2.4" fill="rgba(251,113,133,0.55)" />
          ))}
          {/* Selected destination port */}
          {destPoints.filter((d) => d.key === activeDestKey).map((d) => (
            <g key={d.key}>
              <circle cx={d.x} cy={d.y} r="6" fill="rgba(251,113,133,0.18)" className="animate-pulseDot" />
              <circle cx={d.x} cy={d.y} r="3.4" fill={INDIA_COLOR} filter={`url(#glow-${uid})`} />
            </g>
          ))}

          {/* Origin ports */}
          {routes.map((r) => (
            <g key={`pin-${r.key}`}>
              <circle cx={r.x} cy={r.y} r={r.key === selOrigin ? 8 : 5.5} fill={r.color} opacity="0.16" className="animate-pulseDot" />
              <circle cx={r.x} cy={r.y} r={r.key === selOrigin ? 4.2 : 3.2} fill={r.color} filter={`url(#glow-${uid})`} />
            </g>
          ))}

          {/* India East Coast — prominent shared destination */}
          <g>
            <circle cx={indiaX} cy={indiaY} r="12" fill="rgba(251,113,133,0.16)" className="animate-pulseDot" />
            <circle cx={indiaX} cy={indiaY} r="5.5" fill={INDIA_COLOR} filter={`url(#glow-${uid})`} />
          </g>
        </svg>

        {/* HTML glass labels — positioned via the same lon/lat projection,
            expressed as percentages so they track the SVG at any size. */}
        {routes.map((r) => (
          <div
            key={`label-${r.key}`}
            className="absolute z-10 pointer-events-none"
            style={{
              left: `${(r.x / VIEW_W) * 100}%`,
              top: `${(r.y / VIEW_H) * 100}%`,
              transform: 'translate(-50%, -135%)',
            }}
          >
            <OriginLabel
              name={r.displayName}
              code={r.code}
              color={r.color}
              active={r.key === selOrigin}
            />
          </div>
        ))}

        <div
          className="absolute z-10 pointer-events-none"
          style={{
            left: `${(indiaX / VIEW_W) * 100}%`,
            top: `${(indiaY / VIEW_H) * 100}%`,
            transform: 'translate(-50%, -140%)',
          }}
        >
          <IndiaLabel />
        </div>
      </div>

      {/* Mobile / tablet legend — same top-right corner as the desktop
          version so it never overlaps the vessel info card (bottom-left)
          or the zoom controls (bottom-right) at any screen size. */}
      <div className="lg:hidden absolute top-3 right-3 z-20 w-36 sm:top-4 sm:right-4 sm:w-48">
        <RouteLegend routes={routes} compact />
      </div>
    </div>
  );
}

function OriginLabel({
  name, code, color, active,
}) {
  return (
    <div
      className="flex flex-col items-center gap-1"
      style={{ filter: active ? `drop-shadow(0 0 10px ${color}aa)` : 'none' }}
    >
      <div
        className="flex items-center gap-1.5 rounded-lg border backdrop-blur-md px-2 py-1 sm:px-2.5 sm:py-1.5 whitespace-nowrap"
        style={{
          backgroundColor: 'rgba(6,20,31,0.82)',
          borderColor: `${color}66`,
          boxShadow: active ? `0 0 0 1px ${color}55, 0 0 18px ${color}44` : `0 0 0 1px ${color}22`,
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-[10px] sm:text-xs font-bold text-frost leading-none">
          {name}
          {code ? <span className="font-mono font-medium opacity-80"> {`(${code})`}</span> : null}
        </span>
      </div>
      <MapPin size={12} strokeWidth={2.5} style={{ color }} className="drop-shadow" />
    </div>
  );
}

function IndiaLabel() {
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className="flex items-center gap-1.5 rounded-lg border backdrop-blur-md px-2.5 py-1.5 sm:px-3 sm:py-2 whitespace-nowrap"
        style={{
          backgroundColor: 'rgba(31,10,14,0.85)',
          borderColor: 'rgba(251,113,133,0.55)',
          boxShadow: '0 0 0 1px rgba(251,113,133,0.3), 0 0 22px rgba(251,113,133,0.35)',
        }}
      >
        <span className="w-2 h-2 rounded-full bg-coral animate-pulseDot" />
        <span className="text-[11px] sm:text-sm font-extrabold text-frost leading-none">India (East Coast)</span>
      </div>
      <MapPin size={15} strokeWidth={2.5} className="text-coral drop-shadow" />
    </div>
  );
}

function RouteLegend({ routes, compact }) {
  return (
    <div
      className={`rounded-xl border border-hairline bg-[#131722]/90 backdrop-blur-md ${compact ? 'p-3' : 'p-4'}`}
    >
      <div className="flex items-center gap-1.5 mb-2.5">
        <Radar size={13} className="text-sky-400" />
        <h4 className="text-[11px] sm:text-xs font-semibold text-frost">Active Routes</h4>
      </div>
      <div className="space-y-1.5 mb-3">
        {routes.map((r) => (
          <div key={r.key} className="flex items-center gap-2 text-[10px] sm:text-[11px]">
            <span className="w-4 h-0.5 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
            <span className="text-mist truncate">
              {r.displayName}
              {r.code ? ` (${r.code})` : ''} <span className="text-frost/70">→ India</span>
            </span>
          </div>
        ))}
      </div>
      <div className="border-t border-hairline pt-2.5 space-y-1.5">
        <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-mist">
          <Ship size={12} className="text-frost shrink-0" /> Moving vessel
        </div>
        <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-mist">
          <span className="w-4 h-0.5 rounded-full border-t border-dashed border-mist shrink-0" /> Route path
        </div>
        <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-mist">
          <MapPin size={12} className="text-cyan shrink-0" /> Origin port
        </div>
        <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-mist">
          <MapPin size={12} className="text-coral shrink-0" /> Destination
        </div>
      </div>
    </div>
  );
}

function MapButton({
  icon: Icon, onClick, label,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-hairline bg-[#131722]/80 text-frost backdrop-blur-md flex items-center justify-center hover:bg-[#1b212f]/90 hover:text-sky-400 transition-colors"
    >
      <Icon size={14} strokeWidth={2.25} />
    </button>
  );
}
