import React, { useMemo, useState } from 'react';
import { ShieldAlert, Radio } from 'lucide-react';
import DottedMap from 'dotted-map';

const mapInstance = new DottedMap({ height: 55, grid: 'diagonal' });
const MAP_POINTS = mapInstance.getPoints();

const COUNTRY_LATLON = {
  US: { lat: 39.8, lng: -98.5, name: 'United States' },
  HQ: { lat: 37.7, lng: -77.4, name: 'Local Host (HQ)' },
  BR: { lat: -14.2, lng: -51.9, name: 'Brazil' },
  UK: { lat: 55.3, lng: -3.4, name: 'United Kingdom' },
  NL: { lat: 52.1, lng: 5.3, name: 'Netherlands' },
  DE: { lat: 51.1, lng: 10.4, name: 'Germany' },
  RU: { lat: 61.5, lng: 105.3, name: 'Russia' },
  IN: { lat: 20.5, lng: 78.9, name: 'India' },
  CN: { lat: 35.8, lng: 104.1, name: 'China' },
  SG: { lat: 1.3, lng: 103.8, name: 'Singapore' },
  JP: { lat: 36.2, lng: 138.2, name: 'Japan' },
};

const COUNTRY_COORDS = Object.fromEntries(
  Object.entries(COUNTRY_LATLON).map(([code, info]) => {
    const pin = mapInstance.getPin({ lat: info.lat, lng: info.lng });
    return [code, { x: pin.x, y: pin.y, name: info.name }];
  })
);

export default function WorldMapCard({ logs = [] }) {
  const [hoveredNode, setHoveredNode] = useState(null);

  const activeArcs = useMemo(() => {
    const seen = new Set();
    const external = [];
    const local = [];
    for (const log of logs) {
      if (!log.srcGeo || !log.dstGeo) continue;
      const key = `${log.srcGeo.code}-${log.dstPort}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (log.srcGeo.code !== 'HQ') external.push(log);
      else local.push(log);
    }
    return [...external, ...local].slice(0, 4);
  }, [logs]);

  const featured = activeArcs[0];

  return (
    <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-900">Threat & Traffic Map</h2>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Source origins, destination ports, and active network flows.
          </p>
        </div>
        <div className="text-right">
          <span className="text-[11px] font-medium text-zinc-500">
            {activeArcs.length} active {activeArcs.length === 1 ? 'flow' : 'flows'}
          </span>
        </div>
      </div>

      {/* Dotted World Map */}
      <div className="relative mt-3 rounded-xl bg-zinc-50/80 border border-zinc-100 overflow-hidden h-80">
        <svg viewBox="0 0 115 55" preserveAspectRatio="xMidYMid meet" className="w-full h-full">
          {MAP_POINTS.map((p, idx) => {
            const isLocal =
              Math.hypot(p.x - COUNTRY_COORDS.HQ.x, p.y - COUNTRY_COORDS.HQ.y) < 6.5;
            const isActiveExt = activeArcs.some((a) => {
              const c = COUNTRY_COORDS[a.srcGeo?.code];
              return c && a.srcGeo?.code !== 'HQ' && Math.hypot(p.x - c.x, p.y - c.y) < 6.5;
            });
            return (
              <circle
                key={idx}
                cx={p.x}
                cy={p.y}
                r="0.32"
                fill={isLocal ? '#27272a' : isActiveExt ? '#8b5cf6' : '#e4e4e7'}
              />
            );
          })}

          {/* Curved Transfer / Attack Arcs */}
          {activeArcs.map((arc, idx) => {
            const srcCoord = COUNTRY_COORDS[arc.srcGeo?.code] || {
              x: arc.srcGeo.x * 1.9,
              y: arc.srcGeo.y * 0.95,
              name: arc.srcGeo?.country || 'Unknown',
            };
            const dstCoord = COUNTRY_COORDS[arc.dstGeo?.code] || {
              x: arc.dstGeo.x * 1.9,
              y: arc.dstGeo.y * 0.95,
              name: arc.dstGeo?.country || 'Local Host',
            };
            const x1 = srcCoord.x;
            const y1 = srcCoord.y;
            const x2 = dstCoord.x;
            const y2 = dstCoord.y;
            const mx = (x1 + x2) / 2;
            const my = Math.min(y1, y2) - 14 - idx * 3;
            const isCrit = arc.severity === 'Critical' || arc.severity === 'High';
            const strokeColor = isCrit ? '#7c3aed' : '#6366f1';

            return (
              <g key={arc.id}>
                {(x1 !== x2 || y1 !== y2) && (
                  <path
                    d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="0.35"
                    strokeDasharray="1.2 1.2"
                    className="animate-dash-flow"
                    opacity={idx === 0 ? 0.95 : 0.55}
                  />
                )}
                <circle
                  cx={x1}
                  cy={y1}
                  r="0.9"
                  fill={strokeColor}
                  className="cursor-pointer"
                  onMouseEnter={() =>
                    setHoveredNode({
                      x: x1,
                      y: y1,
                      label: `${arc.srcGeo?.flag || ''} ${srcCoord.name}`,
                      sub: `${arc.srcIp} → :${arc.dstPort} (${arc.protocol})`,
                    })
                  }
                  onMouseLeave={() => setHoveredNode(null)}
                />
                <circle
                  cx={x2}
                  cy={y2}
                  r="0.9"
                  fill="#18181b"
                  className="cursor-pointer"
                  onMouseEnter={() =>
                    setHoveredNode({
                      x: x2,
                      y: y2,
                      label: `${arc.dstGeo?.flag || '🛡️'} ${dstCoord.name}`,
                      sub: `${arc.dstIp}:${arc.dstPort}`,
                    })
                  }
                  onMouseLeave={() => setHoveredNode(null)}
                />
              </g>
            );
          })}
        </svg>

        {/* Hover Country Tooltip */}
        {hoveredNode && (
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full bg-zinc-900 text-white px-2.5 py-1.5 rounded-lg shadow-lg text-[11px] whitespace-nowrap"
            style={{
              left: `${(hoveredNode.x / 115) * 100}%`,
              top: `${Math.max(14, (hoveredNode.y / 55) * 100 - 4)}%`,
            }}
          >
            <div className="font-semibold">{hoveredNode.label}</div>
            <div className="text-[10px] text-zinc-300 font-mono">{hoveredNode.sub}</div>
          </div>
        )}

        {/* Floating Pill Callout (Sorvane style) */}
        {featured && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-zinc-900 text-white text-[11px] font-medium px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2 whitespace-nowrap">
            <ShieldAlert className="w-3.5 h-3.5 text-violet-400" />
            <span>
              {featured.srcGeo.flag} {featured.srcIp} → :{featured.dstPort} ({featured.protocol})
            </span>
            <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 text-[10px]">
              {featured.severity}
            </span>
          </div>
        )}

        {/* Bottom Legend */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-zinc-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-600" /> External Source
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-zinc-900" /> Local Host
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-zinc-400">
            <Radio className="w-3 h-3" /> Real-time port telemetry
          </span>
        </div>
      </div>
    </div>
  );
}
