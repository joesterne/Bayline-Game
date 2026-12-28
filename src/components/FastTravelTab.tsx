import React, { useMemo, useState } from 'react';
import { formatMoney, getCityNewsImpact } from '../game/economy';
import {
  buildFastTravelNodes,
  evaluateFastTravelQuote,
  FastTravelKind,
  FastTravelNode,
} from '../game/fastTravel';
import {
  BAY_WATERLINE_X,
  CITY_MAX_Z,
  CITY_MIN_X,
  GOLDEN_GATE_PARK_BOUNDS,
  NORTH_BAY_WATERLINE_Z,
  SF_BUILDINGS,
  SF_ROADS,
} from '../game/sfMap';
import { EconomyState } from '../game/types';

interface FastTravelTabProps {
  economy: EconomyState;
  playerX: number;
  playerZ: number;
  currentDistrict: string;
  onFastTravel: (destinationId: string) => void;
  onOpenRealty: () => void;
}

const MAP_MIN_X = CITY_MIN_X - 10;
const MAP_MIN_Z = NORTH_BAY_WATERLINE_Z - 14;
const MAP_WIDTH = BAY_WATERLINE_X + 16 - MAP_MIN_X;
const MAP_HEIGHT = CITY_MAX_Z + 14 - MAP_MIN_Z;

function toMapPercent(x: number, z: number): { leftPct: number; topPct: number } {
  return {
    leftPct: ((x - MAP_MIN_X) / MAP_WIDTH) * 100,
    topPct: ((z - MAP_MIN_Z) / MAP_HEIGHT) * 100,
  };
}

