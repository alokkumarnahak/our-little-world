import React, { useMemo, useRef, useState } from 'react';
import { X, Compass, MapPin, Navigation } from 'lucide-react';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { WORLD_REGIONS, REGION_CENTERS, getRegionAt } from '../world/regions/regionRegistry';
import { getRiverCenterX, getRiverZBounds } from '../utils/riverMath';
import { RESTING_SPOTS } from '../sanctuary/RestingSpots';
import { RestingSpot } from '../types';

interface SanctuaryMapProps {
  onClose: () => void;
}

const WORLD_MIN_X = -490;
const WORLD_MAX_X = 380;
const WORLD_MIN_Z = -135;
const WORLD_MAX_Z = 460;

const SVG_W = 720;
const SVG_H = 490;

function toSvgX(x: number): number {
  return ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * SVG_W;
}

function toSvgY(z: number): number {
  return ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * SVG_H;
}

const REGION_STYLES: Record<string, { fill: string; stroke: string; text: string }> = {
  core_sanctuary: { fill: 'rgba(52, 168, 114, 0.16)', stroke: 'rgba(110, 231, 183, 0.35)', text: '#a7f3d0' },
  sakura_hill: { fill: 'rgba(244, 114, 182, 0.15)', stroke: 'rgba(249, 168, 212, 0.4)', text: '#fbcfe8' },
  lavender_terrace: { fill: 'rgba(167, 139, 250, 0.16)', stroke: 'rgba(196, 181, 253, 0.4)', text: '#ddd6fe' },
  autumn_maple: { fill: 'rgba(249, 115, 22, 0.16)', stroke: 'rgba(253, 186, 116, 0.4)', text: '#fed7aa' },
  bamboo_hollow: { fill: 'rgba(34, 197, 94, 0.16)', stroke: 'rgba(134, 239, 172, 0.4)', text: '#bbf7d0' },
  sea_beach: { fill: 'rgba(250, 204, 21, 0.15)', stroke: 'rgba(253, 224, 71, 0.38)', text: '#fef08a' },
};

