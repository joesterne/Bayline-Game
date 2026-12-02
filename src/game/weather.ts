import { WeatherState } from './types';

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export interface WeatherProfile {
  state: WeatherState;
  label: string;
  // Environmental lighting & atmosphere
  fogDensity: number;
  fogColor: RgbTuple;
  skyTopColor: RgbTuple;
  skyHorizonColor: RgbTuple;
  sunIntensity: number;
  sunColor: RgbTuple;
  hemiIntensity: number;
  hemiSkyColor: RgbTuple;
  hemiGroundColor: RgbTuple;
  rimIntensity: number;
  exposure: number;
  // Surface & world emissives
  asphaltRoughness: number;
  asphaltMetalness: number;
  lampEmissiveIntensity: number;
  headlightIntensity: number;
  rainIntensity: number;
  // NPC & vehicle behavior modifiers
  guardVisionMultiplier: number;
  guardSpeedMultiplier: number;
  pedSpeedMultiplier: number;
  pedUseUmbrella: boolean;
  trafficSpeedMultiplier: number;
  vehicleGripMultiplier: number;
}

export interface BlendedWeatherValues {
  fogDensity: number;
  fogColor: RgbTuple;
  skyTopColor: RgbTuple;
  skyHorizonColor: RgbTuple;
  sunIntensity: number;
  sunColor: RgbTuple;
  hemiIntensity: number;
  hemiSkyColor: RgbTuple;
  hemiGroundColor: RgbTuple;
  rimIntensity: number;
  exposure: number;
  asphaltRoughness: number;
  asphaltMetalness: number;
  lampEmissiveIntensity: number;
  headlightIntensity: number;
  rainIntensity: number;
  guardVisionMultiplier: number;
  guardSpeedMultiplier: number;
  pedSpeedMultiplier: number;
  trafficSpeedMultiplier: number;
  vehicleGripMultiplier: number;
}

export const WEATHER_ORDER: readonly WeatherState[] = ['clear', 'foggy', 'rainy'] as const;

export const WEATHER_PROFILES: Record<WeatherState, WeatherProfile> = {
  clear: {
    state: 'clear',
    label: 'Clear',
    fogDensity: 0.0044,
    fogColor: { r: 0.788, g: 0.702, b: 0.612 }, // #c9b39c warm SF golden hour mist
    skyTopColor: { r: 0.165, g: 0.337, b: 0.529 }, // #2a5687
    skyHorizonColor: { r: 0.91, g: 0.659, b: 0.486 }, // #e8a87c
    sunIntensity: 2.1,
    sunColor: { r: 1.0, g: 0.863, b: 0.659 }, // #ffdca8
    hemiIntensity: 0.85,
    hemiSkyColor: { r: 0.608, g: 0.773, b: 0.91 }, // #9bc5e8
    hemiGroundColor: { r: 0.361, g: 0.29, b: 0.243 }, // #5c4a3e
    rimIntensity: 0.55,
    exposure: 1.12,
    asphaltRoughness: 0.84,
    asphaltMetalness: 0.06,
    lampEmissiveIntensity: 1.1,
    headlightIntensity: 1.0,
    rainIntensity: 0,
    guardVisionMultiplier: 1.0,
    guardSpeedMultiplier: 1.0,
    pedSpeedMultiplier: 1.0,
    pedUseUmbrella: false,
    trafficSpeedMultiplier: 1.0,
    vehicleGripMultiplier: 1.0,
  },
  foggy: {
    state: 'foggy',
    label: 'Foggy',
    fogDensity: 0.0185, // Dense San Francisco coastal marine layer ("Karl the Fog")
    fogColor: { r: 0.753, g: 0.792, b: 0.824 }, // #c0cad2 cool coastal fog
    skyTopColor: { r: 0.52, g: 0.585, b: 0.64 },
    skyHorizonColor: { r: 0.77, g: 0.805, b: 0.835 },
    sunIntensity: 0.78,
    sunColor: { r: 0.86, g: 0.9, b: 0.94 },
    hemiIntensity: 0.96,
    hemiSkyColor: { r: 0.8, g: 0.84, b: 0.88 },
    hemiGroundColor: { r: 0.36, g: 0.39, b: 0.42 },
    rimIntensity: 0.26,
    exposure: 1.02,
    asphaltRoughness: 0.66,
    asphaltMetalness: 0.14,
    lampEmissiveIntensity: 2.1,
    headlightIntensity: 2.1,
    rainIntensity: 0,
    guardVisionMultiplier: 0.56, // Low visibility lets the player slip past campus guards
    guardSpeedMultiplier: 0.9,
    pedSpeedMultiplier: 0.8, // Pedestrians stroll cautiously through fog
    pedUseUmbrella: false,
    trafficSpeedMultiplier: 0.68, // Traffic slows carefully in heavy fog
    vehicleGripMultiplier: 0.93,
  },
  rainy: {
    state: 'rainy',
    label: 'Rainy',
    fogDensity: 0.0115,
    fogColor: { r: 0.275, g: 0.335, b: 0.412 }, // #465569 Pacific storm slate
    skyTopColor: { r: 0.125, g: 0.165, b: 0.225 },
    skyHorizonColor: { r: 0.29, g: 0.35, b: 0.425 },
    sunIntensity: 0.52,
    sunColor: { r: 0.64, g: 0.74, b: 0.86 },
    hemiIntensity: 0.66,
    hemiSkyColor: { r: 0.38, g: 0.46, b: 0.56 },
    hemiGroundColor: { r: 0.16, g: 0.2, b: 0.25 },
    rimIntensity: 0.44,
    exposure: 0.96,
    asphaltRoughness: 0.24, // Slick wet asphalt reflections
    asphaltMetalness: 0.42,
    lampEmissiveIntensity: 2.7,
    headlightIntensity: 2.6,
    rainIntensity: 1.0,
    guardVisionMultiplier: 0.74, // Rain reduces visual acquisition range
    guardSpeedMultiplier: 0.88,
    pedSpeedMultiplier: 1.44, // Pedestrians hurry with umbrellas in the downpour
    pedUseUmbrella: true,
    trafficSpeedMultiplier: 0.76,
    vehicleGripMultiplier: 0.76, // Wet streets slightly reduce tire cornering grip
  },
};

