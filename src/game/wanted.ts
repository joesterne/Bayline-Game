export type CrimeEvent =
  | 'steal_secret'
  | 'neutralize_guard'
  | 'neutralize_police'
  | 'assault_officer'
  | 'assault_civilian';

export interface WantedTierConfig {
  level: number;
  label: string;
  targetOfficers: number;
  targetCruisers: number;
  chaseSpeedMult: number;
  detectionRange: number;
  heatDecayPerSec: number;
  attackDamage: number;
  heavyWeapon: boolean;
}

export const WANTED_TIERS: readonly WantedTierConfig[] = [
  {
    level: 0,
    label: 'Clear',
    targetOfficers: 0,
    targetCruisers: 0,
    chaseSpeedMult: 1.0,
    detectionRange: 0,
    heatDecayPerSec: 0,
    attackDamage: 0,
    heavyWeapon: false,
  },
  {
    level: 1,
    label: 'SFPD Advisory',
    targetOfficers: 2,
    targetCruisers: 1,
    chaseSpeedMult: 1.0,
    detectionRange: 46,
    heatDecayPerSec: 4.0,
    attackDamage: 11,
    heavyWeapon: false,
  },
  {
    level: 2,
    label: 'Active Pursuit',
    targetOfficers: 3,
    targetCruisers: 1,
    chaseSpeedMult: 1.08,
    detectionRange: 60,
    heatDecayPerSec: 3.1,
    attackDamage: 14,
    heavyWeapon: false,
  },
  {
    level: 3,
    label: 'Tactical Response',
    targetOfficers: 4,
    targetCruisers: 2,
    chaseSpeedMult: 1.16,
    detectionRange: 74,
    heatDecayPerSec: 2.4,
    attackDamage: 17,
    heavyWeapon: true,
  },
  {
    level: 4,
    label: 'Citywide APB',
    targetOfficers: 5,
    targetCruisers: 2,
    chaseSpeedMult: 1.24,
    detectionRange: 90,
    heatDecayPerSec: 1.8,
    attackDamage: 20,
    heavyWeapon: true,
  },
  {
    level: 5,
    label: 'SFPD Lockdown',
    targetOfficers: 6,
    targetCruisers: 2,
    chaseSpeedMult: 1.32,
    detectionRange: 108,
    heatDecayPerSec: 1.3,
    attackDamage: 24,
    heavyWeapon: true,
  },
] as const;

export function getWantedTier(level: number): WantedTierConfig {
  const clamped = Math.max(0, Math.min(5, Math.floor(level)));
  return WANTED_TIERS[clamped];
}

export function heatToWantedLevel(heat: number): number {
  const clamped = Math.max(0, Math.min(100, heat));
  if (clamped <= 0) return 0;
  return Math.min(5, Math.ceil(clamped / 20));
}

export function applyWantedCrime(
  currentHeat: number,
  currentLevel: number,
  crime: CrimeEvent,
  securityLevel = 1,
): {
  wantedHeat: number;
  wantedLevel: number;
  escalated: boolean;
  tier: WantedTierConfig;
} {
  let addedHeat = 0;
  if (crime === 'steal_secret') {
    addedHeat = 24 + Math.max(1, securityLevel) * 10;
  } else if (crime === 'neutralize_guard') {
    addedHeat = 22;
  } else if (crime === 'neutralize_police') {
    addedHeat = 26;
  } else if (crime === 'assault_officer') {
    addedHeat = 12;
  } else if (crime === 'assault_civilian') {
    addedHeat = 14;
  }

  const wantedHeat = Math.min(100, Math.max(0, currentHeat) + addedHeat);
  const wantedLevel = Math.min(5, Math.max(currentLevel, heatToWantedLevel(wantedHeat)));
  const escalated = wantedLevel > currentLevel;

  return {
    wantedHeat,
    wantedLevel,
    escalated,
    tier: getWantedTier(wantedLevel),
  };
}

export function tickWantedDecay(
  currentHeat: number,
  currentLevel: number,
  dt: number,
  isPursuedClose: boolean,
): {
  wantedHeat: number;
  wantedLevel: number;
  cleared: boolean;
} {
  if (currentHeat <= 0) {
    return { wantedHeat: 0, wantedLevel: 0, cleared: false };
  }
  if (isPursuedClose) {
    return {
      wantedHeat: currentHeat,
      wantedLevel: Math.max(1, currentLevel),
      cleared: false,
    };
  }
  const tier = getWantedTier(Math.max(currentLevel, heatToWantedLevel(currentHeat)));
  const nextHeat = Math.max(0, currentHeat - tier.heatDecayPerSec * dt);
  const nextLevel = heatToWantedLevel(nextHeat);
  const cleared = currentLevel > 0 && nextLevel === 0;
  return {
    wantedHeat: nextHeat,
    wantedLevel: nextLevel,
    cleared,
  };
}

export type WantedIntensity = 'clear' | 'advisory' | 'pursuit' | 'tactical' | 'lockdown';

export interface WantedVisualState {
  level: number;
  maxLevel: number;
  intensity: WantedIntensity;
  tierLabel: string;
  starFill: string;
  starStroke: string;
  flashIntervalMs: number;
  heatPercent: number;
  nextStarProgress: number;
  isChased: boolean;
}

const FLASH_INTERVALS_MS = [0, 620, 480, 360, 270, 190] as const;

