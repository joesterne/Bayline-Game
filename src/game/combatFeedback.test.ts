import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildHudDamageNumber,
  computeSpeedLinesIntensity,
  getPhotoFilterCss,
  stepVehicleDrift,
  stepWorldDamageEvents,
} from './combatFeedback';

test('stepVehicleDrift generates tire slip and drift intensity during fast cornering & handbrake', () => {
  let lat = 0;
  let yaw = 0;
  let lastOut = stepVehicleDrift({
    speed: 28,
    topSpeed: 39,
    steer: 1,
    braking: true,
    grip: 1.0,
    lateralVel: lat,
    driftYawOffset: yaw,
    dt: 0.12,
  });
  for (let i = 0; i < 4; i++) {
    lastOut = stepVehicleDrift({
      speed: 28,
      topSpeed: 39,
      steer: 1,
      braking: true,
      grip: 1.0,
      lateralVel: lastOut.lateralVel,
      driftYawOffset: lastOut.driftYawOffset,
      dt: 0.12,
    });
  }
  assert.ok(lastOut.isDrifting, 'car should enter drift state on fast handbrake turn');
  assert.ok(lastOut.driftIntensity > 0.35);
  assert.ok(Math.abs(lastOut.driftYawOffset) > 0.05);
  assert.ok(Math.abs(lastOut.chassisRoll) > 0.02);
});

test('computeSpeedLinesIntensity scales smoothly with driving speed, drift, and sprinting', () => {
  assert.equal(
    computeSpeedLinesIntensity({
      inVehicle: false,
      speed: 0,
      topSpeed: 30,
      driftIntensity: 0,
      isSprinting: false,
    }),
    0,
  );
  assert.ok(
    computeSpeedLinesIntensity({
      inVehicle: false,
      speed: 0,
      topSpeed: 30,
      driftIntensity: 0,
      isSprinting: true,
    }) > 0.2,
  );
  const fastDrive = computeSpeedLinesIntensity({
    inVehicle: true,
    speed: 38,
    topSpeed: 39,
    driftIntensity: 0.5,
    isSprinting: false,
  });
  assert.ok(fastDrive > 0.8);
});

test('floating damage events rise in world space, expire cleanly, and project to viewport %', () => {
  const events = stepWorldDamageEvents(
    [
      {
        id: 1,
        amount: 42,
        worldX: 0,
        worldY: 2,
        worldZ: 0,
        life: 0.75,
        maxLife: 0.75,
        kind: 'knockdown',
        isCrit: true,
      },
    ],
    0.2,
  );
  assert.equal(events.length, 1);
  assert.ok(events[0].worldY > 2);

  const hudNum = buildHudDamageNumber(events[0], 0, 0, 0.2);
  assert.ok(hudNum);
  assert.equal(hudNum.screenX, 50);
  assert.equal(hudNum.screenY, 50);
  assert.equal(hudNum.amount, 42);

  // Behind camera (ndcZ > 1) is culled
  assert.equal(buildHudDamageNumber(events[0], 0, 0, 1.2), null);
});

test('photo filter presets resolve valid CSS filter strings', () => {
  assert.equal(getPhotoFilterCss('clean'), 'none');
  assert.ok(getPhotoFilterCss('noir').includes('grayscale'));
});