export function nextWeatherState(current: WeatherState): WeatherState {
  const idx = WEATHER_ORDER.indexOf(current);
  return WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
}

export function createBlendedWeather(state: WeatherState): BlendedWeatherValues {
  const p = WEATHER_PROFILES[state];
  return {
    fogDensity: p.fogDensity,
    fogColor: { ...p.fogColor },
    skyTopColor: { ...p.skyTopColor },
    skyHorizonColor: { ...p.skyHorizonColor },
    sunIntensity: p.sunIntensity,
    sunColor: { ...p.sunColor },
    hemiIntensity: p.hemiIntensity,
    hemiSkyColor: { ...p.hemiSkyColor },
    hemiGroundColor: { ...p.hemiGroundColor },
    rimIntensity: p.rimIntensity,
    exposure: p.exposure,
    asphaltRoughness: p.asphaltRoughness,
    asphaltMetalness: p.asphaltMetalness,
    lampEmissiveIntensity: p.lampEmissiveIntensity,
    headlightIntensity: p.headlightIntensity,
    rainIntensity: p.rainIntensity,
    guardVisionMultiplier: p.guardVisionMultiplier,
    guardSpeedMultiplier: p.guardSpeedMultiplier,
    pedSpeedMultiplier: p.pedSpeedMultiplier,
    trafficSpeedMultiplier: p.trafficSpeedMultiplier,
    vehicleGripMultiplier: p.vehicleGripMultiplier,
  };
}

function dampNum(current: number, target: number, alpha: number): number {
  return current + (target - current) * alpha;
}

function dampRgb(current: RgbTuple, target: RgbTuple, alpha: number): void {
  current.r += (target.r - current.r) * alpha;
  current.g += (target.g - current.g) * alpha;
  current.b += (target.b - current.b) * alpha;
}

/**
 * Smoothly interpolates live weather values toward the target weather profile
 * using frame-rate-independent exponential damping (mutating `current` in place for zero GC).
 */