export const FastTravelTab: React.FC<FastTravelTabProps> = ({
  economy,
  playerX,
  playerZ,
  currentDistrict,
  onFastTravel,
  onOpenRealty,
}) => {
  const [filter, setFilter] = useState<'all' | FastTravelKind>('all');
  const nodes = useMemo(() => buildFastTravelNodes(economy), [economy]);
  const newsImpact = getCityNewsImpact(economy);

  const defaultSelectedId = useMemo(() => {
    const unlockedNonNearby = nodes.find(
      (n) => evaluateFastTravelQuote(economy, n, playerX, playerZ).canTravel,
    );
    return unlockedNonNearby?.id ?? nodes[0]?.id ?? 'dist_fidi';
  }, [economy, nodes, playerX, playerZ]);

  const [selectedId, setSelectedId] = useState<string>(defaultSelectedId);

  const selectedNode: FastTravelNode =
    nodes.find((n) => n.id === selectedId) ?? nodes[0];
  const selectedQuote = evaluateFastTravelQuote(economy, selectedNode, playerX, playerZ);

  const filteredNodes = useMemo(() => {
    const base = filter === 'all' ? nodes : nodes.filter((n) => n.kind === filter);
    return [...base].sort((a, b) => {
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      if (a.kind !== b.kind) return a.kind === 'safehouse' ? -1 : 1;
      return 0;
    });
  }, [filter, nodes]);

  const ownedSafehousesCount = nodes.filter((n) => n.kind === 'safehouse' && n.unlocked).length;
  const totalSafehousesCount = nodes.filter((n) => n.kind === 'safehouse').length;
  const playerPosPct = toMapPercent(playerX, playerZ);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start" data-testid="fast-travel-panel">
      {/* Left Column: Interactive San Francisco Transit & Safehouse Map */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">San Francisco Transit &amp; Safehouse Grid</h3>
            <p className="text-xs text-slate-400">
              Select a city district or purchased safehouse pin to plot instant shuttle transit.
            </p>
          </div>
          <div className="text-xs font-mono-num text-slate-300">
            Now: <strong className="text-white">{currentDistrict}</strong>{' '}
            <span className="text-slate-500">
              ({Math.round(playerX)}, {Math.round(playerZ)})
            </span>
          </div>
        </div>

        {/* Interactive Map Viewport */}
        <div
          className="relative w-full aspect-[4/3] overflow-hidden select-none"
          data-testid="fast-travel-map"
          style={{
            backgroundColor: '#091526',
            border: '1px solid rgba(255,255,255,0.14)',
          }}
        >
          {/* Procedural Vector SF Map */}
          <svg
            viewBox={`${MAP_MIN_X} ${MAP_MIN_Z} ${MAP_WIDTH} ${MAP_HEIGHT}`}
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Bay Water */}
            <rect x={MAP_MIN_X} y={MAP_MIN_Z} width={MAP_WIDTH} height={MAP_HEIGHT} fill="#081628" />

            {/* SF Peninsula Landmass */}
            <path
              d={`M ${CITY_MIN_X} ${NORTH_BAY_WATERLINE_Z} L ${BAY_WATERLINE_X} ${NORTH_BAY_WATERLINE_Z} L ${BAY_WATERLINE_X} ${CITY_MAX_Z} L ${CITY_MIN_X} ${CITY_MAX_Z} Z`}
              fill="#111c2d"
              stroke="rgba(56, 189, 248, 0.25)"
              strokeWidth="1.2"
            />

            {/* Golden Gate Park Meadow Overlay */}
            <rect
              x={GOLDEN_GATE_PARK_BOUNDS.minX}
              y={GOLDEN_GATE_PARK_BOUNDS.minZ}
              width={GOLDEN_GATE_PARK_BOUNDS.maxX - GOLDEN_GATE_PARK_BOUNDS.minX}
              height={GOLDEN_GATE_PARK_BOUNDS.maxZ - GOLDEN_GATE_PARK_BOUNDS.minZ}
              fill="rgba(34, 197, 94, 0.14)"
              stroke="rgba(74, 222, 128, 0.24)"
              strokeWidth="0.7"
            />

            {/* Golden Gate Bridge Span hint across North Bay */}
            <line
              x1="-108"
              y1={NORTH_BAY_WATERLINE_Z - 6}
              x2="-20"
              y2={NORTH_BAY_WATERLINE_Z - 6}
              stroke="#e05a33"
              strokeWidth="1.8"
              opacity="0.88"
            />

            {/* Subtle Hill Contours (Pacific Heights, Nob Hill & Twin Peaks) */}
            <ellipse cx="-56" cy="-40" rx="34" ry="34" fill="rgba(148, 163, 184, 0.05)" />
            <ellipse cx="-132" cy="52" rx="38" ry="38" fill="rgba(148, 163, 184, 0.07)" />
            <ellipse cx="-132" cy="52" rx="20" ry="20" fill="rgba(148, 163, 184, 0.06)" />

            {/* SF Street Grid */}
            {SF_ROADS.map((road) => (
              <g key={road.name}>
                <line
                  x1={road.x1}
                  y1={road.z1}
                  x2={road.x2}
                  y2={road.z2}
                  stroke="#1f2f46"
                  strokeWidth={road.width * 0.65}
                  strokeLinecap="square"
                />
                <line
                  x1={road.x1}
                  y1={road.z1}
                  x2={road.x2}
                  y2={road.z2}
                  stroke="#334866"
                  strokeWidth="0.55"
                  strokeDasharray="3 3"
                />
              </g>
            ))}

            {/* Building Footprints */}
            {SF_BUILDINGS.map((b) => {
              const fill = b.companyId
                ? '#223b56'
                : b.propertyId
                  ? '#193b35'
                  : '#182436';
              const stroke = b.companyId
                ? 'rgba(56, 189, 248, 0.45)'
                : b.propertyId
                  ? 'rgba(16, 185, 129, 0.4)'
                  : 'rgba(255,255,255,0.08)';
              return (
                <rect
                  key={b.id}
                  x={b.x - b.width * 0.5}
                  y={b.z - b.depth * 0.5}
                  width={b.width}
                  height={b.depth}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="0.55"
                />
              );
            })}

            {/* District Watermark Labels */}
            <g fill="rgba(203, 213, 225, 0.36)" fontSize="6.4" fontWeight="700" textAnchor="middle">
              <text x="-126" y="-88">PRESIDIO</text>
              <text x="-54" y="-70">PACIFIC HEIGHTS</text>
              <text x="18" y="-86">MARINA</text>
              <text x="-126" y="-14">GOLDEN GATE PARK</text>
              <text x="-54" y="-16">NOB HILL</text>
              <text x="12" y="-30">FINANCIAL DIST.</text>
              <text x="58" y="-20">EMBARCADERO</text>
              <text x="-128" y="48">TWIN PEAKS</text>
              <text x="-54" y="48">MISSION</text>
              <text x="18" y="54">SOMA TECH</text>
              <text x="-144" y="138">OUTER SUNSET</text>
              <text x="-54" y="140">DOGPATCH</text>
              <text x="18" y="140">MISSION BAY</text>
            </g>

            {/* Active Route Vector from Player to Selected Destination */}
            <line
              x1={playerX}
              y1={playerZ}
              x2={selectedNode.x}
              y2={selectedNode.z}
              stroke={selectedQuote.canTravel ? '#38bdf8' : '#f59e0b'}
              strokeWidth="1.2"
              strokeDasharray="3 2.5"
              opacity="0.9"
            />
          </svg>

          {/* Live Player Position Marker */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
            style={{ left: `${playerPosPct.leftPct}%`, top: `${playerPosPct.topPct}%` }}
            aria-hidden="true"
          >
            <div
              className="w-3.5 h-3.5 rotate-45 bg-amber-400"
              style={{ border: '2px solid #091526', boxShadow: '0 0 0 2px rgba(250, 204, 21, 0.45)' }}
            />
            <span className="mt-0.5 px-1 bg-slate-950/85 text-[9px] font-mono-num font-bold text-amber-300 leading-tight">
              YOU
            </span>
          </div>

          {/* Clickable Map Pins */}
          {nodes.map((node) => {
            const { leftPct, topPct } = toMapPercent(node.x, node.z);
            const isSelected = node.id === selectedNode.id;
            const quote = evaluateFastTravelQuote(economy, node, playerX, playerZ);
            const isSafehouse = node.kind === 'safehouse';

            return (
              <button
                key={node.id}
                type="button"
                data-testid={`fast-travel-pin-${node.id}`}
                aria-label={`Select ${node.name}, ${node.unlocked ? `$${quote.fee} transit fare` : 'locked safehouse'}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedId(node.id)}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  zIndex: isSelected ? 20 : 10,
                }}
              >
                <span
                  className="flex items-center justify-center transition-transform duration-150 group-hover:scale-110"
                  style={{
                    width: isSelected ? '22px' : '16px',
                    height: isSelected ? '22px' : '16px',
                    backgroundColor: !node.unlocked
                      ? '#1e293b'
                      : isSafehouse
                        ? '#10b981'
                        : node.accentColor,
                    border: isSelected
                      ? '2px solid #ffffff'
                      : '1.5px solid #091526',
                    boxShadow: isSelected ? '0 0 0 3px rgba(224, 90, 51, 0.65)' : '0 2px 6px rgba(0,0,0,0.6)',
                  }}
                >
                  {isSafehouse ? (
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M2 7.5L8 2.5L14 7.5V14H10V10H6V14H2V7.5Z"
                        fill={node.unlocked ? '#052e16' : '#94a3b8'}
                      />
                    </svg>
                  ) : (
                    <span
                      className="w-1.5 h-1.5"
                      style={{ backgroundColor: '#091526' }}
                    />
                  )}
                </span>
                <span
                  className={`mt-0.5 px-1 text-[10px] font-mono-num font-bold leading-tight whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#e05a33] text-white'
                      : node.unlocked
                        ? 'bg-slate-950/85 text-slate-100'
                        : 'bg-slate-950/80 text-slate-400'
                  }`}
                >
                  {node.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Map Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono-num text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-sky-400 inline-block" />
              <span className="text-slate-300">District Hub</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-emerald-500 inline-block" />
              <span className="text-slate-300">Owned Safehouse ({ownedSafehousesCount}/{totalSafehousesCount})</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-slate-700 border border-slate-500 inline-block" />
              <span>Locked Safehouse</span>
            </span>
          </div>
          {newsImpact.priceDeltaPct !== 0 && (
            <span className={newsImpact.priceDeltaPct > 0 ? 'text-rose-300' : 'text-emerald-300'}>
              Transit Fares {newsImpact.priceDeltaPct > 0 ? `+${newsImpact.priceDeltaPct}%` : `${newsImpact.priceDeltaPct}%`} ({newsImpact.moodLabel})
            </span>
          )}
        </div>
      </div>

      {/* Right Column: Dispatch Panel & Destination Directory */}
      <div className="lg:col-span-5 flex flex-col gap-3.5">
        {/* Selected Destination Card */}
        <div
          className="p-4 flex flex-col gap-3"
          data-testid="fast-travel-selected"
          style={{
            backgroundColor: '#141c2b',
            border: selectedNode.unlocked
              ? '1px solid rgba(56, 189, 248, 0.35)'
              : '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono-num uppercase tracking-wider">
            <span
              className={
                selectedNode.kind === 'safehouse'
                  ? selectedNode.unlocked
                    ? 'text-emerald-400 font-bold'
                    : 'text-slate-400 font-bold'
                  : 'text-sky-300 font-bold'
              }
            >
              {selectedNode.kind === 'safehouse'
                ? selectedNode.unlocked
                  ? 'Owned Safehouse'
                  : 'Locked Safehouse'
                : 'Major District Hub'}
            </span>
            <span className="text-slate-400">{selectedNode.district}</span>
          </div>

          <div>
            <h4 className="font-display text-2xl font-bold text-white uppercase tracking-wide leading-none">
              {selectedNode.name}
            </h4>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{selectedNode.description}</p>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs font-mono-num">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Distance</div>
              <div className="text-sm font-bold text-white">{selectedQuote.distanceMeters}m</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Transit Fee</div>
              <div className="text-sm font-bold text-emerald-400">
                {selectedNode.unlocked ? formatMoney(selectedQuote.fee) : 'Locked'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Drop Coords</div>
              <div className="text-sm font-bold text-slate-200">
                {Math.round(selectedNode.x)}, {Math.round(selectedNode.z)}
              </div>
            </div>
          </div>

          {!selectedNode.unlocked ? (
            <button
              type="button"
              onClick={onOpenRealty}
              className="w-full py-2.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              Buy in Bay Realty ({formatMoney(selectedNode.propertyPrice ?? 0)})
            </button>
          ) : (
            <button
              type="button"
              disabled={!selectedQuote.canTravel}
              data-testid="fast-travel-confirm"
              onClick={() => onFastTravel(selectedNode.id)}
              className={`w-full py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedQuote.canTravel
                  ? 'bg-[#e05a33] hover:bg-[#eb6942] text-white cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {selectedQuote.canTravel
                ? `Pay ${formatMoney(selectedQuote.fee)} & Fast Travel`
                : selectedQuote.reasonBlocked}
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${nodes.length})` },
                { id: 'safehouse', label: `Safehouses (${totalSafehousesCount})` },
                { id: 'district', label: `Districts (${nodes.length - totalSafehousesCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === f.id
                    ? 'bg-slate-200 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Directory */}
        <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
          {filteredNodes.map((node) => {
            const q = evaluateFastTravelQuote(economy, node, playerX, playerZ);
            const isSelected = node.id === selectedNode.id;

            return (
              <button
                key={node.id}
                type="button"
                data-testid={`fast-travel-item-${node.id}`}
                onClick={() => setSelectedId(node.id)}
                className="w-full px-3 py-2 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected ? 'rgba(224, 90, 51, 0.14)' : '#141c2b',
                  border: isSelected
                    ? '1px solid rgba(224, 90, 51, 0.6)'
                    : '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{node.name}</div>
                  <div className="text-[11px] font-mono-num text-slate-400 truncate">
                    {node.kind === 'safehouse' ? 'Safehouse' : 'District'} · {node.district} · {q.distanceMeters}m
                  </div>
                </div>
                <div className="font-mono-num text-xs font-bold shrink-0 whitespace-nowrap">
                  {!node.unlocked ? (
                    <span className="text-slate-500">Locked</span>
                  ) : q.isNearby ? (
                    <span className="text-amber-300">Here</span>
                  ) : (
                    <span className={economy.cash >= q.fee ? 'text-emerald-400' : 'text-rose-400'}>
                      {formatMoney(q.fee)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
