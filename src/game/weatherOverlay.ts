import { WeatherState } from './types';

export interface WeatherOverlayParticle {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  vx: number; // normalized viewport units / sec
  vy: number; // normalized viewport units / sec
  size: number;
  opacity: number;
  phase: number;
  depth: number; // 0.35..1.0 parallax factor
}

export interface WeatherOverlayDroplet {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface WeatherOverlayState {
  weather: WeatherState;
  rainFade: number;
  fogFade: number;
  clearFade: number;
  elapsed: number;
  rainParticles: WeatherOverlayParticle[];
  rainDroplets: WeatherOverlayDroplet[];
  fogBanks: WeatherOverlayParticle[];
  sunMotes: WeatherOverlayParticle[];
}

export interface WeatherVignetteSpec {
  fogVignetteAlpha: number;
  rainVignetteAlpha: number;
  clearWarmthAlpha: number;
}

function createSeededRng(seed = 4219): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function spawnPerimeterDroplet(rng: () => number): WeatherOverlayDroplet {
  // Keep droplets strictly in the outer 18% screen margin so center aim remains crystal clear
  const side = Math.floor(rng() * 4);
  let x = rng();
  let y = rng();
  if (side === 0) x = rng() * 0.16;
  else if (side === 1) x = 0.84 + rng() * 0.16;
  else if (side === 2) y = rng() * 0.17;
  else y = 0.83 + rng() * 0.17;

  const maxLife = 2.2 + rng() * 2.8;
  return {
    x,
    y,
    radius: 2.2 + rng() * 3.4,
    life: rng() * maxLife,
    maxLife,
  };
}

export function createWeatherOverlayState(
  initialWeather: WeatherState = 'clear',
  rng: () => number = createSeededRng(7331),
): WeatherOverlayState {
  const rainParticles: WeatherOverlayParticle[] = [];
  for (let i = 0; i < 84; i++) {
    const depth = 0.4 + rng() * 0.6;
    rainParticles.push({
      x: rng(),
      y: rng(),
      vx: -0.15 - depth * 0.18, // Pacific crosswind slant
      vy: 0.96 + depth * 1.0,
      size: 20 + depth * 32,
      opacity: 0.26 + depth * 0.34,
      phase: rng() * Math.PI * 2,
      depth,
    });
  }

  const rainDroplets: WeatherOverlayDroplet[] = [];
  for (let i = 0; i < 16; i++) {
    rainDroplets.push(spawnPerimeterDroplet(rng));
  }

  // Anchor coastal fog banks around top, bottom, and lateral margins
  const fogBanks: WeatherOverlayParticle[] = [];
  for (let i = 0; i < 12; i++) {
    const isTop = i % 3 === 0;
    const isBottom = i % 3 === 1;
    const y = isTop
      ? 0.03 + rng() * 0.18
      : isBottom
        ? 0.78 + rng() * 0.2
        : 0.22 + rng() * 0.56;
    const x =
      !isTop && !isBottom
        ? i % 2 === 0
          ? rng() * 0.16
          : 0.84 + rng() * 0.16
        : rng();

    const depth = 0.45 + rng() * 0.55;
    fogBanks.push({
      x,
      y,
      vx: (i % 2 === 0 ? 1 : -1) * (0.012 + rng() * 0.018),
      vy: 0,
      size: 0.2 + rng() * 0.18, // normalized radius factor relative to viewport max dim
      opacity: 0.22 + rng() * 0.18,
      phase: rng() * Math.PI * 2,
      depth,
    });
  }

  const sunMotes: WeatherOverlayParticle[] = [];
  for (let i = 0; i < 18; i++) {
    const depth = 0.4 + rng() * 0.6;
    sunMotes.push({
      x: rng(),
      y: rng(),
      vx: 0.008 + rng() * 0.012,
      vy: -0.012 - rng() * 0.014,
      size: 1.4 + depth * 2.2,
      opacity: 0.14 + depth * 0.18,
      phase: rng() * Math.PI * 2,
      depth,
    });
  }

  return {
    weather: initialWeather,
    rainFade: initialWeather === 'rainy' ? 1 : 0,
    fogFade: initialWeather === 'foggy' ? 1 : 0,
    clearFade: initialWeather === 'clear' ? 1 : 0,
    elapsed: 0,
    rainParticles,
    rainDroplets,
    fogBanks,
    sunMotes,
  };
}

function wrap01(v: number): number {
  if (v < -0.08) return v + 1.16;
  if (v > 1.08) return v - 1.16;
  return v;
}

/**
 * Advances procedural HUD weather particle layers and crossfade alphas in-place
 * (or returns the mutated state) cleanly with frame-rate-independent damping.
 */
export function stepWeatherOverlayState(
  state: WeatherOverlayState,
  targetWeather: WeatherState,
  rawDt: number,
  speedBoost = 0,
  rng: () => number = Math.random,
): WeatherOverlayState {
  const dt = Math.max(0, Math.min(0.05, rawDt));
  state.weather = targetWeather;
  state.elapsed += dt;

  const alpha = 1 - Math.exp(-3.4 * dt);
  state.rainFade += ((targetWeather === 'rainy' ? 1 : 0) - state.rainFade) * alpha;
  state.fogFade += ((targetWeather === 'foggy' ? 1 : 0) - state.fogFade) * alpha;
  state.clearFade += ((targetWeather === 'clear' ? 1 : 0) - state.clearFade) * alpha;

  const velocityScale = 1 + Math.max(0, Math.min(1, speedBoost)) * 0.45;

  if (state.rainFade > 0.01) {
    for (let i = 0; i < state.rainParticles.length; i++) {
      const p = state.rainParticles[i];
      p.x = wrap01(p.x + p.vx * dt * velocityScale);
      p.y += p.vy * dt * velocityScale;
      if (p.y > 1.08) {
        p.y = -0.08 - rng() * 0.06;
        p.x = rng();
      }
    }

    for (let i = 0; i < state.rainDroplets.length; i++) {
      const d = state.rainDroplets[i];
      d.life -= dt;
      d.y += 0.008 * dt;
      if (d.life <= 0) {
        state.rainDroplets[i] = spawnPerimeterDroplet(rng);
      }
    }
  }

  if (state.fogFade > 0.01) {
    for (let i = 0; i < state.fogBanks.length; i++) {
      const f = state.fogBanks[i];
      f.x = wrap01(f.x + f.vx * dt * velocityScale);
      f.phase += dt * 0.55;
    }
  }

  if (state.clearFade > 0.01) {
    for (let i = 0; i < state.sunMotes.length; i++) {
      const m = state.sunMotes[i];
      m.x = wrap01(m.x + m.vx * dt);
      m.y = wrap01(m.y + m.vy * dt);
      m.phase += dt * 1.1;
    }
  }

  return state;
}

export function computeWeatherVignetteSpec(state: WeatherOverlayState): WeatherVignetteSpec {
  return {
    fogVignetteAlpha: Math.max(0, Math.min(1, state.fogFade)) * 0.66,
    rainVignetteAlpha: Math.max(0, Math.min(1, state.rainFade)) * 0.62,
    clearWarmthAlpha: Math.max(0, Math.min(1, state.clearFade)) * 0.18,
  };
}