export function blendWeatherInPlace(
  current: BlendedWeatherValues,
  targetState: WeatherState,
  dt: number,
  rate = 2.6,
): void {
  const target = WEATHER_PROFILES[targetState];
  const alpha = 1 - Math.exp(-rate * dt);

  current.fogDensity = dampNum(current.fogDensity, target.fogDensity, alpha);
  dampRgb(current.fogColor, target.fogColor, alpha);
  dampRgb(current.skyTopColor, target.skyTopColor, alpha);
  dampRgb(current.skyHorizonColor, target.skyHorizonColor, alpha);
  current.sunIntensity = dampNum(current.sunIntensity, target.sunIntensity, alpha);
  dampRgb(current.sunColor, target.sunColor, alpha);
  current.hemiIntensity = dampNum(current.hemiIntensity, target.hemiIntensity, alpha);
  dampRgb(current.hemiSkyColor, target.hemiSkyColor, alpha);
  dampRgb(current.hemiGroundColor, target.hemiGroundColor, alpha);
  current.rimIntensity = dampNum(current.rimIntensity, target.rimIntensity, alpha);
  current.exposure = dampNum(current.exposure, target.exposure, alpha);
  current.asphaltRoughness = dampNum(current.asphaltRoughness, target.asphaltRoughness, alpha);
  current.asphaltMetalness = dampNum(current.asphaltMetalness, target.asphaltMetalness, alpha);
  current.lampEmissiveIntensity = dampNum(current.lampEmissiveIntensity, target.lampEmissiveIntensity, alpha);
  current.headlightIntensity = dampNum(current.headlightIntensity, target.headlightIntensity, alpha);
  current.rainIntensity = dampNum(current.rainIntensity, target.rainIntensity, alpha);
  current.guardVisionMultiplier = dampNum(current.guardVisionMultiplier, target.guardVisionMultiplier, alpha);
  current.guardSpeedMultiplier = dampNum(current.guardSpeedMultiplier, target.guardSpeedMultiplier, alpha);
  current.pedSpeedMultiplier = dampNum(current.pedSpeedMultiplier, target.pedSpeedMultiplier, alpha);
  current.trafficSpeedMultiplier = dampNum(current.trafficSpeedMultiplier, target.trafficSpeedMultiplier, alpha);
  current.vehicleGripMultiplier = dampNum(current.vehicleGripMultiplier, target.vehicleGripMultiplier, alpha);
}

export type WeatherAmbientEvent = 'thunder' | 'wind_gust' | 'foghorn';

export interface WeatherAmbientAudioProfile {
  active: boolean;
  weather: WeatherState;
  cityBedGain: number;
  windBedGain: number;
  windCutoffHz: number;
  rainBedGain: number;
  fadeTimeSec: number;
}

export interface WeatherEventTimers {
  lastWeather: WeatherState | null;
  thunderTimer: number;
  windGustTimer: number;
  foghornTimer: number;
}

export function createInitialWeatherEventTimers(): WeatherEventTimers {
  return {
    lastWeather: null,
    thunderTimer: 2.0,
    windGustTimer: 1.5,
    foghornTimer: 6.0,
  };
}

/**
 * Computes dynamic multi-layer ambient audio bed gains and filter targets
 * for San Francisco's clear, foggy, and rainy weather states.
 */
export function computeWeatherAmbientAudioProfile(
  weather: WeatherState,
  blendedRainIntensity: number,
  isActive: boolean,
): WeatherAmbientAudioProfile {
  if (!isActive) {
    return {
      active: false,
      weather,
      cityBedGain: 0,
      windBedGain: 0,
      windCutoffHz: 360,
      rainBedGain: 0,
      fadeTimeSec: 0.25,
    };
  }

  const rain = Math.max(0, Math.min(1, blendedRainIntensity));

  if (weather === 'foggy') {
    return {
      active: true,
      weather,
      cityBedGain: 0.22,
      windBedGain: 0.78,
      windCutoffHz: 540,
      rainBedGain: rain * 0.9,
      fadeTimeSec: 0.55,
    };
  }

  if (weather === 'rainy') {
    return {
      active: true,
      weather,
      cityBedGain: 0.14,
      windBedGain: 0.46,
      windCutoffHz: 460,
      rainBedGain: Math.max(0.25, rain),
      fadeTimeSec: 0.45,
    };
  }

  // Clear San Francisco Golden Hour: warm bay breeze & gentle city air
  return {
    active: true,
    weather: 'clear',
    cityBedGain: 0.44,
    windBedGain: 0.12,
    windCutoffHz: 360,
    rainBedGain: rain * 0.9,
    fadeTimeSec: 0.55,
  };
}

function randomInRange(min: number, max: number, rng: () => number): number {
  return min + (max - min) * Math.max(0, Math.min(0.9999, rng()));
}

/**
 * Pure scheduler that advances ambient weather one-shot timers and emits
 * weather-appropriate atmospheric events (distant thunder in rain, coastal
 * wind gusts & distant bay foghorn in fog).
 */
