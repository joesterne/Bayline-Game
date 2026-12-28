import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  getCompassCardinal,
  getNearbyPois,
  projectWorldToMinimap,
  SF_POIS,
} from '../game/minimap';
import { SECURITY_LASER_GRIDS } from '../game/reconDrone';
import {
  BAY_WATERLINE_X,
  CITY_MAX_Z,
  CITY_MIN_X,
  GOLDEN_GATE_PARK_BOUNDS,
  NORTH_BAY_WATERLINE_Z,
  SF_BUILDINGS,
  SF_ROADS,
} from '../game/sfMap';
import { HudSnapshot } from '../game/types';
import { getHudWeatherTheme } from '../game/weather';

interface MinimapProps {
  hud: HudSnapshot;
  ownedPropertyIds: ReadonlySet<string>;
  secretsCount: number;
  wantedLevel: number;
}

const CANVAS_CSS_WIDTH = 236;
const CANVAS_CSS_HEIGHT = 158;

export const Minimap: React.FC<MinimapProps> = ({
  hud,
  ownedPropertyIds,
  secretsCount,
  wantedLevel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [northUp, setNorthUp] = useState(false);
  const [zoomedOut, setZoomedOut] = useState(false);

  const scale = zoomedOut ? 1.05 : hud.inVehicle ? 1.25 : 1.55;
  const heading = getCompassCardinal(hud.playerYaw);

  const nearbyPois = useMemo(
    () => getNearbyPois(hud.playerX, hud.playerZ, zoomedOut ? 120 : 85, 2, ownedPropertyIds),
    [hud.playerX, hud.playerZ, zoomedOut, ownedPropertyIds],
  );

  // Render crisp bird's-eye district map with streets, landmarks, POIs, actors & player heading
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(CANVAS_CSS_WIDTH * dpr);
    const targetH = Math.round(CANVAS_CSS_HEIGHT * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const w = CANVAS_CSS_WIDTH;
    const h = CANVAS_CSS_HEIGHT;
    const mapAngle = northUp ? 0 : hud.playerYaw;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. San Francisco Bay water backdrop
    ctx.fillStyle = '#0a1f31';
    ctx.fillRect(0, 0, w, h);

    // 2. Rotated bird's-eye district geometry layer
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(mapAngle);

    const toLocal = (wx: number, wz: number): [number, number] => [
      (wx - hud.playerX) * scale,
      (wz - hud.playerZ) * scale,
    ];

    // Peninsula landmass + subtle shoreline highlight
    const [landX, landZ] = toLocal(CITY_MIN_X, NORTH_BAY_WATERLINE_Z);
    const landW = (BAY_WATERLINE_X - CITY_MIN_X) * scale;
    const landH = (CITY_MAX_Z - NORTH_BAY_WATERLINE_Z) * scale;
    ctx.fillStyle = '#18202b';
    ctx.fillRect(landX, landZ, landW, landH);
    ctx.strokeStyle = 'rgba(125, 185, 226, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(landX, landZ, landW, landH);

    // Golden Gate Park emerald meadow tint
    const [parkX, parkZ] = toLocal(GOLDEN_GATE_PARK_BOUNDS.minX, GOLDEN_GATE_PARK_BOUNDS.minZ);
    const parkW = (GOLDEN_GATE_PARK_BOUNDS.maxX - GOLDEN_GATE_PARK_BOUNDS.minX) * scale;
    const parkH = (GOLDEN_GATE_PARK_BOUNDS.maxZ - GOLDEN_GATE_PARK_BOUNDS.minZ) * scale;
    ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
    ctx.fillRect(parkX, parkZ, parkW, parkH);

    // Subtle elevation contour tints over Nob Hill, Presidio & Twin Peaks ridges
    const hills: Array<[number, number, number]> = [
      [-56, -40, 48],
      [-132, 52, 54],
    ];
    for (const [hx, hz, hr] of hills) {
      const [hillX, hillZ] = toLocal(hx, hz);
      const hillGrad = ctx.createRadialGradient(hillX, hillZ, 4, hillX, hillZ, hr * scale);
      hillGrad.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
      hillGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.arc(hillX, hillZ, hr * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main San Francisco Streets
    ctx.lineCap = 'square';
    for (let i = 0; i < SF_ROADS.length; i++) {
      const r = SF_ROADS[i];
      const [x1, z1] = toLocal(r.x1, r.z1);
      const [x2, z2] = toLocal(r.x2, r.z2);
      const isMajor = r.name === 'Market Blvd' || r.name === 'The Embarcadero';

      ctx.strokeStyle = isMajor ? '#384659' : '#2d3848';
      ctx.lineWidth = r.width * scale * 0.72;
      ctx.beginPath();
      ctx.moveTo(x1, z1);
      ctx.lineTo(x2, z2);
      ctx.stroke();

      // Subtle centerline dash on major SF boulevards
      if (isMajor) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, z1);
        ctx.lineTo(x2, z2);
        ctx.stroke();
      }
    }

    // Building Footprints (architectural tint by role)
    for (let i = 0; i < SF_BUILDINGS.length; i++) {
      const b = SF_BUILDINGS[i];
      const [bx, bz] = toLocal(b.x - b.width * 0.5, b.z - b.depth * 0.5);
      const bw = b.width * scale;
      const bd = b.depth * scale;
      const ownedProp = b.propertyId ? ownedPropertyIds.has(b.propertyId) : false;

      ctx.fillStyle = b.companyId
        ? '#1a3656'
        : b.propertyId
          ? ownedProp
            ? '#164434'
            : '#22332d'
          : b.id === 'b_transamerica' || b.id === 'b_ferry'
            ? '#3c342b'
            : '#232c39';
      ctx.fillRect(bx, bz, bw, bd);

      ctx.strokeStyle = b.companyId
        ? 'rgba(56, 189, 248, 0.4)'
        : b.propertyId && ownedProp
          ? 'rgba(16, 185, 129, 0.5)'
          : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(bx, bz, bw, bd);
    }

    // Dynamic traffic, guards, police & mission actors (skip static campus/property duplicates)
    for (let i = 0; i < hud.minimapActors.length; i++) {
      const a = hud.minimapActors[i];
      if (a.kind === 'campus' || a.kind === 'property') continue;
      const [ax, az] = toLocal(a.x, a.z);

      if (a.kind === 'mission') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#080c14';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ax, az - 5.5);
        ctx.lineTo(ax + 5.5, az);
        ctx.lineTo(ax, az + 5.5);
        ctx.lineTo(ax - 5.5, az);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (a.kind === 'police') {
        const flashBlue = Math.floor(Date.now() / 220) % 2 === 0;
        ctx.fillStyle = a.alerted ? (flashBlue ? '#3b82f6' : '#ef4444') : '#60a5fa';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(ax, az, a.alerted ? 4.2 : 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (a.kind === 'guard') {
        const thermalOn = hud.droneMode.active && hud.droneMode.thermalMode;
        if (a.spotted || thermalOn) {
          ctx.strokeStyle = thermalOn ? '#fb923c' : '#22d3ee';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ax, az, 5.1, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = a.alerted
          ? '#ef4444'
          : thermalOn
            ? '#fb923c'
            : a.spotted
              ? '#22d3ee'
              : '#f59e0b';
        ctx.beginPath();
        ctx.arc(ax, az, a.alerted ? 3.5 : a.spotted || thermalOn ? 3.1 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(ax, az, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Security Laser Grids on Minimap during Drone Thermal Imaging mode
    if (hud.droneMode.active && hud.droneMode.thermalMode) {
      for (let i = 0; i < SECURITY_LASER_GRIDS.length; i++) {
        const lg = SECURITY_LASER_GRIDS[i];
        const [lx, lz] = toLocal(lg.x, lg.z);
        const halfSpan = Math.max(4, lg.width * 0.45 * scale);
        ctx.save();
        ctx.translate(lx, lz);
        ctx.rotate(lg.yaw);
        ctx.strokeStyle = '#ff2a6d';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-halfSpan, -1.5);
        ctx.lineTo(halfSpan, -1.5);
        ctx.moveTo(-halfSpan, 1.5);
        ctx.lineTo(halfSpan, 1.5);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Active Recon Drone position & scan perimeter circle
    if (hud.droneMode.active) {
      const [dx, dz] = toLocal(hud.droneMode.droneX, hud.droneMode.droneZ);
      ctx.strokeStyle = hud.droneMode.thermalMode
        ? 'rgba(251, 146, 60, 0.65)'
        : 'rgba(34, 211, 238, 0.52)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(dx, dz, hud.droneMode.scanRadiusMeters * scale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = hud.droneMode.thermalMode ? '#fb923c' : '#22d3ee';
      ctx.strokeStyle = '#080c14';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(dx, dz - 4.5);
      ctx.lineTo(dx + 4.5, dz);
      ctx.lineTo(dx, dz + 4.5);
      ctx.lineTo(dx - 4.5, dz);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // 3. Unrotated Screen-Space POI Icons & Crisp Readable Labels
    ctx.font = '600 9px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (let i = 0; i < SF_POIS.length; i++) {
      const poi = SF_POIS[i];
      const proj = projectWorldToMinimap(
        poi.x,
        poi.z,
        hud.playerX,
        hud.playerZ,
        hud.playerYaw,
        scale,
        w,
        h,
        northUp,
        10,
      );
      if (!proj.inBounds) continue;

      const owned = poi.propertyId ? ownedPropertyIds.has(poi.propertyId) : false;
      const fillColor =
        poi.category === 'property' ? (owned ? '#10b981' : '#94a3b8') : poi.color;

      ctx.save();
      ctx.translate(proj.x, proj.y);
      ctx.fillStyle = fillColor;
      ctx.strokeStyle = '#080c14';
      ctx.lineWidth = 1.4;

      ctx.beginPath();
      if (poi.category === 'campus') {
        ctx.rect(-4, -4, 8, 8);
      } else if (poi.category === 'property') {
        // House roof silhouette
        ctx.moveTo(0, -5);
        ctx.lineTo(4.5, -0.5);
        ctx.lineTo(3.5, -0.5);
        ctx.lineTo(3.5, 4);
        ctx.lineTo(-3.5, 4);
        ctx.lineTo(-3.5, -0.5);
        ctx.lineTo(-4.5, -0.5);
        ctx.closePath();
      } else {
        // Landmark diamond
        ctx.moveTo(0, -4.5);
        ctx.lineTo(4.5, 0);
        ctx.lineTo(0, 4.5);
        ctx.lineTo(-4.5, 0);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();

      // Show crisp micro-label for nearby POIs in close district view
      const dist = Math.hypot(poi.x - hud.playerX, poi.z - hud.playerZ);
      if (!zoomedOut && dist <= 56) {
        ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
        ctx.fillText(poi.shortLabel, 0.8, 6.8);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(poi.shortLabel, 0, 6);
      }
      ctx.restore();
    }

    // 4. Off-screen Tracked Mission Edge Pointer (if mission target is outside frame)
    const missionActor = hud.minimapActors.find((a) => a.kind === 'mission');
    if (missionActor) {
      const mProj = projectWorldToMinimap(
        missionActor.x,
        missionActor.z,
        hud.playerX,
        hud.playerZ,
        hud.playerYaw,
        scale,
        w,
        h,
        northUp,
        9,
      );
      if (!mProj.inBounds) {
        ctx.save();
        ctx.translate(mProj.clampedX, mProj.clampedY);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#080c14';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 5);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Player Position Marker + Soft Forward Field-of-View Cone
    const playerArrowAngle = northUp ? -hud.playerYaw : 0;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(playerArrowAngle);

    // Subtle forward vision cone
    const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    coneGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    coneGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 28, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    // Crisp directional player arrow
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#080c14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [hud, northUp, zoomedOut, scale, ownedPropertyIds]);

  const weatherTheme = getHudWeatherTheme(hud.weather);

  return (
    <section
      data-testid="hud-minimap"
      data-minimap-orientation={northUp ? 'north-up' : 'heading-up'}
      data-minimap-zoom={zoomedOut ? 'wide' : 'district'}
      aria-label={`District minimap: ${hud.district}`}
      className="flex flex-col overflow-hidden transition-colors duration-300"
      style={{
        backgroundColor: weatherTheme.panelBg,
        border:
          wantedLevel >= 3
            ? '1px solid rgba(239, 68, 68, 0.55)'
            : `1px solid ${weatherTheme.panelBorder}`,
        boxShadow: weatherTheme.panelShadow,
      }}
    >
      {/* Top District & Map Controls Header */}
      <div
        className="px-2.5 py-1.5 flex items-center justify-between gap-2"
        style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            data-testid="minimap-district"
            className="text-[11px] font-bold tracking-wide text-slate-100 truncate"
          >
            {hud.district}
          </span>
          <span className="text-slate-500 text-[10px]" aria-hidden="true">
            ·
          </span>
          <span
            data-testid="minimap-heading"
            className="font-mono-num text-[10px] font-semibold text-amber-300 shrink-0"
          >
            {heading}
          </span>
        </div>

        <div className="flex items-center gap-1 pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label={northUp ? 'Switch minimap to heading-up mode' : 'Switch minimap to north-up mode'}
            onClick={(e) => {
              e.currentTarget.blur();
              setNorthUp((prev) => !prev);
            }}
            className={`px-1.5 py-0.5 text-[10px] font-mono-num font-semibold transition-colors cursor-pointer ${
              northUp
                ? 'bg-sky-600/80 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {northUp ? 'N-UP' : 'HDG'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={zoomedOut ? 'Zoom minimap into current district' : 'Zoom minimap out to wider view'}
            onClick={(e) => {
              e.currentTarget.blur();
              setZoomedOut((prev) => !prev);
            }}
            className="px-1.5 py-0.5 text-[10px] font-mono-num font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {zoomedOut ? '+' : '−'}
          </button>
        </div>
      </div>

      {/* Bird's-Eye Canvas Viewport */}
      <div className="relative bg-[#0a1f31]">
        <canvas
          ref={canvasRef}
          data-testid="minimap-canvas"
          style={{ width: `${CANVAS_CSS_WIDTH}px`, height: `${CANVAS_CSS_HEIGHT}px` }}
          className="block"
        />

        {/* North Compass Readout */}
        <div
          className="absolute top-1.5 left-2 font-mono-num text-[10px] font-bold text-slate-200/90 hud-text-shadow"
          aria-hidden="true"
        >
          {northUp ? 'N' : `N · ${heading}`}
        </div>

        {/* Live Player Coordinate Readout */}
        <div
          data-testid="minimap-coords"
          className="absolute bottom-1.5 left-2 font-mono-num text-[10px] text-slate-300/85 hud-text-shadow"
        >
          {Math.round(hud.playerX)}, {Math.round(hud.playerZ)}
        </div>

        {/* Stolen Secrets Indicator */}
        {secretsCount > 0 && (
          <div className="absolute bottom-1.5 right-2 text-[10px] font-semibold text-sky-300 hud-text-shadow">
            {secretsCount} Secret{secretsCount > 1 ? 's' : ''}
          </div>
        )}
      </div>

      {/* Nearby POIs Readout */}
      <div
        data-testid="minimap-nearby-pois"
        className="px-2.5 py-1.5 flex flex-col gap-1"
        style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}
      >
        {nearbyPois.length > 0 ? (
          nearbyPois.map((poi) => (
            <div key={poi.id} className="flex items-center justify-between gap-2 text-[11px] leading-tight">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-1.5 h-1.5 shrink-0"
                  aria-hidden="true"
                  style={{
                    backgroundColor:
                      poi.category === 'property'
                        ? poi.owned
                          ? '#10b981'
                          : '#94a3b8'
                        : poi.color,
                  }}
                />
                <span className="text-slate-200 font-medium truncate">{poi.name}</span>
              </div>
              <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                {poi.distanceMeters}m
              </span>
            </div>
          ))
        ) : (
          <div className="text-[11px] text-slate-400">Open bayfront corridor</div>
        )}
      </div>
    </section>
  );
};
