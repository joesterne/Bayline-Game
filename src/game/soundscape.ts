import { WeatherState } from './types';

export type TimeOfDayPeriod = 'dawn' | 'day' | 'evening' | 'night';

export type SoundscapeCueEvent =
  | 'traffic_chime'
  | 'cable_car_bell'
  | 'seagull'
  | 'birdsong'
  | 'night_cricket'
  | 'street_chord';

export interface DistrictAcousticProfile {
  label: string;
  archetype: 'downtown' | 'tech_corridor' | 'waterfront' | 'neighborhood' | 'hillside_residential';
  baseBustle: number;
  baseWind: number;
  baseWater: number;
  baseTechHum: number;
  urbanCutoffHz: number;
  windCutoffHz: number;
  cuePool: readonly SoundscapeCueEvent[];
}

export interface SoundscapeProfile {
  active: boolean;
  district: string;
  period: TimeOfDayPeriod;
  soundscapeLabel: string;
  urbanBustleGain: number;
  urbanCutoffHz: number;
  hillWindGain: number;
  windCutoffHz: number;
  waterSurfGain: number;
  techHumGain: number;
  fadeTimeSec: number;
}

export interface SoundscapeEventTimers {
  lastDistrict: string | null;
  lastPeriod: TimeOfDayPeriod | null;
  primaryCueTimer: number;
  secondaryCueTimer: number;
}

export const DISTRICT_ACOUSTIC_PROFILES: Record<string, DistrictAcousticProfile> = {
  'Financial District': {
    label: 'Bustling Downtown Hub',
    archetype: 'downtown',
    baseBustle: 0.92,
    baseWind: 0.24,
    baseWater: 0.0,
    baseTechHum: 0.36,
    urbanCutoffHz: 840,
    windCutoffHz: 460,
    cuePool: ['traffic_chime', 'cable_car_bell'],
  },
  'SoMa Tech Corridor': {
    label: 'Tech Campus & Transit Pulse',
    archetype: 'tech_corridor',
    baseBustle: 0.72,
    baseWind: 0.22,
    baseWater: 0.0,
    baseTechHum: 0.68,
    urbanCutoffHz: 740,
    windCutoffHz: 410,
    cuePool: ['traffic_chime', 'street_chord'],
  },
  'The Embarcadero': {
    label: 'Bayfront Promenade & Piers',
    archetype: 'waterfront',
    baseBustle: 0.44,
    baseWind: 0.48,
    baseWater: 0.88,
    baseTechHum: 0.14,
    urbanCutoffHz: 560,
    windCutoffHz: 520,
    cuePool: ['seagull', 'street_chord'],
  },
  'Marina & Waterfront': {
    label: 'Quiet Bayfront Breeze',
    archetype: 'waterfront',
    baseBustle: 0.2,
    baseWind: 0.56,
    baseWater: 0.78,
    baseTechHum: 0.04,
    urbanCutoffHz: 420,
    windCutoffHz: 540,
    cuePool: ['seagull', 'birdsong', 'night_cricket'],
  },
  'Mission District': {
    label: 'Vibrant Neighborhood Streets',
    archetype: 'neighborhood',
    baseBustle: 0.58,
    baseWind: 0.26,
    baseWater: 0.0,
    baseTechHum: 0.16,
    urbanCutoffHz: 680,
    windCutoffHz: 420,
    cuePool: ['street_chord', 'birdsong', 'night_cricket'],
  },
  'Nob Hill': {
    label: 'Hillside Cable Car Ridge',
    archetype: 'hillside_residential',
    baseBustle: 0.26,
    baseWind: 0.74,
    baseWater: 0.0,
    baseTechHum: 0.06,
    urbanCutoffHz: 440,
    windCutoffHz: 590,
    cuePool: ['cable_car_bell', 'birdsong', 'night_cricket'],
  },
  'Pacific Heights': {
    label: 'Serene Hilltop Estates',
    archetype: 'hillside_residential',
    baseBustle: 0.1,
    baseWind: 0.88,
    baseWater: 0.0,
    baseTechHum: 0.0,
    urbanCutoffHz: 340,
    windCutoffHz: 640,
    cuePool: ['birdsong', 'night_cricket'],
  },
  'Presidio Reserve': {
    label: 'Coastal Cypress & Bay Bluffs',
    archetype: 'hillside_residential',
    baseBustle: 0.12,
    baseWind: 0.82,
    baseWater: 0.44,
    baseTechHum: 0.02,
    urbanCutoffHz: 360,
    windCutoffHz: 610,
    cuePool: ['seagull', 'birdsong', 'night_cricket'],
  },
  'Golden Gate Park': {
    label: 'Emerald Meadow & Pines',
    archetype: 'hillside_residential',
    baseBustle: 0.18,
    baseWind: 0.62,
    baseWater: 0.1,
    baseTechHum: 0.0,
    urbanCutoffHz: 390,
    windCutoffHz: 560,
    cuePool: ['birdsong', 'street_chord', 'night_cricket'],
  },
  'Twin Peaks': {
    label: 'Wind-Swept Summit Ridge',
    archetype: 'hillside_residential',
    baseBustle: 0.16,
    baseWind: 0.94,
    baseWater: 0.0,
    baseTechHum: 0.05,
    urbanCutoffHz: 380,
    windCutoffHz: 690,
    cuePool: ['birdsong', 'night_cricket'],
  },
  'Mission Bay': {
    label: 'Waterfront Biotech & Arena',
    archetype: 'tech_corridor',
    baseBustle: 0.56,
    baseWind: 0.4,
    baseWater: 0.42,
    baseTechHum: 0.58,
    urbanCutoffHz: 680,
    windCutoffHz: 480,
    cuePool: ['seagull', 'traffic_chime'],
  },
  Dogpatch: {
    label: 'Creative Warehouses & Yards',
    archetype: 'neighborhood',
    baseBustle: 0.46,
    baseWind: 0.34,
    baseWater: 0.18,
    baseTechHum: 0.24,
    urbanCutoffHz: 600,
    windCutoffHz: 450,
    cuePool: ['street_chord', 'traffic_chime', 'night_cricket'],
  },
  'Outer Sunset': {
    label: 'Pacific Surf & Dune Avenues',
    archetype: 'waterfront',
    baseBustle: 0.24,
    baseWind: 0.78,
    baseWater: 0.86,
    baseTechHum: 0.0,
    urbanCutoffHz: 430,
    windCutoffHz: 620,
    cuePool: ['seagull', 'night_cricket'],
  },
};