export function stepWeatherAmbientEvents(
  weather: WeatherState,
  timers: WeatherEventTimers,
  dt: number,
  rng: () => number = Math.random,
): { event: WeatherAmbientEvent | null; nextTimers: WeatherEventTimers } {
  const next: WeatherEventTimers = { ...timers };

  // When transitioning into a new weather state, prime an early atmospheric cue
  if (next.lastWeather !== weather) {
    next.lastWeather = weather;
    if (weather === 'rainy') {
      next.thunderTimer = 1.6;
      next.windGustTimer = 5.0;
    } else if (weather === 'foggy') {
      next.windGustTimer = 1.4;
      next.foghornTimer = 5.5;
    }
  }

  if (weather === 'rainy') {
    next.thunderTimer -= dt;
    next.windGustTimer -= dt;
    if (next.thunderTimer <= 0) {
      next.thunderTimer = randomInRange(6.5, 13.5, rng);
      return { event: 'thunder', nextTimers: next };
    }
    if (next.windGustTimer <= 0) {
      next.windGustTimer = randomInRange(7.5, 14.0, rng);
      return { event: 'wind_gust', nextTimers: next };
    }
    return { event: null, nextTimers: next };
  }

  if (weather === 'foggy') {
    next.windGustTimer -= dt;
    next.foghornTimer -= dt;
    if (next.windGustTimer <= 0) {
      next.windGustTimer = randomInRange(4.5, 9.5, rng);
      return { event: 'wind_gust', nextTimers: next };
    }
    if (next.foghornTimer <= 0) {
      next.foghornTimer = randomInRange(11.0, 18.0, rng);
      return { event: 'foghorn', nextTimers: next };
    }
    return { event: null, nextTimers: next };
  }

  // Clear skies remain calm with no storm or fog one-shot cues
  return { event: null, nextTimers: next };
}

export interface HudWeatherTheme {
  state: WeatherState;
  panelBg: string;
  panelBorder: string;
  panelShadow: string;
  weatherButtonBorder: string;
  weatherLabelColor: string;
  accentColor: string;
  vignetteGradient: string;
  topEdgeGlow: string;
  hasFogDrift: boolean;
  hasRainStreaks: boolean;
}

export const HUD_WEATHER_THEMES: Record<WeatherState, HudWeatherTheme> = {
  clear: {
    state: 'clear',
    panelBg: 'rgba(18, 14, 16, 0.88)',
    panelBorder: 'rgba(251, 191, 36, 0.24)',
    panelShadow: '0 8px 24px rgba(18, 11, 4, 0.52)',
    weatherButtonBorder: 'rgba(251, 191, 36, 0.42)',
    weatherLabelColor: '#fcd34d',
    accentColor: '#f59e0b',
    vignetteGradient:
      'radial-gradient(ellipse at 50% 42%, rgba(251, 191, 36, 0.0) 48%, rgba(245, 158, 11, 0.11) 100%)',
    topEdgeGlow:
      'linear-gradient(180deg, rgba(251, 191, 36, 0.10) 0%, rgba(251, 191, 36, 0) 100%)',
    hasFogDrift: false,
    hasRainStreaks: false,
  },
  foggy: {
    state: 'foggy',
    panelBg: 'rgba(20, 28, 38, 0.90)',
    panelBorder: 'rgba(203, 213, 225, 0.30)',
    panelShadow: '0 8px 26px rgba(15, 23, 42, 0.56)',
    weatherButtonBorder: 'rgba(203, 213, 225, 0.48)',
    weatherLabelColor: '#e2e8f0',
    accentColor: '#94a3b8',
    vignetteGradient:
      'radial-gradient(ellipse at 50% 50%, rgba(203, 213, 225, 0.0) 42%, rgba(148, 163, 184, 0.24) 100%)',
    topEdgeGlow:
      'linear-gradient(180deg, rgba(203, 213, 225, 0.18) 0%, rgba(203, 213, 225, 0) 100%)',
    hasFogDrift: true,
    hasRainStreaks: false,
  },
  rainy: {
    state: 'rainy',
    panelBg: 'rgba(8, 16, 30, 0.92)',
    panelBorder: 'rgba(56, 189, 248, 0.34)',
    panelShadow: '0 8px 28px rgba(2, 12, 28, 0.68)',
    weatherButtonBorder: 'rgba(56, 189, 248, 0.52)',
    weatherLabelColor: '#38bdf8',
    accentColor: '#0ea5e9',
    vignetteGradient:
      'radial-gradient(ellipse at 50% 48%, rgba(14, 165, 233, 0.0) 44%, rgba(7, 28, 56, 0.38) 100%)',
    topEdgeGlow:
      'linear-gradient(180deg, rgba(56, 189, 248, 0.16) 0%, rgba(15, 23, 42, 0) 100%)',
    hasFogDrift: false,
    hasRainStreaks: true,
  },
};

export function getHudWeatherTheme(weather: WeatherState): HudWeatherTheme {
  return HUD_WEATHER_THEMES[weather] ?? HUD_WEATHER_THEMES.clear;
}


