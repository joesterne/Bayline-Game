import React, { useEffect, useMemo, useState } from 'react';
import { PHOTO_FILTER_PRESETS } from '../game/combatFeedback';
import { formatMoney, TECH_COMPANIES, WEAPONS } from '../game/economy';
import { CompanyId, EconomyState, HudSnapshot, PhotoModeSettings, WeaponId } from '../game/types';
import { getHudWeatherTheme, WEATHER_PROFILES } from '../game/weather';
import { computeOutfitWeatherEffects, OUTFITS } from '../game/wardrobe';
import { Minimap } from './Minimap';
import { TouchActionType, TouchControlsOverlay } from './TouchControlsOverlay';
import { WantedLevelIndicator } from './WantedLevelIndicator';
import { WeatherHudLayer } from './WeatherHudLayer';

interface GameHudProps {
  economy: EconomyState;
  hud: HudSnapshot;
  muted: boolean;
  touchUiEnabled: boolean;
  onToggleTouchUi: () => void;
  onTouchMove: (x: number, y: number, autoSprint: boolean) => void;
  onTouchAction: (action: TouchActionType, active: boolean) => void;
  onTouchJumpStart: () => void;
  onTouchJumpEnd: () => void;
  onTouchInteract: () => void;
  onCycleWeapon: () => void;
  onEquipWeapon: (w: WeaponId) => void;
  onOpenInventory: () => void;
  onOpenCharacter: () => void;
  onOpenPhone: () => void;
  onOpenNpcChat: () => void;
  onCycleWeather: () => void;
  onTogglePhotoMode: () => void;
  onUpdatePhotoMode: (patch: Partial<PhotoModeSettings>) => void;
  onCapturePhoto: () => void;
  onRecallDrone: () => void;
  onPulseDroneScan: () => void;
  onFlyDroneToCampus: (companyId: CompanyId) => void;
  onToggleDroneThermal: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

function formatClock(minutes: number): string {
  const total = Math.floor(minutes) % 1440;
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${suffix}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  economy,
  hud,
  muted,
  touchUiEnabled,
  onToggleTouchUi,
  onTouchMove,
  onTouchAction,
  onTouchJumpStart,
  onTouchJumpEnd,
  onTouchInteract,
  onCycleWeapon,
  onEquipWeapon,
  onOpenInventory,
  onOpenCharacter,
  onOpenPhone,
  onOpenNpcChat,
  onCycleWeather,
  onTogglePhotoMode,
  onUpdatePhotoMode,
  onCapturePhoto,
  onRecallDrone,
  onPulseDroneScan,
  onFlyDroneToCampus,
  onToggleDroneThermal,
  onToggleMute,
  onPause,
}) => {
  const [ghostHp, setGhostHp] = useState(economy.vitals.hp);
  const [ghostStamina, setGhostStamina] = useState(economy.vitals.stamina);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);

  const ownedPropertyIds = useMemo(
    () => new Set(economy.properties.filter((p) => p.owned).map((p) => p.id)),
    [economy.properties],
  );

  // Delayed trailing damage/drain ghost bars
  useEffect(() => {
    const id = window.setTimeout(() => {
      setGhostHp(economy.vitals.hp);
      setGhostStamina(economy.vitals.stamina);
    }, 260);
    return () => clearTimeout(id);
  }, [economy.vitals.hp, economy.vitals.stamina]);

  const equipped = WEAPONS[economy.inventory.equippedWeapon];
  const ammoCount = economy.inventory.ammo[economy.inventory.equippedWeapon] ?? 0;
  const hpPct = Math.max(0, Math.min(100, (economy.vitals.hp / economy.vitals.maxHp) * 100));
  const ghostHpPct = Math.max(hpPct, Math.min(100, (ghostHp / economy.vitals.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (economy.vitals.stamina / economy.vitals.maxStamina) * 100));
  const ghostStamPct = Math.max(stamPct, Math.min(100, (ghostStamina / economy.vitals.maxStamina) * 100));
  const armorPct = Math.max(0, Math.min(100, (economy.vitals.armor / economy.vitals.maxArmor) * 100));
  const lowHp = hpPct <= 28;
  const claimableMissions = economy.dailyMissions.filter((m) => m.status === 'completed').length;
  const weatherTheme = useMemo(() => getHudWeatherTheme(hud.weather), [hud.weather]);
  const activeOutfit = OUTFITS[economy.appearance.outfitId] ?? OUTFITS.commuter_hoodie;
  const outfitWeatherFx = useMemo(
    () => computeOutfitWeatherEffects(economy.appearance.outfitId, hud.weather),
    [economy.appearance.outfitId, hud.weather],
  );

  const photoActive = hud.photoMode.active;

  if (photoActive) {
    return (
      <div
        data-testid="photo-hud"
        data-touch-ui={touchUiEnabled ? '1' : '0'}
        className="fixed inset-0 z-10 pointer-events-none select-none"
      >
        {touchUiEnabled && (
          <TouchControlsOverlay
            economy={economy}
            hud={hud}
            panelBg="rgba(10, 14, 22, 0.88)"
            panelBorder="rgba(255, 255, 255, 0.2)"
            onTouchMove={onTouchMove}
            onTouchAction={onTouchAction}
            onTouchJumpStart={onTouchJumpStart}
            onTouchJumpEnd={onTouchJumpEnd}
            onTouchInteract={onTouchInteract}
            onCycleWeapon={onCycleWeapon}
          />
        )}
        {hud.photoMode.hideHud ? (
          <div className="fixed bottom-5 right-5 flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => onUpdatePhotoMode({ hideHud: false })}
              className="h-9 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              style={{
                backgroundColor: 'rgba(10, 14, 22, 0.88)',
                border: '1px solid rgba(255,255,255,0.18)',
              }}
            >
              Show Controls [H]
            </button>
            <button
              type="button"
              onClick={onCapturePhoto}
              className="h-9 px-3.5 text-xs font-semibold text-white hover:bg-[#eb6942] transition-colors cursor-pointer"
              style={{
                backgroundColor: '#e05a33',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              Capture PNG
            </button>
          </div>
        ) : (
          <div
            data-testid="photo-mode-dock"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 w-[min(94vw,840px)] px-4 py-3 flex flex-col gap-3 pointer-events-auto"
            style={{
              backgroundColor: 'rgba(10, 14, 22, 0.92)',
              border: '1px solid rgba(255,255,255,0.16)',
              boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-lg font-bold tracking-wide text-white uppercase">
                  Photo Mode
                </span>
                <span className="text-[11px] font-mono-num text-slate-400">
                  WASD Fly · E / Q Elevation · Drag Orbit · Shift Boost
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdatePhotoMode({ hideHud: true })}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Hide HUD [H]
                </button>
                <button
                  type="button"
                  onClick={onCapturePhoto}
                  data-testid="photo-capture-btn"
                  className="px-3 py-1 text-xs font-semibold text-white bg-[#e05a33] hover:bg-[#eb6942] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Capture PNG
                </button>
                <button
                  type="button"
                  onClick={onTogglePhotoMode}
                  data-testid="photo-exit-btn"
                  className="px-2.5 py-1 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Exit [F8]
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-3">
              <label className="md:col-span-3 flex items-center gap-2 text-xs text-slate-300">
                <span className="w-8 font-mono-num text-slate-400">FOV</span>
                <input
                  type="range"
                  min={30}
                  max={95}
                  step={1}
                  value={hud.photoMode.fov}
                  onChange={(e) => onUpdatePhotoMode({ fov: Number(e.target.value) })}
                  className="flex-1 accent-[#e05a33] cursor-pointer"
                />
                <span className="w-8 text-right font-mono-num text-white">{hud.photoMode.fov}°</span>
              </label>

              <label className="md:col-span-3 flex items-center gap-2 text-xs text-slate-300">
                <span className="w-8 font-mono-num text-slate-400">TILT</span>
                <input
                  type="range"
                  min={-20}
                  max={20}
                  step={1}
                  value={hud.photoMode.rollDeg}
                  onChange={(e) => onUpdatePhotoMode({ rollDeg: Number(e.target.value) })}
                  className="flex-1 accent-[#e05a33] cursor-pointer"
                />
                <span className="w-9 text-right font-mono-num text-white">{hud.photoMode.rollDeg}°</span>
              </label>

              <div className="md:col-span-6 flex flex-wrap items-center justify-end gap-1.5">
                {PHOTO_FILTER_PRESETS.map((preset) => {
                  const active = hud.photoMode.filter === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdatePhotoMode({ filter: preset.id })}
                      className={`px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (hud.droneMode.active) {
    const dm = hud.droneMode;
    const isThermal = dm.thermalMode;
    const spottedTotal = Object.keys(economy.recon.spottedGuards).length;
    const scoutedCampusesTotal = Object.values(economy.recon.scoutedCampuses).filter((c) => c?.scouted).length;
    const batteryColor = dm.battery <= 20 ? '#f59e0b' : isThermal ? '#fb923c' : '#22d3ee';

    return (
      <div
        data-testid="drone-recon-hud"
        data-drone-thermal={isThermal ? '1' : '0'}
        data-touch-ui={touchUiEnabled ? '1' : '0'}
        className="fixed inset-0 z-10 pointer-events-none select-none"
      >
        {/* Thermal FLIR Camera Optical Filter Layer (Zero backdrop-blur) */}
        {isThermal && (
          <div
            data-testid="drone-thermal-filter-overlay"
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none"
            style={{
              backgroundColor: 'rgba(8, 28, 72, 0.24)',
              backgroundImage:
                'radial-gradient(circle at 50% 50%, rgba(12, 34, 84, 0.05) 40%, rgba(6, 20, 56, 0.42) 86%, rgba(3, 10, 28, 0.64) 100%), repeating-linear-gradient(0deg, rgba(56, 189, 248, 0.05) 0px, rgba(56, 189, 248, 0.05) 1px, transparent 1px, transparent 4px)',
            }}
          />
        )}

        {/* Crisp Tactical Optical / Thermal Frame (Zero backdrop-blur) */}
        <div
          className="fixed inset-3 pointer-events-none transition-colors duration-200"
          style={{
            border: isThermal
              ? '1px solid rgba(251, 146, 60, 0.58)'
              : '1px solid rgba(34, 211, 238, 0.3)',
            boxShadow: isThermal
              ? 'inset 0 0 78px rgba(30, 58, 138, 0.32)'
              : 'inset 0 0 65px rgba(8, 51, 68, 0.28)',
          }}
        />

        {/* Center Thermal Targeting Reticle when FLIR mode is active */}
        {isThermal && (
          <svg
            aria-hidden="true"
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-60"
            width="92"
            height="92"
            viewBox="0 0 92 92"
          >
            <circle cx="46" cy="46" r="24" fill="none" stroke="#fb923c" strokeWidth="1" strokeDasharray="4 4" />
            <line x1="46" y1="8" x2="46" y2="20" stroke="#38bdf8" strokeWidth="1.2" />
            <line x1="46" y1="72" x2="46" y2="84" stroke="#38bdf8" strokeWidth="1.2" />
            <line x1="8" y1="46" x2="20" y2="46" stroke="#38bdf8" strokeWidth="1.2" />
            <line x1="72" y1="46" x2="84" y2="46" stroke="#38bdf8" strokeWidth="1.2" />
          </svg>
        )}

        {/* World-Projected Live Guard Threat Markers */}
        <div data-testid="drone-guard-markers" className="fixed inset-0 pointer-events-none overflow-hidden">
          {hud.droneGuardMarkers.map((m) => {
            const thermalHighlight = isThermal;
            const throughWall = Boolean(m.occluded || m.hidden);
            return (
              <div
                key={m.id}
                data-testid={`drone-guard-marker-${m.id}`}
                data-spotted={m.spotted ? '1' : '0'}
                data-occluded={m.occluded ? '1' : '0'}
                data-hidden={m.hidden ? '1' : '0'}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex ${throughWall ? 'flex-col-reverse' : 'flex-col'} items-center gap-0.5`}
                style={{
                  left: `${m.screenX.toFixed(2)}%`,
                  top: `${m.screenY.toFixed(2)}%`,
                }}
              >
                <div
                  className="px-2 py-0.5 flex items-center gap-1.5 text-[10px] font-mono-num font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: m.alerted
                      ? 'rgba(127, 29, 29, 0.92)'
                      : thermalHighlight
                        ? 'rgba(67, 20, 7, 0.92)'
                        : m.spotted
                          ? 'rgba(8, 51, 68, 0.9)'
                          : 'rgba(15, 23, 42, 0.85)',
                    border: m.alerted
                      ? '1px solid rgba(248, 113, 113, 0.9)'
                      : thermalHighlight
                        ? '1px solid rgba(251, 146, 60, 0.9)'
                        : m.spotted
                          ? '1px solid rgba(34, 211, 238, 0.85)'
                          : '1px solid rgba(148, 163, 184, 0.5)',
                    color: m.alerted
                      ? '#fecaca'
                      : thermalHighlight
                        ? '#fed7aa'
                        : m.spotted
                          ? '#a5f3fc'
                          : '#e2e8f0',
                  }}
                >
                  <span>{m.spotted || thermalHighlight ? m.label : 'UNSCANNED CONTACT'}</span>
                  {thermalHighlight && throughWall && (
                    <span className="text-amber-300">· THROUGH WALL</span>
                  )}
                  <span className="text-slate-300">{m.distanceMeters}m</span>
                </div>
                <div className="w-16 h-1 bg-slate-950/90 border border-white/15 overflow-hidden">
                  <div
                    className="h-full"
                    style={{
                      width: `${m.hpPct}%`,
                      backgroundColor: m.alerted
                        ? '#ef4444'
                        : thermalHighlight
                          ? '#fb923c'
                          : '#22d3ee',
                    }}
                  />
                </div>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <polygon
                    points="8,1 15,8 8,15 1,8"
                    fill="none"
                    stroke={
                      m.alerted
                        ? '#ef4444'
                        : thermalHighlight
                          ? '#fb923c'
                          : m.spotted
                            ? '#22d3ee'
                            : '#94a3b8'
                    }
                    strokeWidth="1.6"
                  />
                  <circle
                    cx="8"
                    cy="8"
                    r="2.2"
                    fill={
                      m.alerted
                        ? '#ef4444'
                        : thermalHighlight
                          ? '#fde047'
                          : m.spotted
                            ? '#22d3ee'
                            : '#94a3b8'
                    }
                  />
                </svg>
              </div>
            );
          })}
        </div>

        {/* World-Projected Security Laser Grid Markers (Highlighted Through Walls in Thermal Mode) */}
        {hud.droneLaserMarkers.length > 0 && (
          <div data-testid="drone-laser-markers" className="fixed inset-0 pointer-events-none overflow-hidden">
            {hud.droneLaserMarkers.map((lg) => (
              <div
                key={lg.id}
                data-testid={`drone-laser-marker-${lg.id}`}
                data-occluded={lg.occluded ? '1' : '0'}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5"
                style={{
                  left: `${lg.screenX.toFixed(2)}%`,
                  top: `${lg.screenY.toFixed(2)}%`,
                }}
              >
                <div
                  className="px-2 py-0.5 flex items-center gap-1.5 text-[10px] font-mono-num font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: 'rgba(76, 5, 25, 0.92)',
                    border: '1px solid rgba(251, 113, 133, 0.92)',
                    color: '#ffe4e6',
                  }}
                >
                  <span>{lg.label}</span>
                  <span className="text-rose-300">{lg.beamCount} BEAMS</span>
                  {lg.occluded && <span className="text-amber-300">· THROUGH WALL</span>}
                  <span className="text-slate-300">{lg.distanceMeters}m</span>
                </div>
                <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
                  <rect x="1" y="1" width="18" height="14" fill="rgba(76,5,25,0.45)" stroke="#fb7185" strokeWidth="1.2" />
                  <line x1="2" y1="5" x2="18" y2="5" stroke="#ff2a6d" strokeWidth="1.3" />
                  <line x1="2" y1="8" x2="18" y2="8" stroke="#ff2a6d" strokeWidth="1.3" />
                  <line x1="2" y1="11" x2="18" y2="11" stroke="#ff2a6d" strokeWidth="1.3" />
                </svg>
              </div>
            ))}
          </div>
        )}

        {/* TOP TELEMETRY BAR + NOTIFICATIONS */}
        <div className="fixed top-5 left-5 right-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-2 max-w-xl">
            <div
              data-testid="drone-hud-topbar"
              className="px-4 py-2.5 flex flex-wrap items-center gap-4"
              style={{
                backgroundColor: isThermal ? 'rgba(6, 12, 26, 0.94)' : 'rgba(8, 15, 26, 0.92)',
                border: isThermal
                  ? '1px solid rgba(251, 146, 60, 0.52)'
                  : '1px solid rgba(34, 211, 238, 0.42)',
                boxShadow: '0 10px 28px rgba(0,0,0,0.55)',
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 shrink-0 ${isThermal ? 'bg-orange-400' : 'bg-cyan-400'}`}
                  aria-hidden="true"
                />
                <span className="font-display text-lg font-bold tracking-wide text-white uppercase">
                  {isThermal ? 'SkyPulse FLIR Thermal' : 'SkyPulse Recon'}
                </span>
                <span className={`text-xs font-mono-num ${isThermal ? 'text-orange-300' : 'text-cyan-300'}`}>
                  {hud.district}
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono-num text-xs">
                <span className="text-slate-400">BAT</span>
                <div className="w-20 h-2 bg-slate-900 border border-white/10 overflow-hidden">
                  <div
                    className="h-full"
                    style={{ width: `${Math.max(0, Math.min(100, dm.battery))}%`, backgroundColor: batteryColor }}
                  />
                </div>
                <span className="font-bold" style={{ color: batteryColor }}>
                  {dm.battery}%
                </span>
              </div>

              <div className="flex items-center gap-3 font-mono-num text-xs text-slate-300">
                <span>ALT {dm.altitudeMeters}m</span>
                <span>RNG {dm.distanceFromPlayerMeters}/{dm.maxRangeMeters}m</span>
                <span>SCAN {dm.scanRadiusMeters}m</span>
                <span className={isThermal ? 'text-orange-300 font-bold' : 'text-slate-400'}>
                  {isThermal ? 'OPTICS: FLIR X-RAY' : 'OPTICS: DAYLIGHT'}
                </span>
              </div>
            </div>

            {isThermal && (
              <div
                data-testid="drone-thermal-legend"
                className="px-3 py-1.5 flex flex-wrap items-center gap-4 text-[11px] font-mono-num"
                style={{
                  backgroundColor: 'rgba(6, 12, 26, 0.92)',
                  border: '1px solid rgba(251, 146, 60, 0.4)',
                }}
              >
                <span className="text-slate-300 uppercase tracking-wider font-bold">Thermal Spectrum</span>
                <span className="flex items-center gap-1.5 text-sky-300">
                  <span className="w-2.5 h-2.5 bg-sky-800 border border-sky-400/50" />
                  Cold Structure
                </span>
                <span className="flex items-center gap-1.5 text-orange-300 font-semibold">
                  <span className="w-2.5 h-2.5 bg-orange-500 border border-yellow-300" />
                  Guard Heat (Through Walls)
                </span>
                <span className="flex items-center gap-1.5 text-rose-300 font-semibold">
                  <span className="w-2.5 h-2.5 bg-rose-500 border border-rose-300" />
                  Laser Grids ({dm.laserGridsDetected})
                </span>
              </div>
            )}

            {economy.notifications.slice(-2).map((n) => (
              <div
                key={n.id}
                className="px-3 py-1.5 text-xs font-medium leading-snug"
                style={{
                  backgroundColor:
                    n.tone === 'secret'
                      ? 'rgba(12, 54, 78, 0.94)'
                      : n.tone === 'alert'
                        ? 'rgba(127, 29, 29, 0.92)'
                        : 'rgba(11, 16, 26, 0.9)',
                  border: '1px solid rgba(34, 211, 238, 0.3)',
                  color: '#f1f5f9',
                }}
              >
                {n.text}
              </div>
            ))}
          </div>

          {/* TOP-RIGHT: Recon Intel Summary + Quick Campus Recon Vectors */}
          <div className="flex flex-col items-end gap-2 pointer-events-auto">
            <div
              className="px-3.5 py-2 flex items-center gap-4 font-mono-num text-xs"
              style={{
                backgroundColor: isThermal ? 'rgba(6, 12, 26, 0.94)' : 'rgba(8, 15, 26, 0.92)',
                border: isThermal
                  ? '1px solid rgba(251, 146, 60, 0.45)'
                  : '1px solid rgba(34, 211, 238, 0.36)',
              }}
            >
              <span className="text-slate-200">
                Campuses Scouted: <strong className="text-cyan-300">{scoutedCampusesTotal}/4</strong>
              </span>
              <span className="text-slate-200">
                Guards Tagged: <strong className="text-amber-300">{spottedTotal}</strong>
              </span>
              {isThermal && (
                <span className="text-slate-200">
                  Laser Grids: <strong className="text-rose-400">{dm.laserGridsDetected}</strong>
                </span>
              )}
            </div>

            <div
              data-testid="drone-campus-vectors"
              className="p-2 flex flex-col gap-1.5 w-60"
              style={{
                backgroundColor: 'rgba(8, 15, 26, 0.9)',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Campus Recon Vectors
              </div>
              {Object.values(TECH_COMPANIES).map((c) => {
                const scouted = Boolean(economy.recon.scoutedCampuses[c.id]?.scouted);
                const taggedHere = Object.values(economy.recon.spottedGuards).filter(
                  (g) => g.companyId === c.id,
                ).length;
                const dist = Math.round(Math.hypot(c.x - dm.droneX, c.z - dm.droneZ));
                return (
                  <button
                    key={c.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`drone-fly-${c.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onFlyDroneToCampus(c.id);
                    }}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-xs transition-colors bg-slate-900/90 hover:bg-cyan-950/80 border border-white/10 cursor-pointer"
                  >
                    <span className="font-semibold text-white truncate">{c.name}</span>
                    <span className="font-mono-num text-[10px] shrink-0">
                      {scouted ? (
                        <span className="text-emerald-400 font-bold">
                          SCOUTED ({taggedHere})
                        </span>
                      ) : (
                        <span className="text-slate-400">{dist}m</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Live Minimap during Drone Flight (lifted cleanly above Touch elevation buttons) */}
        <div
          className={`fixed right-5 pointer-events-auto ${
            touchUiEnabled ? 'bottom-[244px] hidden sm:block' : 'bottom-24'
          }`}
        >
          <Minimap
            hud={hud}
            ownedPropertyIds={ownedPropertyIds}
            secretsCount={economy.inventory.secrets.length}
            wantedLevel={economy.wantedLevel}
          />
        </div>

        {/* Mode-Adaptive Drone Touch Flight & Elevation Controls */}
        {touchUiEnabled && (
          <TouchControlsOverlay
            economy={economy}
            hud={hud}
            panelBg="rgba(8, 15, 26, 0.88)"
            panelBorder={isThermal ? 'rgba(251, 146, 60, 0.52)' : 'rgba(34, 211, 238, 0.42)'}
            onTouchMove={onTouchMove}
            onTouchAction={onTouchAction}
            onTouchJumpStart={onTouchJumpStart}
            onTouchJumpEnd={onTouchJumpEnd}
            onTouchInteract={onTouchInteract}
            onCycleWeapon={onCycleWeapon}
          />
        )}

        {/* BOTTOM CONTROL DOCK */}
        <div
          data-testid="drone-hud-controls"
          className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 w-[min(95vw,940px)] px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pointer-events-auto"
          style={{
            backgroundColor: isThermal ? 'rgba(6, 12, 26, 0.95)' : 'rgba(8, 15, 26, 0.94)',
            border: isThermal
              ? '1px solid rgba(251, 146, 60, 0.52)'
              : '1px solid rgba(34, 211, 238, 0.42)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.68)',
          }}
        >
          <div className="flex flex-col gap-0.5">
            <span className={`text-xs font-bold uppercase tracking-wider ${isThermal ? 'text-orange-300' : 'text-cyan-300'}`}>
              {dm.nearestCampusName
                ? `Nearest Target: ${dm.nearestCampusName} (${dm.nearestCampusDistance}m)`
                : 'Aerial Recon Active'}
            </span>
            <span className="text-[11px] font-mono-num text-slate-300">
              WASD Fly · E / Space Ascend · Q / Z Descend · Drag Orbit · T Thermal · F Pulse · Esc Recall
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="drone-thermal-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDroneThermal();
              }}
              className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                isThermal
                  ? 'bg-orange-600 hover:bg-orange-500 text-white border border-amber-300/60'
                  : 'bg-slate-800 hover:bg-orange-950/80 text-orange-200 border border-orange-400/35'
              }`}
            >
              {isThermal ? 'Thermal: ON [T]' : 'Thermal Mode [T]'}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="drone-pulse-scan-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onPulseDroneScan();
              }}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wide bg-cyan-600 hover:bg-cyan-500 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Scan Pulse [F]
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="drone-recall-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onRecallDrone();
              }}
              className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              Recall Drone [Esc]
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="game-hud"
      data-weather-theme={hud.weather}
      data-touch-ui={touchUiEnabled ? '1' : '0'}
      className="fixed inset-0 z-10 pointer-events-none select-none"
    >
      {/* Procedural Canvas 2D Weather Effect Layer (falling rain & droplets, drifting coastal fog vignette, clear motes) */}
      <WeatherHudLayer weather={hud.weather} speedBoost={hud.speedLinesIntensity} />

      {/* Radial Speed Lines overlay during high-speed driving, drifting & sprinting */}
      {hud.speedLinesIntensity > 0.02 && (
        <svg
          data-testid="hud-speed-lines"
          className="fixed inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ opacity: Math.min(0.72, hud.speedLinesIntensity * 0.72) }}
        >
          {Array.from({ length: 24 }, (_, idx) => {
            const angle = (idx / 24) * Math.PI * 2;
            const innerR = 370 + (idx % 3) * 28;
            const outerR = 690;
            const x1 = 500 + Math.cos(angle) * innerR;
            const y1 = 500 + Math.sin(angle) * innerR;
            const x2 = 500 + Math.cos(angle) * outerR;
            const y2 = 500 + Math.sin(angle) * outerR;
            return (
              <line
                key={idx}
                x1={x1.toFixed(1)}
                y1={y1.toFixed(1)}
                x2={x2.toFixed(1)}
                y2={y2.toFixed(1)}
                stroke={hud.isDrifting ? '#fcd34d' : '#e2e8f0'}
                strokeWidth={idx % 2 === 0 ? '2.2' : '1.3'}
                strokeOpacity={idx % 2 === 0 ? '0.65' : '0.42'}
              />
            );
          })}
        </svg>
      )}

      {/* World-Projected Floating Damage Numbers */}
      {hud.damageNumbers.length > 0 && (
        <div data-testid="hud-damage-numbers" className="fixed inset-0 pointer-events-none overflow-hidden">
          {hud.damageNumbers.map((d) => {
            const lifeRatio = Math.max(0, Math.min(1, d.life / Math.max(0.05, d.maxLife)));
            const isKill = d.kind === 'kill';
            const isKnock = d.kind === 'knockdown';
            const color = isKill ? '#f87171' : isKnock || d.isCrit ? '#fb923c' : '#ffffff';
            const scale = isKill ? 1.24 : isKnock || d.isCrit ? 1.12 : 0.96;
            return (
              <div
                key={d.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-num font-extrabold hud-stroke leading-none"
                style={{
                  left: `${d.screenX.toFixed(2)}%`,
                  top: `${d.screenY.toFixed(2)}%`,
                  opacity: Math.min(1, lifeRatio * 1.45),
                  color,
                  fontSize: isKill ? '22px' : isKnock ? '19px' : '16px',
                  transform: `translate(-50%, -50%) scale(${scale})`,
                }}
              >
                -{d.amount}
                {isKill ? ' KO' : ''}
              </div>
            );
          })}
        </div>
      )}

      {/* Low-HP critical peripheral red vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}

      {/* Center Reticle when holding ranged weapon on foot */}
      {!hud.inVehicle && equipped.isRanged && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <svg width="26" height="26" viewBox="0 0 26 26">
            <circle cx="13" cy="13" r="2" fill="#ffffff" stroke="#080c14" strokeWidth="1.2" />
            <line x1="13" y1="2" x2="13" y2="7" stroke="#ffffff" strokeWidth="1.6" />
            <line x1="13" y1="19" x2="13" y2="24" stroke="#ffffff" strokeWidth="1.6" />
            <line x1="2" y1="13" x2="7" y2="13" stroke="#ffffff" strokeWidth="1.6" />
            <line x1="19" y1="13" x2="24" y2="13" stroke="#ffffff" strokeWidth="1.6" />
          </svg>
        </div>
      )}

      {/* TOP-LEFT: Quiet District, Clock & Weather Readout + Transient Notifications */}
      <div className="fixed top-3 left-3 sm:top-5 sm:left-5 flex flex-col gap-2 max-w-[168px] sm:max-w-xs">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 hud-text-shadow">
          <span className="font-display text-lg sm:text-2xl font-bold tracking-wide text-white uppercase leading-tight">
            {hud.district}
          </span>
          <span className="font-mono-num text-[11px] sm:text-xs text-slate-200/90">
            {formatClock(economy.gameTimeMinutes)}
          </span>
          <span className="text-slate-300/70 text-xs hidden sm:inline" aria-hidden="true">·</span>
          <span
            data-testid="hud-weather-label"
            className="text-[11px] sm:text-xs font-semibold transition-colors duration-300"
            style={{ color: weatherTheme.weatherLabelColor }}
          >
            {WEATHER_PROFILES[hud.weather].label}
          </span>
        </div>

        {/* Active Outfit Weather Buff / Debuff Readout */}
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-outfit-status"
          data-outfit-id={activeOutfit.id}
          data-outfit-rating={outfitWeatherFx.rating}
          aria-label={`Outfit: ${activeOutfit.name}, ${outfitWeatherFx.statusTitle}. Click to customize`}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenCharacter();
          }}
          className="px-2.5 py-1.5 flex items-center gap-2 text-left text-[11px] font-mono-num pointer-events-auto transition-colors duration-300 hover:brightness-110 cursor-pointer"
          style={{
            backgroundColor: weatherTheme.panelBg,
            border:
              outfitWeatherFx.rating === 'optimal'
                ? '1px solid rgba(52, 211, 153, 0.38)'
                : outfitWeatherFx.rating === 'mismatch'
                  ? '1px solid rgba(248, 113, 113, 0.42)'
                  : `1px solid ${weatherTheme.panelBorder}`,
            boxShadow: weatherTheme.panelShadow,
          }}
        >
          <span
            className="w-2.5 h-2.5 shrink-0"
            style={{
              backgroundColor: activeOutfit.swatchPrimary,
              border: `1px solid ${activeOutfit.swatchAccent}`,
            }}
            aria-hidden="true"
          />
          <span className="text-slate-100 font-semibold truncate">{activeOutfit.shortName}</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span
            className={
              outfitWeatherFx.rating === 'optimal'
                ? 'text-emerald-400 font-bold shrink-0'
                : outfitWeatherFx.rating === 'mismatch'
                  ? 'text-rose-400 font-bold shrink-0'
                  : 'text-amber-300 font-bold shrink-0'
            }
          >
            {outfitWeatherFx.rating === 'optimal'
              ? 'BUFF'
              : outfitWeatherFx.rating === 'mismatch'
                ? 'DEBUFF'
                : 'MIXED'}
          </span>
          {outfitWeatherFx.effects[0] && (
            <>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-slate-300 truncate hidden sm:inline">
                {outfitWeatherFx.effects[0].deltaText}
              </span>
            </>
          )}
        </button>

        {/* Transient event feed (auto-cleans after recent events) */}
        <div className="flex flex-col gap-1.5">
          {economy.notifications.slice(-2).map((n) => (
            <div
              key={n.id}
              className="px-3 py-1.5 text-xs font-medium leading-snug"
              style={{
                backgroundColor:
                  n.tone === 'alert'
                    ? 'rgba(127, 29, 29, 0.92)'
                    : n.tone === 'secret'
                      ? 'rgba(12, 54, 78, 0.92)'
                      : 'rgba(11, 16, 26, 0.88)',
                border: '1px solid rgba(255,255,255,0.14)',
                color: n.tone === 'cash' ? '#4ade80' : '#f1f5f9',
              }}
            >
              {n.text}
            </div>
          ))}
        </div>
      </div>

      {/* TOP-RIGHT: Cash, Wanted Stars, Weapon & Compact Utility Buttons */}
      <div className="fixed top-3 right-3 sm:top-5 sm:right-5 flex flex-col items-end gap-2 sm:gap-2.5">
        {/* Utility Action Strip (wraps cleanly into compact icon grid on mobile) */}
        <div className="flex flex-wrap justify-end items-center gap-1 sm:gap-1.5 max-w-[206px] sm:max-w-none pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Cycle Weather (Current: ${WEATHER_PROFILES[hud.weather].label})`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            className="h-9 min-w-[36px] px-2 sm:px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: weatherTheme.panelBg,
              border: `1px solid ${weatherTheme.weatherButtonBorder}`,
              boxShadow: weatherTheme.panelShadow,
            }}
          >
            {hud.weather === 'clear' && (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2">
                <circle cx="12" cy="12" r="4" />
                <line x1="12" y1="2" x2="12" y2="5" />
                <line x1="12" y1="19" x2="12" y2="22" />
                <line x1="4.22" y1="4.22" x2="6.34" y2="6.34" />
                <line x1="17.66" y1="17.66" x2="19.78" y2="19.78" />
                <line x1="2" y1="12" x2="5" y2="12" />
                <line x1="19" y1="12" x2="22" y2="12" />
              </svg>
            )}
            {hud.weather === 'foggy' && (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2">
                <path d="M5 10h14" />
                <path d="M3 14h16" />
                <path d="M6 18h12" />
              </svg>
            )}
            {hud.weather === 'rainy' && (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2">
                <path d="M18 11a4 4 0 0 0-7.7-1.4A3 3 0 1 0 6 14h12a3 3 0 0 0 0-3z" />
                <line x1="8" y1="17" x2="7" y2="21" />
                <line x1="12" y1="17" x2="11" y2="21" />
                <line x1="16" y1="17" x2="15" y2="21" />
              </svg>
            )}
            <span className="hidden md:inline">{WEATHER_PROFILES[hud.weather].label} [V]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Local NPC AI Chat"
            data-testid="hud-npc-ai-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenNpcChat();
            }}
            className="h-9 min-w-[36px] px-2 sm:px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'rgba(10, 14, 22, 0.9)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span className="hidden md:inline">NPC AI [N]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Inventory"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            className="h-9 min-w-[36px] px-2 sm:px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: weatherTheme.panelBg,
              border: `1px solid ${weatherTheme.panelBorder}`,
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 7h12l1 13H5L6 7z" />
              <path d="M9 7V5a3 3 0 0 1 6 0v2" />
            </svg>
            <span className="hidden md:inline">Bag [I]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Customize Character & Outfit"
            data-testid="hud-outfit-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCharacter();
            }}
            className="h-9 min-w-[36px] px-2 sm:px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: weatherTheme.panelBg,
              border: `1px solid ${weatherTheme.panelBorder}`,
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span className="hidden lg:inline">Outfit [C]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open BayPhone"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPhone();
            }}
            className="h-9 min-w-[36px] px-2.5 sm:px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-white hover:bg-[#eb6942] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: '#e05a33',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="6" y="2" width="12" height="20" rx="2" />
              <line x1="12" y1="18" x2="12.01" y2="18" />
            </svg>
            <span className="hidden sm:inline">BayPhone [Tab]</span>
            {claimableMissions > 0 && (
              <span
                className="w-2 h-2 bg-amber-300 shrink-0"
                aria-label={`${claimableMissions} mission reward ready`}
              />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Photo Mode"
            data-testid="hud-photo-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePhotoMode();
            }}
            className="h-9 min-w-[36px] px-2 sm:px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: weatherTheme.panelBg,
              border: `1px solid ${weatherTheme.panelBorder}`,
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span className="hidden lg:inline">Photo [F8]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-touch-toggle-btn"
            aria-label={touchUiEnabled ? 'Hide Touch Controls' : 'Show Touch Controls'}
            aria-pressed={touchUiEnabled}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleTouchUi();
            }}
            className="h-9 min-w-[36px] px-2 sm:px-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={
              touchUiEnabled
                ? {
                    backgroundColor: 'rgba(224, 90, 51, 0.92)',
                    border: '1px solid rgba(254, 215, 170, 0.65)',
                    color: '#ffffff',
                  }
                : {
                    backgroundColor: weatherTheme.panelBg,
                    border: `1px solid ${weatherTheme.panelBorder}`,
                    color: '#e2e8f0',
                  }
            }
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <line x1="6" y1="12" x2="10" y2="12" />
              <line x1="8" y1="10" x2="8" y2="14" />
              <circle cx="15.5" cy="10.5" r="1" fill="currentColor" />
              <circle cx="18" cy="13" r="1" fill="currentColor" />
            </svg>
            <span className="hidden xl:inline">{touchUiEnabled ? 'Touch ON' : 'Touch'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            style={{
              backgroundColor: weatherTheme.panelBg,
              border: `1px solid ${weatherTheme.panelBorder}`,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              {muted ? (
                <line x1="23" y1="9" x2="17" y2="15" />
              ) : (
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              )}
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-9 h-9 flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            style={{
              backgroundColor: weatherTheme.panelBg,
              border: `1px solid ${weatherTheme.panelBorder}`,
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          </button>
        </div>

        {/* Hero Cash Readout */}
        <div
          data-testid="hud-cash"
          className="font-display text-2xl sm:text-4xl font-extrabold tracking-wide text-[#4ade80] font-mono-num hud-stroke leading-none"
        >
          {formatMoney(economy.cash)}
        </div>

        {/* Wanted Heat Stars (0-5) & Dynamic SFPD Chase Intensity Indicator */}
        <WantedLevelIndicator
          wantedLevel={economy.wantedLevel}
          wantedHeat={economy.wantedHeat}
          activePoliceCount={hud.activePoliceCount}
        />

        {/* Active Weapon & Quick-Switch Bar */}
        <div
          data-testid="hud-weapon-card"
          className="px-2 sm:px-3 py-1.5 sm:py-2 flex flex-col items-end gap-1.5 max-w-[202px] sm:max-w-none pointer-events-auto transition-colors duration-300"
          style={{
            backgroundColor: weatherTheme.panelBg,
            border: `1px solid ${weatherTheme.panelBorder}`,
            boxShadow: weatherTheme.panelShadow,
          }}
        >
          <div className="flex items-baseline gap-2 max-w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-200 truncate max-w-[108px] sm:max-w-none">
              {equipped.name}
            </span>
            <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300 shrink-0">
              {equipped.isRanged ? `${ammoCount} / ${equipped.maxAmmo}` : 'MELEE'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {(['fists', 'taser', 'pistol', 'carbine', 'emp'] as WeaponId[]).map((wId) => {
              const owned = economy.inventory.ownedWeapons.includes(wId);
              const active = economy.inventory.equippedWeapon === wId;
              const def = WEAPONS[wId];
              return (
                <button
                  key={wId}
                  type="button"
                  tabIndex={-1}
                  disabled={!owned}
                  aria-label={`Equip ${def.name}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onEquipWeapon(wId);
                  }}
                  className={`px-2 py-0.5 text-[11px] font-mono-num transition-colors ${
                    active
                      ? 'bg-[#e05a33] text-white font-bold'
                      : owned
                        ? 'bg-slate-800/90 text-slate-200 hover:bg-slate-700 cursor-pointer'
                        : 'bg-slate-900/50 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {def.keyBind}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* BOTTOM-LEFT (Desktop) / TOP-LEFT SUB-DOCK (Mobile Touch): Minimap + Health / Armor / Stamina Bars */}
      <div
        className={`fixed flex gap-2 transition-all duration-200 ${
          touchUiEnabled
            ? 'top-[104px] left-3 w-[148px] flex-col-reverse sm:top-auto sm:bottom-[178px] sm:left-5 sm:w-[238px] sm:flex-col'
            : 'bottom-5 left-5 w-[238px] flex-col'
        }`}
      >
        {touchUiEnabled && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-mobile-map-toggle"
            aria-label={mobileMapOpen ? 'Hide Minimap' : 'Show Minimap'}
            onClick={(e) => {
              e.currentTarget.blur();
              setMobileMapOpen((prev) => !prev);
            }}
            className="sm:hidden self-start px-2.5 py-1 text-[10px] font-mono-num font-bold uppercase tracking-wider text-slate-200 pointer-events-auto cursor-pointer"
            style={{
              backgroundColor: weatherTheme.panelBg,
              border: `1px solid ${weatherTheme.panelBorder}`,
            }}
          >
            {mobileMapOpen ? 'Hide Map' : 'Show Map'}
          </button>
        )}

        <div className={touchUiEnabled && !mobileMapOpen ? 'hidden sm:block' : 'block'}>
          <Minimap
            hud={hud}
            ownedPropertyIds={ownedPropertyIds}
            secretsCount={economy.inventory.secrets.length}
            wantedLevel={economy.wantedLevel}
          />
        </div>

        {/* Vitality Bars with Delayed Ghost Trail */}
        <div
          data-testid="game-hud-vitals"
          className="p-2 flex flex-col gap-1.5 transition-colors duration-300"
          style={{
            backgroundColor: weatherTheme.panelBg,
            border: `1px solid ${weatherTheme.panelBorder}`,
            boxShadow: weatherTheme.panelShadow,
          }}
        >
          {/* Health Bar */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-emerald-400 w-7">HP</span>
            <div className="relative flex-1 h-2.5 bg-slate-800 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-red-400/75 transition-all duration-300"
                style={{ width: `${ghostHpPct}%` }}
              />
              <div
                data-testid="hud-hp-bar"
                className="absolute inset-y-0 left-0 transition-all duration-100"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor: lowHp ? '#ef4444' : '#22c55e',
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-slate-200 w-7 text-right">
              {Math.round(economy.vitals.hp)}
            </span>
          </div>

          {/* Stamina Bar (with regen visual) */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-amber-400 w-7">STM</span>
            <div className="relative flex-1 h-2 bg-slate-800 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-amber-200/50 transition-all duration-300"
                style={{ width: `${ghostStamPct}%` }}
              />
              <div
                data-testid="hud-stamina-bar"
                className="absolute inset-y-0 left-0 bg-amber-400 transition-all duration-75"
                style={{ width: `${stamPct}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-slate-200 w-7 text-right">
              {Math.round(economy.vitals.stamina)}
            </span>
          </div>

          {/* Armor Bar */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-sky-400 w-7">ARM</span>
            <div className="relative flex-1 h-1.5 bg-slate-800 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-sky-400 transition-all duration-150"
                style={{ width: `${armorPct}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-slate-300 w-7 text-right">
              {Math.round(economy.vitals.armor)}
            </span>
          </div>
        </div>
      </div>

      {/* BOTTOM-CENTER: Context-Aware NPC Dialogue Banner */}
      {hud.activeDialogue && (
        <div
          data-testid="hud-npc-dialogue"
          data-dialogue-tone={hud.activeDialogue.tone}
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 w-[min(90vw,540px)] px-4 py-2.5 flex flex-col gap-1 transition-all duration-150 ${
            touchUiEnabled
              ? hud.prompt
                ? 'bottom-[242px] sm:bottom-24'
                : 'bottom-[178px] sm:bottom-8'
              : hud.prompt
                ? 'bottom-24'
                : 'bottom-8'
          }`}
          style={{
            backgroundColor:
              hud.activeDialogue.tone === 'police'
                ? 'rgba(12, 24, 46, 0.94)'
                : hud.activeDialogue.tone === 'wanted'
                  ? 'rgba(46, 16, 16, 0.94)'
                  : weatherTheme.panelBg,
            border:
              hud.activeDialogue.tone === 'police'
                ? '1px solid rgba(96, 165, 250, 0.45)'
                : hud.activeDialogue.tone === 'wanted'
                  ? '1px solid rgba(248, 113, 113, 0.45)'
                  : hud.activeDialogue.tone === 'warning'
                    ? '1px solid rgba(251, 191, 36, 0.4)'
                    : `1px solid ${weatherTheme.panelBorder}`,
            boxShadow: weatherTheme.panelShadow,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-xs font-bold uppercase tracking-wider truncate"
                style={{
                  color:
                    hud.activeDialogue.tone === 'police'
                      ? '#60a5fa'
                      : hud.activeDialogue.tone === 'wanted'
                        ? '#f87171'
                        : hud.activeDialogue.tone === 'warning'
                          ? '#fbbf24'
                          : '#e2e8f0',
                }}
              >
                {hud.activeDialogue.speaker}
              </span>
              <span className="text-slate-500 text-xs" aria-hidden="true">
                ·
              </span>
              <span className="text-[11px] font-medium text-slate-300 truncate">
                {hud.activeDialogue.district}
              </span>
            </div>
            {(hud.activeDialogue.tone === 'police' || hud.activeDialogue.tone === 'wanted') &&
              economy.wantedLevel > 0 && (
                <span className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                  ★{economy.wantedLevel}
                </span>
              )}
          </div>
          <p className="text-sm font-medium text-slate-100 leading-snug">
            &ldquo;{hud.activeDialogue.text}&rdquo;
          </p>
        </div>
      )}

      {/* BOTTOM-CENTER: Contextual Interact Prompt (Tappable on Touchscreens) */}
      {hud.prompt && (
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-interact-prompt"
          aria-label={`${hud.prompt.label}. ${hud.prompt.sublabel}`}
          onClick={(e) => {
            e.currentTarget.blur();
            onTouchInteract();
          }}
          className={`fixed left-1/2 -translate-x-1/2 px-4 sm:px-5 py-2.5 flex items-center gap-3 text-left transition-colors duration-200 pointer-events-auto cursor-pointer active:scale-[0.98] ${
            touchUiEnabled ? 'bottom-[178px] sm:bottom-8 max-w-[92vw]' : 'bottom-8'
          }`}
          style={{
            backgroundColor: weatherTheme.panelBg,
            border: `1px solid ${weatherTheme.panelBorder}`,
            boxShadow: weatherTheme.panelShadow,
          }}
        >
          <span className="w-7 h-7 shrink-0 flex items-center justify-center bg-[#e05a33] text-white font-mono-num text-sm font-bold">
            {hud.prompt.key}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-bold text-white leading-tight truncate">{hud.prompt.label}</span>
            <span className="text-xs text-slate-300 truncate">{hud.prompt.sublabel}</span>
          </div>
        </button>
      )}

      {/* CENTER RETICLE & COMBAT HIT-MARKER INDICATOR */}
      {!hud.inVehicle && (
        <div
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center justify-center"
          aria-hidden="true"
        >
          {/* Subtle center aim pip */}
          <span
            className="block w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.72)',
              boxShadow: '0 0 0 1px rgba(10, 14, 22, 0.85)',
            }}
          />

          {/* Dynamic Hit-Marker Overlay */}
          {hud.hitMarker && (() => {
            const hm = hud.hitMarker;
            const isKill = hm.kind === 'kill';
            const isKnockdown = hm.kind === 'knockdown';
            const strokeColor = isKill
              ? '#ef4444'
              : isKnockdown
                ? '#fb923c'
                : '#ffffff';
            const scale = 0.88 + hm.intensity * (isKill ? 0.42 : isKnockdown ? 0.34 : 0.24);
            const opacity = Math.min(1, Math.max(0.15, hm.intensity * 1.35));

            return (
              <div
                key={hm.id}
                data-testid="hud-hit-marker"
                data-hit-kind={hm.kind}
                className="absolute flex flex-col items-center justify-center"
                style={{ opacity }}
              >
                <svg
                  width="54"
                  height="54"
                  viewBox="0 0 54 54"
                  className="overflow-visible"
                  style={{
                    transform: `scale(${scale.toFixed(3)})`,
                    filter: 'drop-shadow(0 0 3px rgba(0, 0, 0, 0.9))',
                  }}
                >
                  {/* Four crisp diagonal hit-marker ticks */}
                  <g stroke={strokeColor} strokeWidth={isKill ? '3.2' : '2.6'} strokeLinecap="square">
                    <line x1="11" y1="11" x2="21" y2="21" />
                    <line x1="43" y1="11" x2="33" y2="21" />
                    <line x1="11" y1="43" x2="21" y2="33" />
                    <line x1="43" y1="43" x2="33" y2="33" />
                  </g>
                  {/* Secondary outer accent ticks on knockdown or KO */}
                  {(isKill || isKnockdown) && (
                    <g stroke={strokeColor} strokeWidth="1.8" strokeLinecap="square" opacity="0.85">
                      <line x1="5" y1="5" x2="9" y2="9" />
                      <line x1="49" y1="5" x2="45" y2="9" />
                      <line x1="5" y1="49" x2="9" y2="45" />
                      <line x1="49" y1="49" x2="45" y2="45" />
                    </g>
                  )}
                </svg>

                {(isKill || isKnockdown) && (
                  <span
                    className="mt-1 px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-widest leading-none"
                    style={{
                      backgroundColor: 'rgba(10, 14, 22, 0.88)',
                      border: `1px solid ${strokeColor}`,
                      color: strokeColor,
                    }}
                  >
                    {isKill ? 'KO' : 'KNOCKDOWN'}
                  </span>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* BOTTOM-RIGHT: Vehicle Speedometer when driving (lifts cleanly above Touch pedals) */}
      {hud.inVehicle && (
        <div
          className={`fixed px-3.5 sm:px-4 py-2.5 sm:py-3 flex items-baseline gap-3 transition-all duration-200 ${
            touchUiEnabled ? 'bottom-[168px] right-3 sm:bottom-[178px] sm:right-6' : 'bottom-5 right-5'
          }`}
          style={{
            backgroundColor: weatherTheme.panelBg,
            border: hud.isDrifting
              ? '1px solid rgba(251, 191, 36, 0.55)'
              : `1px solid ${weatherTheme.panelBorder}`,
            boxShadow: weatherTheme.panelShadow,
          }}
        >
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-2">
              {hud.isDrifting && (
                <span
                  data-testid="hud-drift-indicator"
                  className="text-[10px] font-mono-num font-bold uppercase tracking-widest text-amber-400"
                >
                  DRIFT
                </span>
              )}
              <span className="text-xs text-slate-300">{hud.vehicleName}</span>
            </div>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              {touchUiEnabled ? 'Drag screen to look · Tap EXIT to leave' : 'Press F to Exit · Space Drift/Brake'}
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-white font-mono-num leading-none">
              {hud.speedMph}
            </span>
            <span className="text-xs font-semibold text-amber-400">MPH</span>
          </div>
        </div>
      )}

      {/* Mode-Adaptive Touch Controls Overlay (On-Foot & Driving) */}
      {touchUiEnabled && (
        <TouchControlsOverlay
          economy={economy}
          hud={hud}
          panelBg={weatherTheme.panelBg}
          panelBorder={weatherTheme.panelBorder}
          onTouchMove={onTouchMove}
          onTouchAction={onTouchAction}
          onTouchJumpStart={onTouchJumpStart}
          onTouchJumpEnd={onTouchJumpEnd}
          onTouchInteract={onTouchInteract}
          onCycleWeapon={onCycleWeapon}
        />
      )}
    </div>
  );
};