const FALLBACK_DISTRICT_PROFILE: DistrictAcousticProfile =
  DISTRICT_ACOUSTIC_PROFILES['Financial District'];

/**
 * Classifies game time (minutes 0..1440) into San Francisco acoustic periods.
 */
export function classifyTimeOfDay(gameTimeMinutes: number): TimeOfDayPeriod {
  const normalized = ((gameTimeMinutes % 1440) + 1440) % 1440;
  if (normalized >= 300 && normalized < 480) return 'dawn'; // 5:00 AM - 7:59 AM
  if (normalized >= 480 && normalized < 990) return 'day'; // 8:00 AM - 4:29 PM
  if (normalized >= 990 && normalized < 1260) return 'evening'; // 4:30 PM - 8:59 PM
  return 'night'; // 9:00 PM - 4:59 AM
}

interface TimeOfDayModifiers {
  bustleMult: number;
  windMult: number;
  waterMult: number;
  techMult: number;
  cutoffShiftHz: number;
  labelSuffix: string;
}

const TIME_MODIFIERS: Record<TimeOfDayPeriod, TimeOfDayModifiers> = {
  dawn: {
    bustleMult: 0.56,
    windMult: 0.92,
    waterMult: 1.05,
    techMult: 0.7,
    cutoffShiftHz: -80,
    labelSuffix: 'Dawn Awakening',
  },
  day: {
    bustleMult: 1.08,
    windMult: 0.85,
    waterMult: 0.95,
    techMult: 1.05,
    cutoffShiftHz: 90,
    labelSuffix: 'Daytime Rush',
  },
  evening: {
    bustleMult: 0.84,
    windMult: 1.04,
    waterMult: 1.08,
    techMult: 0.88,
    cutoffShiftHz: 0,
    labelSuffix: 'Golden Dusk',
  },
  night: {
    bustleMult: 0.24,
    windMult: 1.24,
    waterMult: 1.15,
    techMult: 0.55,
    cutoffShiftHz: -190,
    labelSuffix: 'Quiet Night',
  },
};

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

/**
 * Computes live multi-bus procedural soundscape levels for the player's
 * current San Francisco district, time of day, and active weather state.
 */
export function computeDistrictSoundscapeProfile(
  district: string,
  gameTimeMinutes: number,
  weather: WeatherState,
  isActive: boolean,
): SoundscapeProfile {
  const period = classifyTimeOfDay(gameTimeMinutes);
  const profile = DISTRICT_ACOUSTIC_PROFILES[district] ?? FALLBACK_DISTRICT_PROFILE;
  const timeMod = TIME_MODIFIERS[period];

  if (!isActive) {
    return {
      active: false,
      district,
      period,
      soundscapeLabel: `${profile.label} · ${timeMod.labelSuffix}`,
      urbanBustleGain: 0,
      urbanCutoffHz: profile.urbanCutoffHz,
      hillWindGain: 0,
      windCutoffHz: profile.windCutoffHz,
      waterSurfGain: 0,
      techHumGain: 0,
      fadeTimeSec: 0.25,
    };
  }

  // Heavy rain slightly muffles distant street crowds while boosting wind presence
  const weatherBustleMult = weather === 'rainy' ? 0.68 : weather === 'foggy' ? 0.85 : 1.0;
  const weatherWindMult = weather === 'foggy' ? 1.18 : weather === 'rainy' ? 1.1 : 1.0;

  return {
    active: true,
    district,
    period,
    soundscapeLabel: `${profile.label} · ${timeMod.labelSuffix}`,
    urbanBustleGain: clamp01(profile.baseBustle * timeMod.bustleMult * weatherBustleMult),
    urbanCutoffHz: Math.max(240, profile.urbanCutoffHz + timeMod.cutoffShiftHz),
    hillWindGain: clamp01(profile.baseWind * timeMod.windMult * weatherWindMult),
    windCutoffHz:
      period === 'night' ? Math.max(320, profile.windCutoffHz - 75) : profile.windCutoffHz,
    waterSurfGain: clamp01(profile.baseWater * timeMod.waterMult),
    techHumGain: clamp01(profile.baseTechHum * timeMod.techMult),
    fadeTimeSec: 0.75,
  };
}

