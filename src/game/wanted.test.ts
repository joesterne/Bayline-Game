import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWantedCrime,
  computePoliceSirenProfile,
  computeWantedPostFxState,
  getWantedTier,
  getWantedVisualState,
  heatToWantedLevel,
  tickWantedDecay,
} from './wanted';
import {
  applyCrimeHeat,
  createInitialEconomyState,
  stealCorporateSecret,
} from './economy';

test('heatToWantedLevel maps heat 0..100 cleanly across 0..5 stars', () => {
  assert.equal(heatToWantedLevel(0), 0);
  assert.equal(heatToWantedLevel(1), 1);
  assert.equal(heatToWantedLevel(20), 1);
  assert.equal(heatToWantedLevel(21), 2);
  assert.equal(heatToWantedLevel(45), 3);
  assert.equal(heatToWantedLevel(75), 4);
  assert.equal(heatToWantedLevel(95), 5);
  assert.equal(heatToWantedLevel(140), 5);
});

test('stealing secrets and neutralizing guards escalate Wanted Level and police dispatch count', () => {
  let state = createInitialEconomyState();
  assert.equal(state.wantedLevel, 0);
  assert.equal(getWantedTier(0).targetOfficers, 0);

  // Neutralizing a guard raises wanted level from 0 -> 2 stars (22 heat)
  const afterGuard = applyCrimeHeat(state, 'neutralize_guard');
  assert.ok(afterGuard.wantedLevel >= 1);
  assert.equal(afterGuard.escalated, true);
  assert.ok(getWantedTier(afterGuard.wantedLevel).targetOfficers >= 2);
  assert.ok(getWantedTier(afterGuard.wantedLevel).targetCruisers >= 1);

  // Stealing a high-security secret escalates wanted further
  const afterSteal = stealCorporateSecret(afterGuard.state, 'aether', 0);
  assert.ok(afterSteal.state.wantedLevel > afterGuard.wantedLevel);
  assert.ok(
    getWantedTier(afterSteal.state.wantedLevel).targetOfficers >
      getWantedTier(afterGuard.wantedLevel).targetOfficers,
  );
  assert.ok(
    getWantedTier(afterSteal.state.wantedLevel).chaseSpeedMult >
      getWantedTier(1).chaseSpeedMult,
  );
});

test('tickWantedDecay pauses during active close pursuit and clears when evading', () => {
  const start = applyWantedCrime(0, 0, 'neutralize_guard');
  assert.ok(start.wantedLevel >= 1);

  // While pursued closely, heat does not decay
  const pursued = tickWantedDecay(start.wantedHeat, start.wantedLevel, 5.0, true);
  assert.equal(pursued.wantedHeat, start.wantedHeat);
  assert.equal(pursued.wantedLevel, start.wantedLevel);
  assert.equal(pursued.cleared, false);

  // Once evaded, heat cools steadily down to 0
  let heat = pursued.wantedHeat;
  let level = pursued.wantedLevel;
  let cleared = false;
  for (let i = 0; i < 30; i++) {
    const step = tickWantedDecay(heat, level, 0.5, false);
    heat = step.wantedHeat;
    level = step.wantedLevel;
    if (step.cleared) cleared = true;
  }
  assert.equal(heat, 0);
  assert.equal(level, 0);
  assert.equal(cleared, true);
});

test('getWantedVisualState scales chase intensity, star palette, flash cadence, and heat percentage', () => {
  const clear = getWantedVisualState(0, 0, 0);
  assert.equal(clear.level, 0);
  assert.equal(clear.intensity, 'clear');
  assert.equal(clear.flashIntervalMs, 0);
  assert.equal(clear.isChased, false);

  const pursuit = getWantedVisualState(2, 30, 4);
  assert.equal(pursuit.level, 2);
  assert.equal(pursuit.intensity, 'pursuit');
  assert.equal(pursuit.tierLabel, 'Active Pursuit');
  assert.equal(pursuit.heatPercent, 30);
  assert.equal(pursuit.isChased, true);

  const tactical = getWantedVisualState(4, 72, 6);
  assert.equal(tactical.intensity, 'tactical');
  assert.ok(tactical.flashIntervalMs < pursuit.flashIntervalMs);

  const lockdown = getWantedVisualState(5, 100, 8);
  assert.equal(lockdown.intensity, 'lockdown');
  assert.equal(lockdown.tierLabel, 'SFPD Lockdown');
  assert.ok(lockdown.flashIntervalMs < tactical.flashIntervalMs);
  assert.notEqual(lockdown.starFill, pursuit.starFill);
});

