import React, { useMemo, useId } from 'react';
import { Ship } from 'lucide-react';
import { LAND_RINGS } from '../data/landRings.js';
import { DESTINATION_PORTS } from '../data/geo.js';

const VBW = 1000;
const VBH = 520;

const SEA_LABELS = [
  { n: 'Indian Ocean', lat: -18, lon: 78 },
  { n: 'Bay of Bengal', lat: 15.2, lon: 88.5 },
  { n: 'Arabian Sea', lat: 14.5, lon: 64 },
  { n: 'Andaman Sea', lat: 11.5, lon: 96 },
  { n: 'South China Sea', lat: 13, lon: 113 },
  { n: 'Java Sea', lat: -5.6, lon: 110 },
  { n: 'Timor Sea', lat: -12.5, lon: 127 },
  { n: 'Coral Sea', lat: -17, lon: 154 },
  { n: 'Tasman Sea', lat: -38, lon: 160 },
  { n: 'Great Australian Bight', lat: -35.5, lon: 130 },
  { n: 'Southern Ocean', lat: -47, lon: 100 },
  { n: 'South Atlantic Ocean', lat: -22, lon: -17 },
  { n: 'North Atlantic Ocean', lat: 30, lon: -45 },
  { n: 'Gulf of Mexico', lat: 24.5, lon: -92 },
  { n: 'Mediterranean Sea', lat: 34.5, lon: 18 },
  { n: 'Red Sea', lat: 20, lon: 38.6 },
  { n: 'Sea of Japan', lat: 40, lon: 134 },
  { n: 'Philippine Sea', lat: 20, lon: 133 },
  { n: 'Mozambique Channel', lat: -18, lon: 41.5 },
  { n: 'Gulf of Aden', lat: 12.2, lon: 49 },
];

const COUNTRY_LABELS = [
  { n: 'INDIA', lat: 22.5, lon: 79 },
  { n: 'AUSTRALIA', lat: -25.5, lon: 134 },
  { n: 'AFRICA', lat: 5, lon: 22 },
  { n: 'BRAZIL', lat: -11, lon: -52 },
  { n: 'USA', lat: 39, lon: -98 },
  { n: 'CHINA', lat: 34, lon: 104 },
  { n: 'RUSSIA', lat: 56, lon: 100 },
  { n: 'INDONESIA', lat: -0.4, lon: 112.5 },
  { n: 'MOZAMBIQUE', lat: -17.5, lon: 35.2 },
  { n: 'MADAGASCAR', lat: -19.5, lon: 46.7 },
  { n: 'SRI LANKA', lat: 7.6, lon: 80.7 },
  { n: 'MYANMAR', lat: 21, lon: 96 },
  { n: 'SOUTH AMERICA', lat: -20, lon: -62 },
  { n: 'EUROPE', lat: 50, lon: 14 },
];

const CHOKEPOINTS = [
  { n: 'Malacca Strait', lat: 3.6, lon: 100.4 },
  { n: 'Sunda Strait', lat: -6.0, lon: 105.8 },
  { n: 'Lombok Strait', lat: -8.7, lon: 115.7 },
  { n: 'Suez Canal', lat: 30.5, lon: 32.4 },
  { n: 'Bab-el-Mandeb', lat: 12.6, lon: 43.4 },
  { n: 'Strait of Gibraltar', lat: 35.95, lon: -5.6 },
  { n: 'Cape of Good Hope', lat: -34.4, lon: 18.5 },
  { n: 'Torres Strait', lat: -10.6, lon: 142.2 },
  { n: 'Bass Strait', lat: -39.6, lon: 146 },
  { n: 'Florida Straits', lat: 24.4, lon: -80.8 },
];

function niceStep(span) {
  const target = span / 6;
  const steps = [1, 2, 5, 10, 15, 20, 30, 45];
  return steps.find((s) => s >= target) || 45;
}

function buildProjection(bounds) {
  const spanLon = Math.max(bounds.maxLon - bounds.minLon, 1);
  const spanLat = Math.max(bounds.maxLat - bounds.minLat, 1);
  const scale = Math.min(VBW / spanLon, VBH / spanLat);
  const offX = (VBW - spanLon * scale) / 2;
  const offY = (VBH - spanLat * scale) / 2;
  const project = (lat, lon) => [
    offX + (lon - bounds.minLon) * scale,
    offY + (bounds.maxLat - lat) * scale,
  ];
  return { project, scale };
}

function expand(b, padLon, padLat) {
  return {
    minLon: b.minLon - padLon,
    maxLon: b.maxLon + padLon,
    minLat: Math.max(-85, b.minLat - padLat),
    maxLat: Math.min(85, b.maxLat + padLat),
  };
}

