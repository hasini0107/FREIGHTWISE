import React, { useMemo, useId } from 'react';
import { Ship } from 'lucide-react';

const VBW = 1000;
const VBH = 520;
const MARGIN = 70;

/**
 * Stylized ocean/route map. Pure SVG — no WebGL/map-tile dependency, so it
 * can never render a blank screen if a third-party map service is
 * unreachable. Every marker is plotted from real lat/lon; the curved
 * "great circle" bow and the moving vessel are illustrative, not a live
 * AIS feed (labelled as such wherever it's shown).
 *
 * Props:
 *  - origins / destinations: [{ key, name, lat, lon, active }]
 *  - showRoute: draw the curve + animated ship between the active pair
 *  - vesselLabel: text shown on the moving vessel chip
 */
export default function RouteMap({
  origins = [],
  destinations = [],
  showRoute = true,
  vesselLabel = 'MV Ocean Star',
  height = 420,
  routeWaypoints = null,
}) {
  const uid = useId();
  const routePoints = Array.isArray(routeWaypoints) ? routeWaypoints.map(([lat, lon]) => ({ lat, lon })) : [];
  const allPoints = [...origins, ...destinations, ...routePoints];

  const bounds = useMemo(() => {
    if (!allPoints.length) return { minLon: -180, maxLon: 180, minLat: -60, maxLat: 60 };
    const lons = allPoints.map((p) => p.lon);
    const lats = allPoints.map((p) => p.lat);
    return {
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons),
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
    };
  }, [allPoints]);

  const spanLon = Math.max(bounds.maxLon - bounds.minLon, 20);
  const spanLat = Math.max(bounds.maxLat - bounds.minLat, 15);

  const project = (lat, lon) => {
    const x = MARGIN + ((lon - bounds.minLon) / spanLon) * (VBW - MARGIN * 2);
    const y = (VBH - MARGIN) - ((lat - bounds.minLat) / spanLat) * (VBH - MARGIN * 2);
    return [x, y];
  };

  const activeOrigin = origins.find((o) => o.active) || origins[0];
  const activeDest = destinations.find((d) => d.active) || destinations[0];

  let routePath = null;
  if (activeOrigin && activeDest) {
    // Prefer explicit ocean-corridor waypoints. This prevents the stylized
    // vessel track from cutting across land when a long-haul route is shown.
    const points = Array.isArray(routeWaypoints) && routeWaypoints.length >= 2
      ? routeWaypoints
      : [[activeOrigin.lat, activeOrigin.lon], [activeOrigin.lat - 6, activeOrigin.lon + 10], [activeDest.lat + 1, activeDest.lon + 2], [activeDest.lat, activeDest.lon]];
    const projected = points.map(([lat, lon]) => project(lat, lon));
    routePath = projected.reduce((path, [x, y], i) => `${path}${i === 0 ? 'M' : 'L'} ${x} ${y} `, '').trim();
  }

  const gridLines = [];
  for (let i = 1; i < 8; i += 1) {
    gridLines.push(<line key={`v${i}`} x1={(VBW / 8) * i} y1="0" x2={(VBW / 8) * i} y2={VBH} stroke="rgba(148,197,253,0.06)" strokeWidth="1" />);
  }
  for (let i = 1; i < 5; i += 1) {
    gridLines.push(<line key={`h${i}`} x1="0" y1={(VBH / 5) * i} x2={VBW} y2={(VBH / 5) * i} stroke="rgba(148,197,253,0.06)" strokeWidth="1" />);
  }

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-hairline bg-[radial-gradient(ellipse_at_30%_20%,rgba(34,211,238,0.08),transparent_55%),linear-gradient(180deg,#0A1626,#050B14)]" style={{ height }}>
      <svg viewBox={`0 0 ${VBW} ${VBH}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <filter id={`glow-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {gridLines}

        {/* dim, non-active markers */}
        {origins.filter((o) => !o.active).map((o) => {
          const [x, y] = project(o.lat, o.lon);
          return (
            <g key={o.key} opacity="0.45">
              <circle cx={x} cy={y} r="4" fill="#7C93B3" />
              <text x={x + 8} y={y + 4} fontSize="12" fill="#7C93B3">{o.name}</text>
            </g>
          );
        })}
        {destinations.filter((d) => !d.active).map((d) => {
          const [x, y] = project(d.lat, d.lon);
          return (
            <g key={d.key} opacity="0.45">
              <circle cx={x} cy={y} r="4" fill="#7C93B3" />
              <text x={x + 8} y={y + 4} fontSize="12" fill="#7C93B3">{d.name}</text>
            </g>
          );
        })}

        {/* route curve with flowing electric dashes */}
        {showRoute && routePath && (
          <>
            <path
              d={routePath}
              fill="none"
              stroke="#22D3EE"
              strokeWidth="4"
              strokeOpacity="0.2"
              strokeLinecap="round"
            />
            <path
              id={`path-${uid}`}
              d={routePath}
              fill="none"
              stroke="#22D3EE"
              strokeWidth="2.5"
              strokeDasharray="6 8"
              strokeLinecap="round"
              filter={`url(#glow-${uid})`}
            >
              <animate attributeName="stroke-dashoffset" from="100" to="0" dur="4s" repeatCount="indefinite" />
            </path>
          </>
        )}

        {/* active origin marker */}
        {activeOrigin && (() => {
          const [x, y] = project(activeOrigin.lat, activeOrigin.lon);
          return (
            <g>
              <circle cx={x} cy={y} r="10" fill="rgba(34,211,238,0.15)" className="animate-pulseDot" />
              <circle cx={x} cy={y} r="5" fill="#22D3EE" filter={`url(#glow-${uid})`} />
              <text x={x} y={y - 16} textAnchor="middle" fontSize="14" fontWeight="600" fill="#E8F1FC">{activeOrigin.name}</text>
              <text x={x} y={y + 26} textAnchor="middle" fontSize="10" fill="#7C93B3">ORIGIN</text>
            </g>
          );
        })()}

        {/* active destination marker */}
        {activeDest && (() => {
          const [x, y] = project(activeDest.lat, activeDest.lon);
          return (
            <g>
              <circle cx={x} cy={y} r="10" fill="rgba(59,130,246,0.15)" className="animate-pulseDot" />
              <circle cx={x} cy={y} r="5" fill="#3B82F6" filter={`url(#glow-${uid})`} />
              <text x={x} y={y - 16} textAnchor="middle" fontSize="14" fontWeight="600" fill="#E8F1FC">{activeDest.name}</text>
              <text x={x} y={y + 26} textAnchor="middle" fontSize="10" fill="#7C93B3">DESTINATION</text>
            </g>
          );
        })()}

        {/* animated vessel along the route with pulsing radar wave */}
        {showRoute && routePath && (
          <g filter={`url(#glow-${uid})`}>
            {/* Radar ping wave */}
            <circle r="14" fill="rgba(34,211,238,0.25)" stroke="#22D3EE" strokeWidth="1">
              <animate attributeName="r" values="6;20;6" dur="2.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.8;0.1;0.8" dur="2.5s" repeatCount="indefinite" />
              <animateMotion dur="14s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
                <mpath href={`#path-${uid}`} />
              </animateMotion>
            </circle>

            {/* Vessel core dot */}
            <circle r="8" fill="#050B14" stroke="#22D3EE" strokeWidth="2.5">
              <animateMotion dur="14s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
                <mpath href={`#path-${uid}`} />
              </animateMotion>
            </circle>
            <circle r="3.5" fill="#22D3EE">
              <animateMotion dur="14s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
                <mpath href={`#path-${uid}`} />
              </animateMotion>
            </circle>
          </g>
        )}
      </svg>

      {showRoute && activeOrigin && activeDest && (
        <div className="absolute left-4 bottom-4 flex items-center gap-2 bg-panel/90 backdrop-blur border border-hairline rounded-full pl-2 pr-3 py-1.5">
          <span className="w-6 h-6 rounded-full bg-panel3 flex items-center justify-center text-cyan"><Ship size={13} /></span>
          <span className="text-xs font-medium text-frost">{vesselLabel}</span>
          <span className="text-[10px] text-mist border-l border-hairline pl-2">demo position</span>
        </div>
      )}
    </div>
  );
}
