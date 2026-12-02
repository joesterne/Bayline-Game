import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blendWeatherInPlace,
  computeWeatherAmbientAudioProfile,
  createBlendedWeather,
  createInitialWeatherEventTimers,
  getHudWeatherTheme,
  nextWeatherState,
  stepWeatherAmbientEvents,
  WEATHER_PROFILES,
} from './weather';

test('nextWeatherState cycles cleanly clear -> foggy -> rainy -> clear', () => {
  assert.equal(nextWeatherState('clear'), 'foggy');
  assert.equal(nextWeatherState('foggy'), 'rainy');
  assert.equal(nextWeatherState('rainy'), 'clear');
});

test('weather profiles encode distinct environmental lighting and NPC behavior modifiers', () => {
  const { clear, foggy, rainy } = WEATHER_PROFILES;

  // Dense San Francisco fog increases fog density & reduces guard vision most strongly
  assert.ok(foggy.fogDensity > clear.fogDensity * 3, 'foggy must thicken coastal fog significantly');
  assert.ok(foggy.guardVisionMultiplier < clear.guardVisionMultiplier, 'fog reduces guard vision radius');
  assert.ok(foggy.trafficSpeedMultiplier < clear.trafficSpeedMultiplier, 'traffic slows in fog');

  // Rainy storm activates rain intensity, slick wet roads, hurried umbrella pedestrians, and reduced grip
  assert.equal(clear.rainIntensity, 0);
  assert.equal(foggy.rainIntensity, 0);
  assert.equal(rainy.rainIntensity, 1);
  assert.ok(rainy.asphaltRoughness < clear.asphaltRoughness * 0.5, 'rain makes asphalt wet and reflective');
  assert.ok(rainy.sunIntensity < clear.sunIntensity * 0.5, 'rain dims sunlight');
  assert.ok(rainy.pedSpeedMultiplier > clear.pedSpeedMultiplier, 'pedestrians hurry in rain');
  assert.equal(rainy.pedUseUmbrella, true);
  assert.equal(clear.pedUseUmbrella, false);
  assert.ok(rainy.vehicleGripMultiplier < clear.vehicleGripMultiplier, 'wet streets reduce vehicle grip');
});

test('blendWeatherInPlace smoothly converges toward target weather profile', () => {
  const blended = createBlendedWeather('clear');
  for (let i = 0; i < 60; i++) {
    blendWeatherInPlace(blended, 'rainy', 0.05);
  }
  assert.ok(Math.abs(blended.rainIntensity - 1) < 0.01);
  assert.ok(Math.abs(blended.fogDensity - WEATHER_PROFILES.rainy.fogDensity) < 0.0005);
  assert.ok(Math.abs(blended.sunIntensity - WEATHER_PROFILES.rainy.sunIntensity) < 0.02);
  assert.ok(Math.abs(blended.asphaltRoughness - WEATHER_PROFILES.rainy.asphaltRoughness) < 0.02);
  assert.ok(Math.abs(blended.pedSpeedMultiplier - WEATHER_PROFILES.rainy.pedSpeedMultiplier) < 0.02);
});

test('computeWeatherAmbientAudioProfile shifts ambient audio beds across clear, foggy, and rainy states', () => {
  const clear = computeWeatherAmbientAudioProfile('clear', 0, true);
  const foggy = computeWeatherAmbientAudioProfile('foggy', 0, true);
  const rainy = computeWeatherAmbientAudioProfile('rainy', 1, true);
  const inactive = computeWeatherAmbientAudioProfile('rainy', 1, false);

  assert.equal(clear.active, true);
  assert.ok(clear.cityBedGain > foggy.cityBedGain && clear.cityBedGain > rainy.cityBedGain);
  assert.equal(clear.rainBedGain, 0);

  assert.ok(foggy.windBedGain > clear.windBedGain * 3, 'fog emphasizes coastal wind gusts');
  assert.ok(foggy.windBedGain > rainy.windBedGain);
  assert.equal(foggy.rainBedGain, 0);

  assert.equal(rainy.rainBedGain, 1);
  assert.ok(rainy.windBedGain > clear.windBedGain);

  assert.equal(inactive.active, false);
  assert.equal(inactive.cityBedGain, 0);
  assert.equal(inactive.windBedGain, 0);
  assert.equal(inactive.rainBedGain, 0);
});

test('stepWeatherAmbientEvents schedules thunder in rain and wind gusts/foghorns in fog', () => {
  let timers = createInitialWeatherEventTimers();

  // Clear state emits no storm or fog cues
  for (let i = 0; i < 20; i++) {
    const res = stepWeatherAmbientEvents('clear', timers, 1.0, () => 0.5);
    timers = res.nextTimers;
    assert.equal(res.event, null);
  }

  // Transitioning into fog emits wind_gust and foghorn (never thunder)
  const fogEvents: string[] = [];
  for (let i = 0; i < 25; i++) {
    const res = stepWeatherAmbientEvents('foggy', timers, 0.5, () => 0.3);
    timers = res.nextTimers;
    if (res.event) fogEvents.push(res.event);
  }
  assert.ok(fogEvents.includes('wind_gust'), 'foggy weather triggers coastal wind gusts');
  assert.ok(fogEvents.includes('foghorn'), 'foggy weather triggers distant bay foghorn');
  assert.ok(!fogEvents.includes('thunder'), 'foggy weather does not trigger thunder');

  // Transitioning into rain emits distant thunder and wind gusts (never foghorn)
  const rainEvents: string[] = [];
  for (let i = 0; i < 30; i++) {
    const res = stepWeatherAmbientEvents('rainy', timers, 0.5, () => 0.3);
    timers = res.nextTimers;
    if (res.event) rainEvents.push(res.event);
  }
  assert.ok(rainEvents.includes('thunder'), 'rainy weather triggers distant thunder');
  assert.ok(rainEvents.includes('wind_gust'), 'rainy weather triggers occasional wind gusts');
  assert.ok(!rainEvents.includes('foghorn'), 'rainy weather does not trigger foghorn');
});

test('getHudWeatherTheme returns distinct visual palettes and overlays for clear, foggy, and rainy', () => {
  const clear = getHudWeatherTheme('clear');
  const foggy = getHudWeatherTheme('foggy');
  const rainy = getHudWeatherTheme('rainy');

  assert.equal(clear.state, 'clear');
  assert.equal(clear.hasFogDrift, false);
  assert.equal(clear.hasRainStreaks, false);

  assert.equal(foggy.state, 'foggy');
  assert.equal(foggy.hasFogDrift, true);
  assert.equal(foggy.hasRainStreaks, false);

  assert.equal(rainy.state, 'rainy');
  assert.equal(rainy.hasFogDrift, false);
  assert.equal(rainy.hasRainStreaks, true);

  assert.notEqual(clear.panelBg, foggy.panelBg);
  assert.notEqual(foggy.panelBg, rainy.panelBg);
  assert.notEqual(clear.panelBorder, rainy.panelBorder);
  assert.notEqual(clear.vignetteGradient, foggy.vignetteGradient);
  assert.notEqual(foggy.vignetteGradient, rainy.vignetteGradient);
});

