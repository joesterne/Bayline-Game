import React, { useEffect, useMemo, useState } from 'react';
import { formatMoney, WEAPONS } from '../game/economy';
import { EconomyState, HudSnapshot, WeaponId } from '../game/types';
import { WEATHER_PROFILES } from '../game/weather';
import { Minimap } from './Minimap';
import { WantedLevelIndicator } from './WantedLevelIndicator';

interface GameHudProps {
  economy: EconomyState;
  hud: HudSnapshot;
  muted: boolean;
  onEquipWeapon: (w: WeaponId) => void;
  onOpenInventory: () => void;
  onOpenPhone: () => void;
  onCycleWeather: () => void;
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
  onEquipWeapon,
  onOpenInventory,
  onOpenPhone,
  onCycleWeather,
  onToggleMute,
  onPause,
}) => {
  const [ghostHp, setGhostHp] = useState(economy.vitals.hp);
  const [ghostStamina, setGhostStamina] = useState(economy.vitals.stamina);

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

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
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
      <div className="fixed top-5 left-5 flex flex-col gap-2.5 max-w-xs">
        <div className="flex items-baseline gap-2.5 hud-text-shadow">
          <span className="font-display text-2xl font-bold tracking-wide text-white uppercase">
            {hud.district}
          </span>
          <span className="font-mono-num text-xs text-slate-200/90">
            {formatClock(economy.gameTimeMinutes)}
          </span>
          <span className="text-slate-300/70 text-xs" aria-hidden="true">·</span>
          <span data-testid="hud-weather-label" className="text-xs font-semibold text-amber-200">
            {WEATHER_PROFILES[hud.weather].label}
          </span>
        </div>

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
      <div className="fixed top-5 right-5 flex flex-col items-end gap-2.5">
        {/* Utility Action Strip */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Cycle Weather (Current: ${WEATHER_PROFILES[hud.weather].label})`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            className="h-9 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'rgba(10, 14, 22, 0.9)',
              border: '1px solid rgba(255,255,255,0.15)',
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
            <span>{WEATHER_PROFILES[hud.weather].label} [V]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Inventory"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            className="h-9 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'rgba(10, 14, 22, 0.9)',
              border: '1px solid rgba(255,255,255,0.15)',
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 7h12l1 13H5L6 7z" />
              <path d="M9 7V5a3 3 0 0 1 6 0v2" />
            </svg>
            <span>Bag [I]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open BayPhone"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPhone();
            }}
            className="h-9 px-3 flex items-center gap-1.5 text-xs font-semibold text-white hover:bg-[#eb6942] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: '#e05a33',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="6" y="2" width="12" height="20" rx="2" />
              <line x1="12" y1="18" x2="12.01" y2="18" />
            </svg>
            <span>BayPhone [Tab]</span>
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
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            style={{
              backgroundColor: 'rgba(10, 14, 22, 0.9)',
              border: '1px solid rgba(255,255,255,0.15)',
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
            className="w-9 h-9 flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            style={{
              backgroundColor: 'rgba(10, 14, 22, 0.9)',
              border: '1px solid rgba(255,255,255,0.15)',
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
          className="font-display text-4xl font-extrabold tracking-wide text-[#4ade80] font-mono-num hud-stroke leading-none"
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
          className="px-3 py-2 flex flex-col items-end gap-1.5 pointer-events-auto"
          style={{
            backgroundColor: 'rgba(10, 14, 22, 0.88)',
            border: '1px solid rgba(255,255,255,0.13)',
          }}
        >
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs font-semibold text-slate-200">{equipped.name}</span>
            <span className="font-mono-num text-sm font-bold text-amber-300">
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

      {/* BOTTOM-LEFT: Bird's-Eye District Minimap + Health / Armor / Stamina Bars */}
      <div className="fixed bottom-5 left-5 flex flex-col gap-2 w-[238px]">
        <Minimap
          hud={hud}
          ownedPropertyIds={ownedPropertyIds}
          secretsCount={economy.inventory.secrets.length}
          wantedLevel={economy.wantedLevel}
        />

        {/* Vitality Bars with Delayed Ghost Trail */}
        <div
          className="p-2 flex flex-col gap-1.5"
          style={{
            backgroundColor: 'rgba(10, 14, 22, 0.9)',
            border: '1px solid rgba(255,255,255,0.14)',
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
            hud.prompt ? 'bottom-24' : 'bottom-8'
          }`}
          style={{
            backgroundColor:
              hud.activeDialogue.tone === 'police'
                ? 'rgba(12, 24, 46, 0.94)'
                : hud.activeDialogue.tone === 'wanted'
                  ? 'rgba(46, 16, 16, 0.94)'
                  : 'rgba(10, 14, 22, 0.92)',
            border:
              hud.activeDialogue.tone === 'police'
                ? '1px solid rgba(96, 165, 250, 0.45)'
                : hud.activeDialogue.tone === 'wanted'
                  ? '1px solid rgba(248, 113, 113, 0.45)'
                  : hud.activeDialogue.tone === 'warning'
                    ? '1px solid rgba(251, 191, 36, 0.4)'
                    : '1px solid rgba(255, 255, 255, 0.18)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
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

      {/* BOTTOM-CENTER: Contextual Interact Prompt */}
      {hud.prompt && (
        <div
          className="fixed bottom-8 left-1/2 -translate-x-1/2 px-5 py-2.5 flex items-center gap-3.5"
          style={{
            backgroundColor: 'rgba(10, 14, 22, 0.92)',
            border: '1px solid rgba(255,255,255,0.2)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
          }}
        >
          <span className="w-7 h-7 flex items-center justify-center bg-[#e05a33] text-white font-mono-num text-sm font-bold">
            {hud.prompt.key}
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-bold text-white leading-tight">{hud.prompt.label}</span>
            <span className="text-xs text-slate-300">{hud.prompt.sublabel}</span>
          </div>
        </div>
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

      {/* BOTTOM-RIGHT: Vehicle Speedometer when driving */}
      {hud.inVehicle && (
        <div
          className="fixed bottom-5 right-5 px-4 py-3 flex items-baseline gap-3"
          style={{
            backgroundColor: 'rgba(10, 14, 22, 0.9)',
            border: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          <div className="flex flex-col items-end">
            <span className="text-xs text-slate-300">{hud.vehicleName}</span>
            <span className="text-[11px] text-slate-400">Press F to Exit · Space Brake</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="font-display text-4xl font-extrabold text-white font-mono-num leading-none">
              {hud.speedMph}
            </span>
            <span className="text-xs font-semibold text-amber-400">MPH</span>
          </div>
        </div>
      )}
    </div>
  );
};
