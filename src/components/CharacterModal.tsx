import React, { useEffect, useMemo, useState } from 'react';
import { formatMoney, getCityNewsImpact } from '../game/economy';
import { getAdjustedStorePrice } from '../game/news';
import {
  EconomyState,
  HairColorId,
  HeadgearId,
  OutfitId,
  OutfitWeatherRating,
  SkinToneId,
  WeatherState,
} from '../game/types';
import {
  computeOutfitWeatherEffects,
  evaluateOutfitUnlockProgress,
  HAIR_COLORS,
  HEADGEAR_STYLES,
  OUTFIT_ORDER,
  OUTFITS,
  SKIN_TONES,
} from '../game/wardrobe';
import { WEATHER_PROFILES } from '../game/weather';

interface CharacterModalProps {
  economy: EconomyState;
  weather: WeatherState;
  onSelectSkinTone: (id: SkinToneId) => void;
  onSelectHairColor: (id: HairColorId) => void;
  onSelectHeadgear: (id: HeadgearId) => void;
  onSelectOrBuyOutfit: (id: OutfitId) => void;
  onClose: () => void;
}

function ratingMeta(rating: OutfitWeatherRating): {
  label: string;
  textColor: string;
  surfaceBg: string;
  borderColor: string;
} {
  switch (rating) {
    case 'optimal':
      return {
        label: 'OPTIMAL BUFF',
        textColor: '#4ade80',
        surfaceBg: 'rgba(16, 185, 129, 0.10)',
        borderColor: 'rgba(52, 211, 153, 0.36)',
      };
    case 'mismatch':
      return {
        label: 'WEATHER DEBUFF',
        textColor: '#f87171',
        surfaceBg: 'rgba(225, 29, 72, 0.11)',
        borderColor: 'rgba(248, 113, 113, 0.38)',
      };
    default:
      return {
        label: 'MIXED FIT',
        textColor: '#fbbf24',
        surfaceBg: 'rgba(245, 158, 11, 0.10)',
        borderColor: 'rgba(251, 191, 36, 0.34)',
      };
  }
}