export function getWantedVisualState(
  wantedLevel: number,
  wantedHeat: number,
  activePoliceCount: number,
): WantedVisualState {
  const level = Math.max(0, Math.min(5, Math.floor(wantedLevel)));
  const heatPercent = Math.max(0, Math.min(100, Math.round(wantedHeat)));
  const tier = getWantedTier(level);

  let intensity: WantedIntensity = 'clear';
  let starFill = '#fbbf24';
  let starStroke = '#fef08a';

  if (level === 1) {
    intensity = 'advisory';
  } else if (level === 2) {
    intensity = 'pursuit';
  } else if (level === 3 || level === 4) {
    intensity = 'tactical';
    starFill = '#fb923c';
    starStroke = '#fed7aa';
  } else if (level >= 5) {
    intensity = 'lockdown';
    starFill = '#ef4444';
    starStroke = '#fecaca';
  }

  const bracketFloor = Math.max(0, (level - 1) * 20);
  const nextStarProgress =
    level <= 0
      ? 0
      : level >= 5
        ? 100
        : Math.max(0, Math.min(100, Math.round(((wantedHeat - bracketFloor) / 20) * 100)));

  return {
    level,
    maxLevel: 5,
    intensity,
    tierLabel: tier.label,
    starFill,
    starStroke,
    flashIntervalMs: FLASH_INTERVALS_MS[level],
    heatPercent,
    nextStarProgress,
    isChased: level > 0 && activePoliceCount > 0,
  };
}

export interface PoliceSirenInput {
  wantedLevel: number;
  wantedHeat: number;
  nearestPoliceDist: number;
  isPursuedClose: boolean;
  isActive: boolean;
}

export interface PoliceSirenProfile {
  active: boolean;
  gain: number;
  sweepHz: number;
  centerFreqHz: number;
  depthHz: number;
  filterCutoffHz: number;
  fadeTimeSec: number;
}

const SIREN_SWEEP_HZ = [0.55, 0.58, 0.95, 1.6, 2.3, 3.15] as const;

export function computePoliceSirenProfile(input: PoliceSirenInput): PoliceSirenProfile {
  const level = Math.max(0, Math.min(5, Math.floor(input.wantedLevel)));
  const heat = Math.max(0, Math.min(100, input.wantedHeat));

  if (!input.isActive || level <= 0 || heat <= 0) {
    return {
      active: false,
      gain: 0,
      sweepHz: 0.55,
      centerFreqHz: 780,
      depthHz: 220,
      filterCutoffHz: 900,
      fadeTimeSec: 0.45,
    };
  }

  const levelNorm = (level - 1) / 4; // 0 at ★1 .. 1 at ★5
  const baseGain = 0.38 + levelNorm * 0.54;
  const dist = Number.isFinite(input.nearestPoliceDist) ? Math.max(0, input.nearestPoliceDist) : 120;
  const proximity = Math.max(0.24, Math.min(1, 1 - Math.max(0, dist - 14) / 76));

  const heatNorm = heat / 100;
  const evasionFactor = input.isPursuedClose ? 1.0 : 0.2 + 0.55 * Math.sqrt(heatNorm);
  const fadeTimeSec = input.isPursuedClose ? 0.16 : 0.65;

  const gain = Math.max(0, Math.min(1, baseGain * proximity * evasionFactor));
  const filterCutoffHz = Math.round(920 + (1580 + levelNorm * 920) * proximity * evasionFactor);

  return {
    active: true,
    gain,
    sweepHz: SIREN_SWEEP_HZ[level],
    centerFreqHz: Math.round(780 + levelNorm * 240),
    depthHz: Math.round(220 + levelNorm * 165),
    filterCutoffHz,
    fadeTimeSec,
  };
}

export interface WantedPostFxInput {
  wantedLevel: number;
  nearbyPoliceCount: number;
  nearestPoliceDist: number;
  isActive: boolean;
}

export interface WantedPostFxState {
  active: boolean;
  targetIntensity: number;
  vignetteStrength: number;
  flickerAmplitude: number;
  flickerRateHz: number;
  proximityBoost: number;
  nearbyPoliceCount: number;
}

export const INACTIVE_WANTED_POST_FX: WantedPostFxState = {
  active: false,
  targetIntensity: 0,
  vignetteStrength: 0,
  flickerAmplitude: 0,
  flickerRateHz: 0,
  proximityBoost: 0,
  nearbyPoliceCount: 0,
};

/**
 * Computes subtle red vignetting and screen flicker post-processing parameters
 * when the player's Wanted Level reaches 3 stars or higher, intensifying as
 * more SFPD units close in nearby.
 */
export function computeWantedPostFxState(input: WantedPostFxInput): WantedPostFxState {
  const level = Math.max(0, Math.min(5, Math.floor(input.wantedLevel)));
  if (!input.isActive || level < 3) {
    return INACTIVE_WANTED_POST_FX;
  }

  const nearbyCount = Math.max(0, Math.floor(input.nearbyPoliceCount));
  const dist = Number.isFinite(input.nearestPoliceDist) ? Math.max(0, input.nearestPoliceDist) : 120;

  // Base tension starts subtly at ★3 and builds through ★4 and ★5
  const baseIntensity = 0.32 + (level - 3) * 0.18; // ★3: 0.32, ★4: 0.50, ★5: 0.68
  const countBoost = Math.min(0.28, nearbyCount * 0.075);
  const distBoost = dist < 44 ? (1 - dist / 44) * 0.16 : 0;
  const proximityBoost = Math.min(0.4, countBoost + distBoost);

  const targetIntensity = Math.min(1, baseIntensity + proximityBoost);
  const vignetteStrength = 0.24 + targetIntensity * 0.46;
  const flickerAmplitude = 0.035 + targetIntensity * 0.125;
  const flickerRateHz = 1.6 + (level - 3) * 0.95 + Math.min(1.8, nearbyCount * 0.35);

  return {
    active: true,
    targetIntensity,
    vignetteStrength,
    flickerAmplitude,
    flickerRateHz,
    proximityBoost,
    nearbyPoliceCount: nearbyCount,
  };
}