function landPath(project, view) {
  const parts = [];
  for (const ring of LAND_RINGS) {
    let minX = 999;
    let maxX = -999;
    let minY = 999;
    let maxY = -999;
    for (let i = 0; i < ring.length; i += 1) {
      const p = ring[i];
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    if (maxX < view.minLon || minX > view.maxLon || maxY < view.minLat || minY > view.maxLat) continue;
    let d = '';
    for (let i = 0; i < ring.length; i += 1) {
      const [x, y] = project(ring[i][1], ring[i][0]);
      d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    parts.push(`${d}Z`);
  }
  return parts.join('');
}

function Defs() {
  return (
    <defs>
      <linearGradient id="fwOcean" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#d7e9f7" />
        <stop offset="100%" stopColor="#c3dcf0" />
      </linearGradient>
    </defs>
  );
}

function Basemap({ project, view, showChokepoints = true, labelScale = 1 }) {
  const lonStep = niceStep(view.maxLon - view.minLon);
  const latStep = niceStep(view.maxLat - view.minLat);
  const d = useMemo(() => landPath(project, view), [project, view]);
  const inView = (lat, lon, m = 0) => lon > view.minLon + m && lon < view.maxLon - m
    && lat > view.minLat + m && lat < view.maxLat - m;

  const lines = [];
  for (let lon = Math.ceil(view.minLon / lonStep) * lonStep; lon <= view.maxLon; lon += lonStep) {
    const [x] = project(0, lon);
    lines.push(
      <g key={`m${lon}`}>
        <line x1={x} y1="0" x2={x} y2={VBH} stroke="#9db8cf" strokeOpacity="0.45" strokeWidth="0.8" />
        <text x={x + 4} y={VBH - 7} fontSize={11 * labelScale} fill="#3f5568" fontFamily="monospace" fontWeight="600">
          {`${Math.abs(lon)}°${lon >= 0 ? 'E' : 'W'}`}
        </text>
      </g>,
    );
  }
  for (let lat = Math.ceil(view.minLat / latStep) * latStep; lat <= view.maxLat; lat += latStep) {
    const [, y] = project(lat, 0);
    lines.push(
      <g key={`p${lat}`}>
        <line x1="0" y1={y} x2={VBW} y2={y} stroke="#9db8cf" strokeOpacity="0.45" strokeWidth="0.8" />
        <text x="6" y={y - 4} fontSize={11 * labelScale} fill="#3f5568" fontFamily="monospace" fontWeight="600">
          {`${Math.abs(lat)}°${lat >= 0 ? 'N' : 'S'}`}
        </text>
      </g>,
    );
  }

  return (
    <>
      <rect x="0" y="0" width={VBW} height={VBH} fill="url(#fwOcean)" />
      {lines}
      {SEA_LABELS.filter((l) => inView(l.lat, l.lon, 2)).map((l) => {
        const [x, y] = project(l.lat, l.lon);
        return (
          <text key={l.n} x={x} y={y} textAnchor="middle" fontSize={13 * labelScale} fontStyle="italic" fontWeight="600" fill="#2f6a97" letterSpacing="1.2">
            {l.n}
          </text>
        );
      })}
      <path d={d} fill="#efe9dc" stroke="#a89f8a" strokeWidth="0.9" strokeLinejoin="round" />
      {COUNTRY_LABELS.filter((l) => inView(l.lat, l.lon, 3)).map((l) => {
        const [x, y] = project(l.lat, l.lon);
        return (
          <text key={l.n} x={x} y={y} textAnchor="middle" fontSize={13 * labelScale} fontWeight="700" fill="#6b6455" letterSpacing="2.4">
            {l.n}
          </text>
        );
      })}
      {showChokepoints && CHOKEPOINTS.filter((l) => inView(l.lat, l.lon, 1)).map((l) => {
        const [x, y] = project(l.lat, l.lon);
        return (
          <g key={l.n}>
            <circle cx={x} cy={y} r="3.2" fill="#fff" stroke="#b45309" strokeWidth="1.6" />
            <text x={x + 7} y={y + 4} fontSize={12 * labelScale} fontWeight="700" fill="#92400e" stroke="#fff" strokeWidth="3" paintOrder="stroke">
              {l.n}
            </text>
          </g>
        );
      })}
    </>
  );
}

const INSET_VIEW = { minLon: 82.2, maxLon: 89.8, minLat: 16.6, maxLat: 23.2 };
const INSET_PROJ = buildProjection(INSET_VIEW);

export default function RouteMap({
  origins = [],
  destinations = [],
  showRoute = true,
  vesselLabel = 'MV Ocean Star',
  height = 420,
  routeWaypoints = null,
  hotspot = null,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const activeOrigin = origins.find((o) => o.active) || origins[0];
  const activeDest = destinations.find((d) => d.active) || destinations[0];

  const bounds = useMemo(() => {
    const routePts = Array.isArray(routeWaypoints) ? routeWaypoints : [];
    const pts = [
      ...(activeOrigin ? [[activeOrigin.lat, activeOrigin.lon]] : []),
      ...(activeDest ? [[activeDest.lat, activeDest.lon]] : []),
      ...routePts,
      ...(hotspot ? [[hotspot.lat, hotspot.lon]] : []),
    ];
    if (!pts.length) return { minLon: -180, maxLon: 180, minLat: -60, maxLat: 70 };
    const lons = pts.map((p) => p[1]);
    const lats = pts.map((p) => p[0]);
    const b = {
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons),
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
    };
    const padLon = Math.max((b.maxLon - b.minLon) * 0.07, 4);
    const padLat = Math.max((b.maxLat - b.minLat) * 0.16, 7);
    return expand(b, padLon, padLat);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrigin, activeDest, routeWaypoints, hotspot]);

  const { project } = useMemo(() => buildProjection(bounds), [bounds]);

  let routePath = null;
  let approachPath = null;
  if (activeOrigin && activeDest) {
    const pts = Array.isArray(routeWaypoints) && routeWaypoints.length >= 2
      ? routeWaypoints
      : [[activeOrigin.lat, activeOrigin.lon], [activeDest.lat, activeDest.lon]];
    const proj = pts.map(([lat, lon]) => project(lat, lon));
    const body = proj.length > 2 ? proj.slice(0, -1) : proj;
    routePath = body
      .reduce((p, [x, y], i) => `${p}${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `, '')
      .trim();
    if (proj.length > 2) {
      const [ax, ay] = proj[proj.length - 2];
      const [bx, by] = proj[proj.length - 1];
      approachPath = `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}`;
    }
  }

  const showInset = Boolean(activeDest) && bounds.maxLon - bounds.minLon > 14;
  const labelAnchor = (x) => (x < 170 ? 'start' : x > VBW - 170 ? 'end' : 'middle');

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-[#b7cfe3] bg-[#d3e6f5]" style={{ height }}>
      <svg viewBox={`0 0 ${VBW} ${VBH}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        <Defs />
        <Basemap project={project} view={bounds} />

        <g transform="translate(944, 54)" opacity="0.85">
          <circle cx="0" cy="0" r="24" fill="#ffffffcc" stroke="#475569" strokeWidth="1" />
          <polygon points="0,-21 5,0 -5,0" fill="#0c2d42" />
          <polygon points="0,21 5,0 -5,0" fill="#94a3b8" />
          <text x="0" y="-29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0c2d42" fontFamily="monospace">N</text>
        </g>

        {origins.filter((o) => !o.active && o.lon > bounds.minLon && o.lon < bounds.maxLon && o.lat > bounds.minLat && o.lat < bounds.maxLat).map((o) => {
          const [x, y] = project(o.lat, o.lon);
          return (
            <g key={o.key}>
              <title>{o.name}</title>
              <circle cx={x} cy={y} r="4.5" fill="#fff" stroke="#475569" strokeWidth="1.6" />
              <text x={x + 9} y={y + 4} fontSize="12.5" fontWeight="700" fill="#1e293b" stroke="#fff" strokeWidth="3" paintOrder="stroke">{o.key}</text>
            </g>
          );
        })}

        {showRoute && routePath && (
          <>
            <path d={routePath} fill="none" stroke="#ffffff" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
            <path
              id={`path-${uid}`}
              d={routePath}
              fill="none"
              stroke="#0c2d42"
              strokeWidth="2.8"
              strokeDasharray="8 6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <animate attributeName="stroke-dashoffset" from="140" to="0" dur="6s" repeatCount="indefinite" />
            </path>
            {approachPath && (
              <path d={approachPath} fill="none" stroke="#0f766e" strokeWidth="2.4" strokeDasharray="2 4" strokeLinecap="round" />
            )}
          </>
        )}

        {hotspot && (() => {
          const [hx, hy] = project(hotspot.lat, hotspot.lon);
          return (
            <g>
              <circle cx={hx} cy={hy} r="22" fill="rgba(185, 28, 28, 0.14)" stroke="#b91c1c" strokeWidth="1.4" strokeDasharray="4 3" />
              <circle cx={hx} cy={hy} r="5" fill="#b91c1c" />
              {hotspot.label && (
                <text x={hx + 26} y={hy + 4} fontSize="12.5" fontWeight="800" fill="#991b1b" stroke="#fff" strokeWidth="3" paintOrder="stroke">{hotspot.label}</text>
              )}
            </g>
          );
        })()}

        {activeOrigin && (() => {
          const [x, y] = project(activeOrigin.lat, activeOrigin.lon);
          const anchor = labelAnchor(x);
          return (
            <g>
              <circle cx={x} cy={y} r="11" fill="#ffffff" stroke="#0c2d42" strokeWidth="2" />
              <circle cx={x} cy={y} r="5.5" fill="#0c2d42" />
              <text x={x} y={y - 18} textAnchor={anchor} fontSize="14" fontWeight="800" fill="#0b1220" stroke="#fff" strokeWidth="3.5" paintOrder="stroke">{activeOrigin.name}</text>
              <text x={x} y={y + 28} textAnchor={anchor} fontSize="12" fontWeight="700" fill="#0c2d42" stroke="#fff" strokeWidth="3" paintOrder="stroke" fontFamily="monospace">Origin · loading</text>
            </g>
          );
        })()}

        {activeDest && (() => {
          const [x, y] = project(activeDest.lat, activeDest.lon);
          const anchor = labelAnchor(x);
          return (
            <g>
              <circle cx={x} cy={y} r="11" fill="#ffffff" stroke="#0f766e" strokeWidth="2.4" />
              <circle cx={x} cy={y} r="5.5" fill="#0f766e" />
              <text x={x} y={y - 18} textAnchor={anchor} fontSize="14" fontWeight="800" fill="#0b1220" stroke="#fff" strokeWidth="3.5" paintOrder="stroke">{activeDest.name}</text>
              <text x={x} y={y + 28} textAnchor={anchor} fontSize="12" fontWeight="700" fill="#0f766e" stroke="#fff" strokeWidth="3" paintOrder="stroke" fontFamily="monospace">Discharge</text>
            </g>
          );
        })()}

        {showRoute && routePath && (
          <g>
            <circle r="8" fill="#ffffff" stroke="#0c2d42" strokeWidth="2.4">
              <animateMotion dur="18s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
                <mpath href={`#path-${uid}`} />
              </animateMotion>
            </circle>
            <circle r="3" fill="#0c2d42">
              <animateMotion dur="18s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
                <mpath href={`#path-${uid}`} />
              </animateMotion>
            </circle>
          </g>
        )}
      </svg>

      {showInset && (
        <div className="absolute left-3 top-3 w-[200px] sm:w-[250px] rounded-lg overflow-hidden border-2 border-[#0c2d42] bg-white shadow-panel">
          <div className="px-2.5 py-1 bg-[#0c2d42] text-white text-[12px] font-bold">East Coast India terminals</div>
          <svg viewBox={`0 0 ${VBW} ${VBH}`} className="w-full block" preserveAspectRatio="xMidYMid slice" style={{ aspectRatio: '1000 / 560' }}>
            <Defs />
            <Basemap project={INSET_PROJ.project} view={INSET_VIEW} showChokepoints={false} labelScale={1.9} />
            {Object.entries(DESTINATION_PORTS).map(([name, p]) => {
              const [x, y] = INSET_PROJ.project(p.lat, p.lon);
              const active = activeDest && activeDest.key === name;
              const right = ['Paradip', 'Gopalpur', 'Visakhapatnam', 'Gangavaram'].includes(name);
              return (
                <g key={name}>
                  <circle cx={x} cy={y} r={active ? 12 : 8} fill={active ? '#0f766e' : '#ffffff'} stroke={active ? '#064e3b' : '#0c2d42'} strokeWidth="3" />
                  <text
                    x={right ? x + 16 : x - 16}
                    y={y + 7}
                    textAnchor={right ? 'start' : 'end'}
                    fontSize="26"
                    fontWeight={active ? 800 : 700}
                    fill={active ? '#064e3b' : '#0b1220'}
                    stroke="#fff"
                    strokeWidth="6"
                    paintOrder="stroke"
                  >
                    {name === 'Visakhapatnam' ? 'Vizag' : name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {showRoute && activeOrigin && activeDest && (
        <div className="absolute left-3 bottom-3 flex items-center gap-2 bg-white border border-hairlineStrong rounded-lg pl-2 pr-3 py-1.5 shadow-card">
          <span className="w-7 h-7 rounded-md bg-[#eaf4fb] border border-[#cde5f5] flex items-center justify-center text-[#0c2d42]">
            <Ship size={15} strokeWidth={1.9} />
          </span>
          <span className="text-[13.5px] font-bold text-frost">{vesselLabel}</span>
          <span className="text-[12.5px] text-mist border-l border-hairline pl-2 font-mono">Ocean chart · Demo position</span>
        </div>
      )}
    </div>
  );
}