export const CharacterModal: React.FC<CharacterModalProps> = ({
  economy,
  weather,
  onSelectSkinTone,
  onSelectHairColor,
  onSelectHeadgear,
  onSelectOrBuyOutfit,
  onClose,
}) => {
  const [outfitFilter, setOutfitFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const { appearance, cash } = economy;
  const unlockMap = useMemo(() => evaluateOutfitUnlockProgress(economy), [economy]);
  const unlockedCount = useMemo(
    () => OUTFIT_ORDER.filter((id) => unlockMap[id]?.owned).length,
    [unlockMap],
  );
  const lockedCount = OUTFIT_ORDER.length - unlockedCount;
  const visibleOutfits = useMemo(
    () =>
      OUTFIT_ORDER.filter((id) => {
        const owned = unlockMap[id]?.owned ?? false;
        if (outfitFilter === 'unlocked') return owned;
        if (outfitFilter === 'locked') return !owned;
        return true;
      }),
    [outfitFilter, unlockMap],
  );

  const equippedOutfit = OUTFITS[appearance.outfitId];
  const equippedSkin = SKIN_TONES[appearance.skinToneId];
  const equippedHair = HAIR_COLORS[appearance.hairColorId];
  const activeFx = computeOutfitWeatherEffects(appearance.outfitId, weather);
  const activeMeta = ratingMeta(activeFx.rating);
  const priceMult = getCityNewsImpact(economy).storePriceMultiplier;
  const weatherProfile = WEATHER_PROFILES[weather];

  const backdropGradient =
    weather === 'foggy'
      ? 'linear-gradient(180deg, #3b4b5c 0%, #64748b 65%, #1e293b 100%)'
      : weather === 'rainy'
        ? 'linear-gradient(180deg, #0f1b2e 0%, #1e334e 65%, #0b1320 100%)'
        : 'linear-gradient(180deg, #214369 0%, #c08558 72%, #1e2430 100%)';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Character & Wardrobe Customization"
      data-testid="character-modal"
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
        style={{
          backgroundColor: '#0e141f',
          border: '1px solid rgba(255,255,255,0.16)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.78)',
        }}
      >
        {/* Header */}
        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
          <div className="flex flex-wrap items-baseline gap-4">
            <h2 className="font-display text-3xl font-bold tracking-wide text-white uppercase">
              Character &amp; Wardrobe
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono-num text-slate-300">
              <span className="whitespace-nowrap">City Weather: <strong className="text-white">{weatherProfile.label}</strong></span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Outfits: <strong className="text-amber-300" data-testid="wardrobe-unlock-count">{unlockedCount}/{OUTFIT_ORDER.length}</strong></span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Cash: <strong className="text-emerald-400">{formatMoney(cash)}</strong></span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Close [Esc]
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Live Character Preview & Active Weather Performance */}
          <aside className="lg:col-span-5 flex flex-col gap-4">
            {/* Character Portrait Preview Card */}
            <div
              className="p-4 flex flex-col gap-3"
              style={{
                backgroundColor: '#141c2b',
                border: '1px solid rgba(255,255,255,0.10)',
              }}
            >
              <div
                className="relative w-full h-56 flex items-center justify-center overflow-hidden"
                style={{
                  background: backdropGradient,
                  border: '1px solid rgba(255,255,255,0.12)',
                }}
              >
                {/* Live SVG Character Silhouette matching 3D Rig */}
                <svg
                  viewBox="0 0 180 210"
                  className="h-52 w-auto"
                  role="img"
                  aria-label={`Preview of ${equippedOutfit.name}`}
                >
                  {/* Contact Shadow */}
                  <ellipse cx="90" cy="196" rx="44" ry="8" fill="rgba(0,0,0,0.42)" />

                  {/* Rain streaks inside preview when rainy */}
                  {weather === 'rainy' && (
                    <g stroke="rgba(186,230,253,0.42)" strokeWidth="1.5" strokeLinecap="round">
                      <line x1="25" y1="18" x2="18" y2="42" />
                      <line x1="145" y1="26" x2="138" y2="52" />
                      <line x1="42" y1="88" x2="36" y2="112" />
                      <line x1="156" y1="95" x2="149" y2="119" />
                    </g>
                  )}

                  {/* Fog veil inside preview when foggy */}
                  {weather === 'foggy' && (
                    <rect x="0" y="135" width="180" height="75" fill="rgba(203,213,225,0.22)" />
                  )}

                  {/* Legs */}
                  <rect x="65" y="128" width="21" height="54" fill={equippedOutfit.swatchSecondary} />
                  <rect x="94" y="128" width="21" height="54" fill={equippedOutfit.swatchSecondary} />
                  {/* Shoes */}
                  <rect x="63" y="180" width="24" height="12" fill="#18181b" />
                  <rect x="93" y="180" width="24" height="12" fill="#18181b" />

                  {/* Long Coat Hem if applicable */}
                  {equippedOutfit.hasCoatHem && (
                    <rect x="57" y="114" width="66" height="32" fill={equippedOutfit.swatchPrimary} opacity="0.96" />
                  )}

                  {/* Arms */}
                  <rect x="43" y="68" width="15" height="52" fill={equippedOutfit.swatchPrimary} />
                  <rect x="122" y="68" width="15" height="52" fill={equippedOutfit.swatchPrimary} />
                  {/* Hands */}
                  <rect x="44" y="118" width="13" height="11" fill={equippedSkin.cssColor} />
                  <rect x="123" y="118" width="13" height="11" fill={equippedSkin.cssColor} />

                  {/* Torso Jacket */}
                  <rect x="59" y="66" width="62" height="64" fill={equippedOutfit.swatchPrimary} />
                  {/* Collar & Accent Trim */}
                  <rect x="66" y="64" width="48" height="11" fill={equippedOutfit.swatchAccent} />
                  <rect x="87" y="75" width="6" height="46" fill={equippedOutfit.swatchAccent} opacity="0.72" />

                  {/* Head */}
                  <rect x="70" y="27" width="40" height="38" fill={equippedSkin.cssColor} />
                  {/* Hair */}
                  <rect x="68" y="21" width="44" height="15" fill={equippedHair.cssColor} />

                  {/* Headgear */}
                  {appearance.headgearId === 'shades' && (
                    <rect x="72" y="38" width="36" height="8" fill="#0f172a" />
                  )}
                  {appearance.headgearId === 'beanie' && (
                    <g>
                      <rect x="67" y="15" width="46" height="18" fill={equippedOutfit.swatchAccent} />
                      <rect x="66" y="27" width="48" height="7" fill={equippedOutfit.swatchPrimary} />
                    </g>
                  )}
                  {appearance.headgearId === 'cap' && (
                    <g>
                      <rect x="67" y="18" width="46" height="13" fill={equippedOutfit.swatchAccent} />
                      <rect x="72" y="28" width="44" height="5" fill={equippedOutfit.swatchPrimary} />
                    </g>
                  )}
                  {appearance.headgearId === 'visor' && (
                    <g>
                      <rect x="69" y="35" width="42" height="5" fill={equippedOutfit.swatchPrimary} />
                      <rect x="71" y="37" width="38" height="9" fill="#38bdf8" />
                    </g>
                  )}
                </svg>

                <div className="absolute bottom-2.5 left-3 right-3 flex items-baseline justify-between gap-2 text-[11px] font-mono-num text-slate-100 hud-text-shadow">
                  <span className="font-bold uppercase tracking-wide truncate">{equippedOutfit.name}</span>
                  <span className="text-slate-200 whitespace-nowrap shrink-0">{HEADGEAR_STYLES[appearance.headgearId].label}</span>
                </div>
              </div>

              {/* Active Weather Outfit Status Readout */}
              <div
                className="p-3.5 flex flex-col gap-2"
                data-testid="character-active-weather-status"
                style={{
                  backgroundColor: activeMeta.surfaceBg,
                  border: `1px solid ${activeMeta.borderColor}`,
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-white">{activeFx.statusTitle}</span>
                  <span
                    className="font-mono-num text-[11px] font-bold tracking-wider uppercase"
                    style={{ color: activeMeta.textColor }}
                  >
                    {activeMeta.label}
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{activeFx.summary}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs font-mono-num">
                  {activeFx.effects.map((eff) => (
                    <span
                      key={eff.label}
                      className={eff.kind === 'buff' ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}
                    >
                      {eff.kind === 'buff' ? 'BUFF' : 'DEBUFF'}: {eff.deltaText}
                    </span>
                  ))}
                </div>
              </div>

              {/* 3-Weather Outlook Matrix for Equipped Outfit */}
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Forecast Match for {equippedOutfit.shortName}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['clear', 'foggy', 'rainy'] as WeatherState[]).map((w) => {
                    const wFx = computeOutfitWeatherEffects(appearance.outfitId, w);
                    const meta = ratingMeta(wFx.rating);
                    const isNow = w === weather;
                    return (
                      <div
                        key={w}
                        className="p-2 flex flex-col gap-0.5"
                        style={{
                          backgroundColor: '#0e141f',
                          border: isNow
                            ? `1px solid ${meta.borderColor}`
                            : '1px solid rgba(255,255,255,0.07)',
                        }}
                      >
                        <div className="text-[11px] font-semibold text-slate-300">
                          {WEATHER_PROFILES[w].label}{isNow ? ' · Now' : ''}
                        </div>
                        <div
                          className="font-mono-num text-[11px] font-bold"
                          style={{ color: meta.textColor }}
                        >
                          {wFx.rating === 'optimal' ? 'Buffed' : wFx.rating === 'mismatch' ? 'Debuffed' : 'Mixed'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>

          {/* Right Column: Appearance Selectors & Weather Clothing Options */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Personal Appearance Controls */}
            <section className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-bold text-slate-100">Identity &amp; Headgear</h3>
                <span className="text-xs text-slate-400">Updates 3D character immediately</span>
              </div>

              <div
                className="p-3 flex flex-col gap-2.5"
                style={{
                  backgroundColor: '#141c2b',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                {/* Skin Tone */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">Skin Tone</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {(Object.keys(SKIN_TONES) as SkinToneId[]).map((id) => {
                      const opt = SKIN_TONES[id];
                      const active = appearance.skinToneId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectSkinTone(id)}
                          aria-pressed={active}
                          className={`px-2.5 py-1.5 flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-slate-700 text-white'
                              : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                          }`}
                          style={{
                            border: active
                              ? '1px solid rgba(255,255,255,0.55)'
                              : '1px solid rgba(255,255,255,0.1)',
                          }}
                        >
                          <span
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ backgroundColor: opt.cssColor, border: '1px solid rgba(0,0,0,0.4)' }}
                          />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hair Color */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">Hair Color</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {(Object.keys(HAIR_COLORS) as HairColorId[]).map((id) => {
                      const opt = HAIR_COLORS[id];
                      const active = appearance.hairColorId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectHairColor(id)}
                          aria-pressed={active}
                          className={`px-2.5 py-1.5 flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-slate-700 text-white'
                              : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                          }`}
                          style={{
                            border: active
                              ? '1px solid rgba(255,255,255,0.55)'
                              : '1px solid rgba(255,255,255,0.1)',
                          }}
                        >
                          <span
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ backgroundColor: opt.cssColor, border: '1px solid rgba(255,255,255,0.2)' }}
                          />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Headgear */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">Headgear</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(Object.keys(HEADGEAR_STYLES) as HeadgearId[]).map((id) => {
                      const def = HEADGEAR_STYLES[id];
                      const active = appearance.headgearId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectHeadgear(id)}
                          aria-pressed={active}
                          className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#e05a33] text-white'
                              : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                          }`}
                          style={{
                            border: active
                              ? '1px solid rgba(255,255,255,0.35)'
                              : '1px solid rgba(255,255,255,0.1)',
                          }}
                        >
                          {def.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Weather-Dependent & Unlockable Outfits */}
            <section className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Wardrobe &amp; Unlockable Outfits
                  </h3>
                  <span className="text-xs text-slate-400">
                    {unlockedCount} of {OUTFIT_ORDER.length} unlocked · Modifiers active for <strong className="text-slate-200">{weatherProfile.label}</strong>
                  </span>
                </div>

                <div
                  className="flex items-center gap-1 p-1 bg-slate-900/90 border border-white/10"
                  role="tablist"
                  aria-label="Filter outfits"
                >
                  {(
                    [
                      { id: 'all', label: `All (${OUTFIT_ORDER.length})` },
                      { id: 'unlocked', label: `Unlocked (${unlockedCount})` },
                      { id: 'locked', label: `Locked (${lockedCount})` },
                    ] as const
                  ).map((tab) => {
                    const active = outfitFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`outfit-filter-${tab.id}`}
                        onClick={() => setOutfitFilter(tab.id)}
                        className={`px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#e05a33] text-white'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {visibleOutfits.length === 0 ? (
                  <div
                    className="p-4 text-xs text-slate-400"
                    style={{
                      backgroundColor: '#141c2b',
                      border: '1px solid rgba(255,255,255,0.09)',
                    }}
                  >
                    Every outfit in San Francisco has been unlocked!
                  </div>
                ) : (
                  visibleOutfits.map((id) => {
                    const def = OUTFITS[id];
                    const prog = unlockMap[id];
                    const owned = prog?.owned ?? false;
                    const equipped = appearance.outfitId === id;
                    const fx = computeOutfitWeatherEffects(id, weather);
                    const meta = ratingMeta(fx.rating);
                    const adjustedPrice = getAdjustedStorePrice(def.price, priceMult);
                    const canAfford = cash >= adjustedPrice;
                    const isMilestoneLocked = !owned && def.unlockMode === 'milestone';

                    return (
                      <div
                        key={id}
                        data-testid={`outfit-card-${id}`}
                        data-owned={owned ? '1' : '0'}
                        data-unlock-mode={def.unlockMode}
                        className="p-3 flex flex-col gap-2"
                        style={{
                          backgroundColor: equipped
                            ? 'rgba(224, 90, 51, 0.12)'
                            : !owned
                              ? '#101723'
                              : '#141c2b',
                          border: equipped
                            ? '1px solid rgba(224, 90, 51, 0.65)'
                            : !owned
                              ? '1px solid rgba(148, 163, 184, 0.14)'
                              : '1px solid rgba(255,255,255,0.09)',
                        }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            {/* Color Swatch Block */}
                            <div
                              className={`w-9 h-9 shrink-0 flex flex-col overflow-hidden mt-0.5 ${
                                !owned ? 'opacity-70' : ''
                              }`}
                              style={{ border: '1px solid rgba(255,255,255,0.18)' }}
                              aria-hidden="true"
                            >
                              <div className="flex-1" style={{ backgroundColor: def.swatchPrimary }} />
                              <div className="h-2.5" style={{ backgroundColor: def.swatchAccent }} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span className="text-sm font-bold text-white">{def.name}</span>
                                <span className="text-xs text-slate-400">{def.idealLabel}</span>
                                <span className="text-slate-600 text-xs" aria-hidden="true">·</span>
                                <span
                                  className="font-mono-num text-[11px] font-bold uppercase"
                                  style={{ color: meta.textColor }}
                                >
                                  {meta.label}
                                </span>
                                {def.unlockMode !== 'starter' && (
                                  <>
                                    <span className="text-slate-600 text-xs" aria-hidden="true">·</span>
                                    <span
                                      className={`font-mono-num text-[11px] font-semibold ${
                                        owned ? 'text-sky-300' : 'text-amber-300'
                                      }`}
                                    >
                                      {owned ? `Unlocked (${def.unlockTitle})` : `Locked · ${def.unlockTitle}`}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                                {def.description}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={equipped || isMilestoneLocked || (!owned && !canAfford)}
                            onClick={() => onSelectOrBuyOutfit(id)}
                            data-testid={`outfit-action-${id}`}
                            className={`px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              equipped
                                ? 'bg-[#e05a33] text-white cursor-default'
                                : owned
                                  ? 'bg-slate-800 hover:bg-slate-700 text-white cursor-pointer'
                                  : isMilestoneLocked
                                    ? 'bg-slate-800/70 text-slate-400 cursor-not-allowed'
                                    : canAfford
                                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                                      : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {equipped
                              ? 'Equipped'
                              : owned
                                ? 'Equip'
                                : isMilestoneLocked
                                  ? `Locked (${prog.progress}/${prog.goal})`
                                  : `Buy & Equip (${formatMoney(adjustedPrice)})`}
                          </button>
                        </div>

                        {/* Milestone Unlock Requirement & Progress Bar */}
                        {isMilestoneLocked && (
                          <div
                            data-testid={`outfit-unlock-progress-${id}`}
                            className="flex flex-col gap-1 pt-1 border-t border-white/8"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                              <span className="text-amber-200">{def.unlockHint}</span>
                              <span className="text-slate-300 shrink-0 tabular-nums">
                                {prog.progress}/{prog.goal} {prog.unitLabel} ({prog.pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-900 border border-white/10 overflow-hidden">
                              <div
                                className="h-full transition-all duration-200"
                                style={{
                                  width: `${prog.pct}%`,
                                  backgroundColor: '#f59e0b',
                                }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Explicit Buff / Debuff Modifiers for Current Weather */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-num pt-1 border-t border-white/8">
                          <span className="text-slate-400">{fx.statusTitle}:</span>
                          {fx.effects.map((eff) => (
                            <span
                              key={eff.label}
                              className={
                                eff.kind === 'buff'
                                  ? 'text-emerald-300 font-semibold'
                                  : 'text-rose-300 font-semibold'
                              }
                            >
                              {eff.deltaText}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