export function createInitialSoundscapeTimers(): SoundscapeEventTimers {
  return {
    lastDistrict: null,
    lastPeriod: null,
    primaryCueTimer: 2.2,
    secondaryCueTimer: 5.5,
  };
}

function pickFrom<T>(items: readonly T[], rng: () => number): T | null {
  if (items.length === 0) return null;
  const idx = Math.floor(Math.max(0, Math.min(0.9999, rng())) * items.length);
  return items[idx];
}

function randomRange(min: number, max: number, rng: () => number): number {
  return min + (max - min) * Math.max(0, Math.min(0.9999, rng()));
}

/**
 * Selects eligible district + time-of-day one-shot procedural cues.
 */
export function getEligibleSoundscapeCues(
  district: string,
  period: TimeOfDayPeriod,
  weather: WeatherState,
): SoundscapeCueEvent[] {
  const profile = DISTRICT_ACOUSTIC_PROFILES[district] ?? FALLBACK_DISTRICT_PROFILE;
  const eligible: SoundscapeCueEvent[] = [];

  for (const cue of profile.cuePool) {
    if (cue === 'night_cricket') {
      if (period === 'night' && weather !== 'rainy') {
        eligible.push(cue);
      }
      continue;
    }
    if (cue === 'birdsong') {
      if ((period === 'dawn' || period === 'day' || period === 'evening') && weather !== 'rainy') {
        eligible.push(cue);
      }
      continue;
    }
    if (cue === 'seagull') {
      if (period !== 'night' && weather !== 'rainy') {
        eligible.push(cue);
      }
      continue;
    }
    if (cue === 'cable_car_bell') {
      if (period !== 'night') {
        eligible.push(cue);
      }
      continue;
    }
    if (cue === 'traffic_chime') {
      if (period !== 'night' || profile.archetype === 'downtown') {
        eligible.push(cue);
      }
      continue;
    }
    if (cue === 'street_chord') {
      if (period === 'day' || period === 'evening') {
        eligible.push(cue);
      }
    }
  }

  // Calm nighttime residential/waterfront fallback when rain isn't pouring
  if (eligible.length === 0 && period === 'night' && weather !== 'rainy') {
    if (
      profile.archetype === 'hillside_residential' ||
      profile.archetype === 'neighborhood' ||
      district === 'Marina & Waterfront'
    ) {
      eligible.push('night_cricket');
    }
  }

  return eligible;
}

/**
 * Pure scheduler advancing district & time-of-day soundscape timers and emitting
 * procedural atmospheric cues (crosswalk chimes, cable car bells, gulls, birdsong, crickets).
 */
export function stepSoundscapeEvents(
  district: string,
  period: TimeOfDayPeriod,
  weather: WeatherState,
  timers: SoundscapeEventTimers,
  dt: number,
  rng: () => number = Math.random,
): { event: SoundscapeCueEvent | null; nextTimers: SoundscapeEventTimers } {
  const next: SoundscapeEventTimers = { ...timers };

  // Prime a signature acoustic cue soon after entering a new district or time phase
  if (next.lastDistrict !== district || next.lastPeriod !== period) {
    next.lastDistrict = district;
    next.lastPeriod = period;
    next.primaryCueTimer = Math.min(next.primaryCueTimer, 1.8);
  }

  const eligible = getEligibleSoundscapeCues(district, period, weather);
  if (eligible.length === 0) {
    return { event: null, nextTimers: next };
  }

  next.primaryCueTimer -= dt;
  next.secondaryCueTimer -= dt;

  // Bustling daytime districts fire cues slightly more frequently than quiet residential ridges
  const isBusyDistrict =
    district === 'Financial District' ||
    district === 'SoMa Tech Corridor' ||
    district === 'Mission District';
  const baseMin = period === 'night' ? 7.0 : isBusyDistrict ? 4.2 : 6.0;
  const baseMax = period === 'night' ? 13.5 : isBusyDistrict ? 8.5 : 11.5;

  if (next.primaryCueTimer <= 0) {
    next.primaryCueTimer = randomRange(baseMin, baseMax, rng);
    return { event: pickFrom(eligible, rng), nextTimers: next };
  }

  if (next.secondaryCueTimer <= 0) {
    next.secondaryCueTimer = randomRange(baseMin + 3.0, baseMax + 4.5, rng);
    return { event: pickFrom(eligible, rng), nextTimers: next };
  }

  return { event: null, nextTimers: next };
}
