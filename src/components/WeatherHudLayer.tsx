import React, { useEffect, useRef } from 'react';
import { WeatherState } from '../game/types';
import {
  computeWeatherVignetteSpec,
  createWeatherOverlayState,
  stepWeatherOverlayState,
  WeatherOverlayState,
} from '../game/weatherOverlay';

interface WeatherHudLayerProps {
  weather: WeatherState;
  speedBoost?: number;
}

function drawWeatherFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: WeatherOverlayState,
): void {
  ctx.clearRect(0, 0, width, height);
  const maxDim = Math.max(width, height);
  const vignette = computeWeatherVignetteSpec(state);

  // 1. Clear Golden-Hour Warm Rim & Drifting Sun Motes
  if (vignette.clearWarmthAlpha > 0.01) {
    const clearGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.44,
      maxDim * 0.28,
      width * 0.5,
      height * 0.5,
      maxDim * 0.72,
    );
    clearGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    clearGrad.addColorStop(1, `rgba(245, 158, 11, ${(vignette.clearWarmthAlpha * 0.65).toFixed(3)})`);
    ctx.fillStyle = clearGrad;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < state.sunMotes.length; i++) {
      const m = state.sunMotes[i];
      const mx = m.x * width;
      const my = m.y * height;
      // Keep central playfield clean
      if (mx > width * 0.3 && mx < width * 0.7 && my > height * 0.25 && my < height * 0.75) {
        continue;
      }
      const shimmer = 0.65 + 0.35 * Math.sin(m.phase);
      ctx.fillStyle = `rgba(253, 230, 138, ${(m.opacity * state.clearFade * shimmer).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Coastal Marine Layer Vignette + Drifting Procedural Fog Banks
  if (state.fogFade > 0.01) {
    const fogGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      maxDim * 0.24,
      width * 0.5,
      height * 0.5,
      maxDim * 0.7,
    );
    fogGrad.addColorStop(0, 'rgba(203, 213, 225, 0)');
    fogGrad.addColorStop(0.65, `rgba(186, 200, 214, ${(vignette.fogVignetteAlpha * 0.38).toFixed(3)})`);
    fogGrad.addColorStop(1, `rgba(148, 163, 184, ${(vignette.fogVignetteAlpha * 0.88).toFixed(3)})`);
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, width, height);

    // Top and bottom coastal mist bands
    const topBand = ctx.createLinearGradient(0, 0, 0, height * 0.26);
    topBand.addColorStop(0, `rgba(226, 232, 240, ${(0.34 * state.fogFade).toFixed(3)})`);
    topBand.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = topBand;
    ctx.fillRect(0, 0, width, height * 0.26);

    const botBand = ctx.createLinearGradient(0, height * 0.78, 0, height);
    botBand.addColorStop(0, 'rgba(203, 213, 225, 0)');
    botBand.addColorStop(1, `rgba(203, 213, 225, ${(0.28 * state.fogFade).toFixed(3)})`);
    ctx.fillStyle = botBand;
    ctx.fillRect(0, height * 0.78, width, height * 0.22);

    // Drifting radial fog lobes along outer screen edges
    for (let i = 0; i < state.fogBanks.length; i++) {
      const f = state.fogBanks[i];
      const fx = f.x * width;
      const fy = f.y * height + Math.sin(f.phase) * height * 0.018;
      const r = f.size * maxDim;
      const alpha = f.opacity * state.fogFade;
      if (alpha <= 0.004) continue;

      const lobe = ctx.createRadialGradient(fx, fy, r * 0.08, fx, fy, r);
      lobe.addColorStop(0, `rgba(226, 232, 240, ${alpha.toFixed(3)})`);
      lobe.addColorStop(0.55, `rgba(203, 213, 225, ${(alpha * 0.5).toFixed(3)})`);
      lobe.addColorStop(1, 'rgba(203, 213, 225, 0)');
      ctx.fillStyle = lobe;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Pacific Storm Vignette + Procedural Falling Rain Streaks & Perimeter Lens Droplets
  if (state.rainFade > 0.01) {
    const rainVig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      maxDim * 0.24,
      width * 0.5,
      height * 0.5,
      maxDim * 0.72,
    );
    rainVig.addColorStop(0, 'rgba(7, 24, 48, 0)');
    rainVig.addColorStop(0.65, `rgba(10, 30, 62, ${(vignette.rainVignetteAlpha * 0.42).toFixed(3)})`);
    rainVig.addColorStop(1, `rgba(4, 18, 40, ${(vignette.rainVignetteAlpha * 0.94).toFixed(3)})`);
    ctx.fillStyle = rainVig;
    ctx.fillRect(0, 0, width, height);

    ctx.lineCap = 'round';
    for (let i = 0; i < state.rainParticles.length; i++) {
      const p = state.rainParticles[i];
      const rx = p.x * width;
      const ry = p.y * height;

      // Soften opacity inside central 30% crosshair zone so combat aim stays razor-clear
      const centerDistX = Math.abs(p.x - 0.5);
      const centerDistY = Math.abs(p.y - 0.5);
      const centerShield =
        centerDistX < 0.16 && centerDistY < 0.18 ? 0.35 : 1.0;

      const alpha = p.opacity * state.rainFade * centerShield;
      if (alpha <= 0.01) continue;

      const dx = p.vx * (p.size * 0.9);
      const dy = p.size;
      ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.0 + p.depth * 1.1;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + dx, ry + dy);
      ctx.stroke();
    }

    // Subtle perimeter lens water droplets beading along screen corners
    for (let i = 0; i < state.rainDroplets.length; i++) {
      const d = state.rainDroplets[i];
      const lifeRatio = Math.max(0, Math.min(1, d.life / d.maxLife));
      const envelope = Math.sin(lifeRatio * Math.PI);
      const alpha = envelope * 0.52 * state.rainFade;
      if (alpha <= 0.01) continue;

      const dx = d.x * width;
      const dy = d.y * height;
      ctx.fillStyle = `rgba(186, 230, 253, ${(alpha * 0.45).toFixed(3)})`;
      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(dx, dy, d.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

export const WeatherHudLayer: React.FC<WeatherHudLayerProps> = ({
  weather,
  speedBoost = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const weatherRef = useRef<WeatherState>(weather);
  const speedRef = useRef<number>(speedBoost);
  const stateRef = useRef<WeatherOverlayState>(createWeatherOverlayState(weather));

  weatherRef.current = weather;
  speedRef.current = speedBoost;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let cssW = Math.max(1, window.innerWidth);
    let cssH = Math.max(1, window.innerHeight);

    const syncCanvasSize = () => {
      cssW = Math.max(1, window.innerWidth);
      cssH = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    const syncDataset = (s: WeatherOverlayState) => {
      container.dataset.weather = s.weather;
      container.dataset.rainAlpha = s.rainFade.toFixed(2);
      container.dataset.fogAlpha = s.fogFade.toFixed(2);
      container.dataset.clearAlpha = s.clearFade.toFixed(2);
    };

    if (reducedMotion) {
      const s = stateRef.current;
      s.weather = weatherRef.current;
      s.rainFade = weatherRef.current === 'rainy' ? 1 : 0;
      s.fogFade = weatherRef.current === 'foggy' ? 1 : 0;
      s.clearFade = weatherRef.current === 'clear' ? 1 : 0;
      syncDataset(s);
      drawWeatherFrame(ctx, cssW, cssH, s);
      return () => {
        window.removeEventListener('resize', syncCanvasSize);
      };
    }

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.max(0.001, Math.min(0.05, (now - lastTs) / 1000));
      lastTs = now;

      const s = stepWeatherOverlayState(
        stateRef.current,
        weatherRef.current,
        dt,
        speedRef.current,
      );
      syncDataset(s);
      drawWeatherFrame(ctx, cssW, cssH, s);
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, []);

  // Redraw immediately when reduced motion is enabled and weather changes
  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;
    s.weather = weather;
    s.rainFade = weather === 'rainy' ? 1 : 0;
    s.fogFade = weather === 'foggy' ? 1 : 0;
    s.clearFade = weather === 'clear' ? 1 : 0;
    container.dataset.weather = s.weather;
    container.dataset.rainAlpha = s.rainFade.toFixed(2);
    container.dataset.fogAlpha = s.fogFade.toFixed(2);
    container.dataset.clearAlpha = s.clearFade.toFixed(2);
    drawWeatherFrame(ctx, Math.max(1, window.innerWidth), Math.max(1, window.innerHeight), s);
  }, [weather]);

  return (
    <div
      ref={containerRef}
      data-testid="hud-weather-overlay"
      data-weather={weather}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="hud-weather-canvas"
        className="block w-full h-full pointer-events-none"
      />
    </div>
  );
};