export const SanctuaryMap: React.FC<SanctuaryMapProps> = ({ onClose }) => {
  const playerPosition = useSanctuaryStore((s) => s.playerPosition);
  const playerYaw = useSanctuaryStore((s) => s.playerYaw);
  const activeRestingSpot = useSanctuaryStore((s) => s.activeRestingSpot);
  const setActiveRestingSpot = useSanctuaryStore((s) => s.setActiveRestingSpot);
  const requestTeleport = useSanctuaryStore((s) => s.requestTeleport);

  const svgRef = useRef<SVGSVGElement>(null);
  const [hoveredSpot, setHoveredSpot] = useState<RestingSpot | null>(null);
  const [hoverWorld, setHoverWorld] = useState<{ x: number; z: number } | null>(null);

  // Sample continuous river spline directly from riverMath.ts
  const riverPath = useMemo(() => {
    const { zStart, zEnd } = getRiverZBounds();
    const pts: string[] = [];
    for (let z = zStart; z <= zEnd; z += 8) {
      const rx = getRiverCenterX(z);
      pts.push(`${z === zStart ? 'M' : 'L'} ${toSvgX(rx).toFixed(1)} ${toSvgY(z).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  // Connecting trail paths across the expanded world
  const trailPaths = useMemo(() => {
    const [sx, sz] = REGION_CENTERS.sakura;
    const [lx, lz] = REGION_CENTERS.lavender;
    const [bx, bz] = REGION_CENTERS.bamboo;
    const [beachX, beachZ] = REGION_CENTERS.beach;
    const mapleBridgeX = getRiverCenterX(165);

    return [
      // Core Knoll (-18, 28) -> Sakura (-245, 45)
      `M ${toSvgX(-18)} ${toSvgY(28)} Q ${toSvgX(-131)} ${toSvgY(44)} ${toSvgX(sx)} ${toSvgY(sz)}`,
      // Core Lake Meadow (60, -16) -> Lavender (250, -20)
      `M ${toSvgX(60)} ${toSvgY(-16)} Q ${toSvgX(155)} ${toSvgY(-11)} ${toSvgX(lx)} ${toSvgY(lz)}`,
      // Timber Bridge (21.5, 32) -> Maple Creek Trail -> Autumn Gazebo
      `M ${toSvgX(28)} ${toSvgY(36)} L ${toSvgX(getRiverCenterX(240) + 9)} ${toSvgY(240)}`,
      // Maple Bridge (165) -> Bamboo Hollow
      `M ${toSvgX(mapleBridgeX + 6.5)} ${toSvgY(165)} L ${toSvgX(bx)} ${toSvgY(bz)}`,
      // Lavender -> Bamboo Hollow
      `M ${toSvgX(lx)} ${toSvgY(lz + 14)} Q ${toSvgX((lx + bx) * 0.5 + 8)} ${toSvgY((lz + bz) * 0.5)} ${toSvgX(bx)} ${toSvgY(bz - 18)}`,
      // Sakura -> Sea Beach
      `M ${toSvgX(sx)} ${toSvgY(sz + 10)} Q ${toSvgX((sx + beachX) * 0.5)} ${toSvgY((sz + beachZ) * 0.5)} ${toSvgX(beachX + 22)} ${toSvgY(beachZ - 38)}`,
    ];
  }, []);

  const px = toSvgX(playerPosition[0]);
  const py = toSvgY(playerPosition[2]);
  const yawDeg = (playerYaw * 180) / Math.PI;

  const southBridgeX = getRiverCenterX(165);

  const handleSelectSpot = (spot: RestingSpot) => {
    setActiveRestingSpot(spot);
    onClose();
  };

  const getWorldCoordsFromEvent = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const nz = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return {
      x: WORLD_MIN_X + nx * (WORLD_MAX_X - WORLD_MIN_X),
      z: WORLD_MIN_Z + nz * (WORLD_MAX_Z - WORLD_MIN_Z),
    };
  };

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = getWorldCoordsFromEvent(e);
    if (!coords) return;
    requestTeleport(coords.x, coords.z);
    onClose();
  };

  const handleMapMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = getWorldCoordsFromEvent(e);
    setHoverWorld(coords);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div className="bg-[#08140d]/95 border border-white/15 rounded-3xl p-5 md:p-6 max-w-4xl w-full shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-serif text-lg md:text-xl text-[#e6f2e8] tracking-wide">
                Sanctuary World Map
              </h2>
              <p className="text-[11px] text-[#9eb5a2]">
                Click anywhere on the map to travel there, or click a rose pin for a Rest Spot · Press{' '}
                <span className="text-white/80 font-medium">M</span> or <span className="text-white/80 font-medium">Esc</span> to close
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
            title="Close Map"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive SVG Map */}
        <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#0c1a12]">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="w-full h-auto block select-none cursor-crosshair"
            onClick={handleMapClick}
            onMouseMove={handleMapMove}
            onMouseLeave={() => setHoverWorld(null)}
          >
            <defs>
              <radialGradient id="lakeGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#2bb5a4" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#135d58" stopOpacity="0.35" />
              </radialGradient>
              <radialGradient id="oceanGrad" cx="45%" cy="55%" r="55%">
                <stop offset="0%" stopColor="#0f5c82" stopOpacity="0.75" />
                <stop offset="70%" stopColor="#2ec4b6" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#2ec4b6" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Subtle Coordinate Grid */}
            <g stroke="rgba(255,255,255,0.035)" strokeWidth="1">
              {[-240, -120, 0, 120, 240].map((gx) => (
                <line key={`gx-${gx}`} x1={toSvgX(gx)} y1={0} x2={toSvgX(gx)} y2={SVG_H} />
              ))}
              {[-60, 60, 180, 300].map((gz) => (
                <line key={`gz-${gz}`} x1={0} y1={toSvgY(gz)} x2={SVG_W} y2={toSvgY(gz)} />
              ))}
            </g>

            {/* Northern Alpine Mountain Rim */}
            <path
              d={`M 0 ${toSvgY(-75)} Q ${toSvgX(-120)} ${toSvgY(-110)} ${toSvgX(0)} ${toSvgY(-90)} T ${SVG_W} ${toSvgY(-75)} L ${SVG_W} 0 L 0 0 Z`}
              fill="rgba(226, 232, 240, 0.08)"
            />
            <text
              x={toSvgX(-28)}
              y={toSvgY(-95)}
              textAnchor="middle"
              fill="rgba(226, 232, 240, 0.5)"
              fontSize="10"
              letterSpacing="2"
            >
              NORTH ALPINE PEAKS & WATERFALL
            </text>

            {/* Region Zones */}
            {WORLD_REGIONS.map((reg) => {
              const st = REGION_STYLES[reg.id] ?? REGION_STYLES.core_sanctuary;
              const cx = toSvgX(reg.center[0]);
              const cy = toSvgY(reg.center[1]);
              const rPx = (reg.floorRadius / (WORLD_MAX_X - WORLD_MIN_X)) * SVG_W;
              return (
                <g key={reg.id}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={rPx}
                    fill={st.fill}
                    stroke={st.stroke}
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={cx}
                    y={cy - rPx + 14}
                    textAnchor="middle"
                    fill={st.text}
                    fontSize="10"
                    fontWeight="600"
                    opacity="0.88"
                  >
                    {reg.name}
                  </text>
                </g>
              );
            })}

            {/* Endless Open Sea on the South-West Side (pushed far SW, wide coastal area before Autumn Maple) */}
            <polygon
              points={`0,${toSvgY(205)} ${toSvgX(-365)},${toSvgY(325)} ${toSvgX(-235)},${SVG_H} 0,${SVG_H}`}
              fill="url(#oceanGrad)"
            />
            <text
              x={toSvgX(-400)}
              y={toSvgY(405)}
              textAnchor="middle"
              fill="rgba(165, 243, 252, 0.72)"
              fontSize="10"
              fontWeight="600"
              letterSpacing="1.8"
            >
              OPEN SEA
            </text>

            {/* Heart Lake & Waterfall Plunge Pool */}
            <ellipse cx={toSvgX(18)} cy={toSvgY(-18)} rx="38" ry="34" fill="url(#lakeGrad)" />
            <circle cx={toSvgX(-28)} cy={toSvgY(-61.5)} r="10" fill="rgba(56, 189, 248, 0.5)" />

            {/* Continuous Meandering River */}
            <path
              d={riverPath}
              fill="none"
              stroke="rgba(45, 212, 191, 0.62)"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Connecting Trails */}
            {trailPaths.map((d, idx) => (
              <path
                key={`trail-${idx}`}
                d={d}
                fill="none"
                stroke="rgba(214, 211, 209, 0.32)"
                strokeWidth="1.6"
                strokeDasharray="3 4"
              />
            ))}

            {/* Footbridges */}
            <rect
              x={toSvgX(21.5) - 9}
              y={toSvgY(32) - 2.5}
              width="18"
              height="5"
              rx="1.5"
              fill="#a16207"
              stroke="#fde68a"
              strokeWidth="0.8"
            />
            <rect
              x={toSvgX(southBridgeX) - 9}
              y={toSvgY(165) - 2.5}
              width="18"
              height="5"
              rx="1.5"
              fill="#a16207"
              stroke="#fde68a"
              strokeWidth="0.8"
            />

            {/* Clickable Rest Spot Pins */}
            {RESTING_SPOTS.map((spot) => {
              const sx = toSvgX(spot.position[0]);
              const sy = toSvgY(spot.position[2]);
              const isActive = activeRestingSpot?.id === spot.id;
              const isHovered = hoveredSpot?.id === spot.id;

              return (
                <g
                  key={spot.id}
                  transform={`translate(${sx}, ${sy})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredSpot(spot)}
                  onMouseLeave={() => setHoveredSpot(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectSpot(spot);
                  }}
                >
                  {(isActive || isHovered) && (
                    <circle r="11" fill="rgba(244, 63, 94, 0.24)" />
                  )}
                  <circle
                    r={isActive || isHovered ? 5.5 : 4.2}
                    fill={isActive ? '#fb7185' : '#f43f5e'}
                    stroke="#fff1f2"
                    strokeWidth="1.3"
                  />
                </g>
              );
            })}

            {/* Live Player Position & Heading Marker */}
            <g transform={`translate(${px}, ${py})`}>
              <circle r="10" fill="rgba(52, 211, 153, 0.22)" />
              <g transform={`rotate(${yawDeg})`}>
                <polygon points="0,-11 4.5,3 0,0 -4.5,3" fill="#34d399" stroke="#ecfdf5" strokeWidth="1" />
              </g>
              <circle r="3.5" fill="#10b981" stroke="#ffffff" strokeWidth="1.2" />
            </g>

            {/* Hover Destination Crosshair */}
            {hoverWorld && !hoveredSpot && (
              <g transform={`translate(${toSvgX(hoverWorld.x)}, ${toSvgY(hoverWorld.z)})`} className="pointer-events-none">
                <circle r="9" fill="rgba(251, 191, 36, 0.14)" stroke="rgba(253, 224, 71, 0.75)" strokeWidth="1" strokeDasharray="2.5 2.5" />
                <circle r="2.2" fill="#fde047" />
              </g>
            )}

            {/* Compass Rose (Bottom-Right) */}
            <g transform={`translate(${SVG_W - 34}, ${SVG_H - 34})`}>
              <circle r="18" fill="rgba(7, 17, 11, 0.72)" stroke="rgba(255,255,255,0.18)" />
              <text x="0" y="-7" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="700">
                N
              </text>
              <text x="0" y="13" textAnchor="middle" fill="rgba(255,255,255,0.45)" fontSize="7">
                S
              </text>
              <text x="-10" y="3" textAnchor="middle" fill="rgba(255,255,255,0.45)" fontSize="7">
                W
              </text>
              <text x="10" y="3" textAnchor="middle" fill="rgba(255,255,255,0.45)" fontSize="7">
                E
              </text>
            </g>
          </svg>

          {/* Hover / Active Spot Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 min-h-[40px] bg-[#07110b]/90 border-t border-white/10 text-xs">
            <div className="flex items-center gap-2 text-[#d9ebe0] truncate">
              <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              {hoveredSpot ? (
                <span>
                  <strong className="text-white">{hoveredSpot.name}</strong>
                  <span className="text-white/55 ml-2 hidden sm:inline">{hoveredSpot.description}</span>
                </span>
              ) : hoverWorld ? (
                <span>
                  Click to travel to <strong className="text-amber-200">{getRegionAt(hoverWorld.x, hoverWorld.z).name}</strong>
                  <span className="text-white/55 ml-2">({Math.round(hoverWorld.x)}, {Math.round(hoverWorld.z)})</span>
                </span>
              ) : activeRestingSpot ? (
                <span>
                  Currently resting at <strong className="text-rose-200">{activeRestingSpot.name}</strong>
                </span>
              ) : (
                <span className="text-white/60">Click anywhere on map to travel · Rose pins are Rest Spots</span>
              )}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#9eb5a2]">
              <span className="flex items-center gap-1">
                <Navigation className="w-3 h-3 text-emerald-400" />
                You ({Math.round(playerPosition[0])}, {Math.round(playerPosition[2])})
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