test('computePoliceSirenProfile ramps intensity with wanted level and fades cleanly when evading', () => {
  const silent = computePoliceSirenProfile({
    wantedLevel: 0,
    wantedHeat: 0,
    nearestPoliceDist: 20,
    isPursuedClose: false,
    isActive: true,
  });
  assert.equal(silent.active, false);
  assert.equal(silent.gain, 0);

  const lowPursuit = computePoliceSirenProfile({
    wantedLevel: 1,
    wantedHeat: 18,
    nearestPoliceDist: 16,
    isPursuedClose: true,
    isActive: true,
  });
  const highLockdown = computePoliceSirenProfile({
    wantedLevel: 5,
    wantedHeat: 100,
    nearestPoliceDist: 14,
    isPursuedClose: true,
    isActive: true,
  });
  assert.equal(lowPursuit.active, true);
  assert.ok(highLockdown.gain > lowPursuit.gain);
  assert.ok(highLockdown.sweepHz > lowPursuit.sweepHz);
  assert.ok(highLockdown.filterCutoffHz > lowPursuit.filterCutoffHz);

  // Evading further away with cooling heat lowers both volume and filter brightness
  const evading = computePoliceSirenProfile({
    wantedLevel: 2,
    wantedHeat: 24,
    nearestPoliceDist: 65,
    isPursuedClose: false,
    isActive: true,
  });
  const closeChase = computePoliceSirenProfile({
    wantedLevel: 2,
    wantedHeat: 32,
    nearestPoliceDist: 15,
    isPursuedClose: true,
    isActive: true,
  });
  assert.ok(evading.gain < closeChase.gain);
  assert.ok(evading.filterCutoffHz < closeChase.filterCutoffHz);
  assert.ok(evading.fadeTimeSec > closeChase.fadeTimeSec);

  // Paused / inactive game silences siren immediately
  const paused = computePoliceSirenProfile({
    wantedLevel: 5,
    wantedHeat: 100,
    nearestPoliceDist: 10,
    isPursuedClose: true,
    isActive: false,
  });
  assert.equal(paused.active, false);
  assert.equal(paused.gain, 0);
});

test('computeWantedPostFxState activates at Wanted 3+ and intensifies with nearby police units', () => {
  // Inactive below 3 stars even with nearby units
  for (const level of [0, 1, 2]) {
    const off = computeWantedPostFxState({
      wantedLevel: level,
      nearbyPoliceCount: 4,
      nearestPoliceDist: 10,
      isActive: true,
    });
    assert.equal(off.active, false);
    assert.equal(off.targetIntensity, 0);
    assert.equal(off.vignetteStrength, 0);
    assert.equal(off.flickerAmplitude, 0);
  }

  // Inactive when paused or in modal overlay
  const inactiveOverlay = computeWantedPostFxState({
    wantedLevel: 5,
    nearbyPoliceCount: 6,
    nearestPoliceDist: 8,
    isActive: false,
  });
  assert.equal(inactiveOverlay.active, false);
  assert.equal(inactiveOverlay.targetIntensity, 0);

  // Subtle activation at ★3 with no close units
  const star3Alone = computeWantedPostFxState({
    wantedLevel: 3,
    nearbyPoliceCount: 0,
    nearestPoliceDist: 80,
    isActive: true,
  });
  assert.equal(star3Alone.active, true);
  assert.ok(star3Alone.targetIntensity > 0.25 && star3Alone.targetIntensity < 0.45);
  assert.ok(star3Alone.vignetteStrength > 0.3);
  assert.ok(star3Alone.flickerAmplitude > 0);

  // Intensifies as more police units converge nearby
  const star3Surrounded = computeWantedPostFxState({
    wantedLevel: 3,
    nearbyPoliceCount: 4,
    nearestPoliceDist: 14,
    isActive: true,
  });
  assert.ok(star3Surrounded.targetIntensity > star3Alone.targetIntensity);
  assert.ok(star3Surrounded.vignetteStrength > star3Alone.vignetteStrength);
  assert.ok(star3Surrounded.flickerAmplitude > star3Alone.flickerAmplitude);
  assert.ok(star3Surrounded.flickerRateHz > star3Alone.flickerRateHz);

  // Peaks smoothly at ★5 lockdown surrounded by tactical units
  const star5Lockdown = computeWantedPostFxState({
    wantedLevel: 5,
    nearbyPoliceCount: 6,
    nearestPoliceDist: 10,
    isActive: true,
  });
  assert.ok(star5Lockdown.targetIntensity > star3Surrounded.targetIntensity);
  assert.ok(star5Lockdown.targetIntensity <= 1);
  assert.ok(star5Lockdown.flickerRateHz > star3Surrounded.flickerRateHz);
});
