import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeWeatherVignetteSpec,
  createWeatherOverlayState,
  stepWeatherOverlayState,
} from './weatherOverlay';

test('createWeatherOverlayState seeds deterministic rain, fog, and sun mote particles', () => {
  const clearState = createWeatherOverlayState('clear');
  assert.equal(clearState.weather, 'clear');
  assert.equal(clearState.clearFade, 1);
  assert.equal(clearState.fogFade, 0);
  assert.equal(clearState.rainFade, 0);
  assert.ok(clearState.rainParticles.length >= 60);
  assert.ok(clearState.rainDroplets.length >= 12);
  assert.ok(clearState.fogBanks.length >= 10);
  assert.ok(clearState.sunMotes.length >= 12);

  for (const d of clearState.rainDroplets) {
    const inMargin = d.x <= 0.18 || d.x >= 0.82 || d.y <= 0.19 || d.y >= 0.81;
    assert.ok(inMargin, 'lens rain droplets stay within outer perimeter margins');
  }
});

test('stepWeatherOverlayState crossfades fades and animates rain, fog banks, and clear motes', () => {
  const state = createWeatherOverlayState('clear');

  // Transition into foggy: fogFade ramps up, clearFade ramps down, fog banks drift horizontally
  const firstFogX = state.fogBanks[0].x;
  for (let i = 0; i < 40; i++) {
    stepWeatherOverlayState(state, 'foggy', 0.05, 0, () => 0.5);
  }
  assert.ok(state.fogFade > 0.9, 'fogFade reaches target smoothly');
  assert.ok(state.clearFade < 0.05, 'clearFade fades out cleanly');
  assert.notEqual(state.fogBanks[0].x, firstFogX);

  const fogVig = computeWeatherVignetteSpec(state);
  assert.ok(fogVig.fogVignetteAlpha > 0.45);
  assert.ok(fogVig.rainVignetteAlpha < 0.02);

  // Transition into rainy: rainParticles fall diagonally with crosswind and wrap seamlessly
  const startY = state.rainParticles[0].y;
  for (let i = 0; i < 40; i++) {
    stepWeatherOverlayState(state, 'rainy', 0.04, 0.5, () => 0.4);
  }
  assert.ok(state.rainFade > 0.9, 'rainFade reaches target smoothly');
  assert.ok(state.fogFade < 0.05, 'fogFade fades out cleanly');
  assert.notEqual(state.rainParticles[0].y, startY);

  const rainVig = computeWeatherVignetteSpec(state);
  assert.ok(rainVig.rainVignetteAlpha > 0.45);
  assert.ok(rainVig.fogVignetteAlpha < 0.02);

  for (const p of state.rainParticles) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(p.y >= -0.15 && p.y <= 1.15);
  }
});
