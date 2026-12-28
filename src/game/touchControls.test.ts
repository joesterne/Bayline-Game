import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCameraLookDelta,
  computeJoystickVector,
  createDefaultTouchInput,
  detectDefaultTouchUiEnabled,
  resolveTouchControlMode,
} from './touchControls';

test('computeJoystickVector suppresses micro jitter inside deadzone and clamps diagonals to unit circle', () => {
  const idle = computeJoystickVector(0, 0, 50);
  assert.equal(idle.x, 0);
  assert.equal(idle.y, 0);
  assert.equal(idle.autoSprint, false);

  const tiny = computeJoystickVector(3, -3, 50, 0.14);
  assert.equal(tiny.x, 0);
  assert.equal(tiny.y, 0);
  assert.equal(tiny.magnitude, 0);

  // Drag straight up (negative screen dy) -> forward (+1 y) + autoSprint
  const fullUp = computeJoystickVector(0, -80, 50);
  assert.equal(Math.round(fullUp.x * 1000) / 1000, 0);
  assert.equal(Math.round(fullUp.y * 1000) / 1000, 1);
  assert.equal(Math.round(fullUp.knobY), -50);
  assert.equal(fullUp.autoSprint, true);

  // Diagonal beyond radius clamps cleanly to maxRadius and magnitude 1
  const diag = computeJoystickVector(70, -70, 50);
  assert.ok(Math.abs(Math.hypot(diag.knobX, diag.knobY) - 50) < 0.01);
  assert.ok(Math.abs(diag.magnitude - 1) < 0.01);
  assert.ok(diag.x > 0.7 && diag.y > 0.7);
});

test('computeJoystickVector distinguishes walk speed from outer auto-sprint ring', () => {
  const halfWalk = computeJoystickVector(0, -28, 50, 0.14, 0.88);
  assert.ok(halfWalk.y > 0.4 && halfWalk.y < 0.7);
  assert.equal(halfWalk.autoSprint, false);

  const outerSprint = computeJoystickVector(0, -46, 50, 0.14, 0.88);
  assert.ok(outerSprint.y > 0.85);
  assert.equal(outerSprint.autoSprint, true);
});

test('computeCameraLookDelta scales drag input and clamps multi-touch spikes', () => {
  const normal = computeCameraLookDelta(20, -10);
  assert.ok(normal.dYaw < 0);
  assert.ok(normal.dPitch < 0);

  const spike = computeCameraLookDelta(500, -400, 0.006, 0.005, 80);
  assert.equal(Math.round(spike.dYaw * 10000) / 10000, -0.48);
  assert.equal(Math.round(spike.dPitch * 10000) / 10000, -0.4);
});

test('resolveTouchControlMode prioritizes photo, drone, driving, then on_foot', () => {
  assert.equal(resolveTouchControlMode({ inVehicle: false, droneActive: false, photoActive: false }), 'on_foot');
  assert.equal(resolveTouchControlMode({ inVehicle: true, droneActive: false, photoActive: false }), 'driving');
  assert.equal(resolveTouchControlMode({ inVehicle: true, droneActive: true, photoActive: false }), 'drone');
  assert.equal(resolveTouchControlMode({ inVehicle: false, droneActive: true, photoActive: true }), 'photo');
});

test('detectDefaultTouchUiEnabled respects explicit user toggle and auto-detects mobile/touch devices', () => {
  assert.equal(
    detectDefaultTouchUiEnabled({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      viewportWidth: 1440,
      preference: 'auto',
    }),
    false,
  );
  assert.equal(
    detectDefaultTouchUiEnabled({
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      viewportWidth: 1024,
      preference: 'auto',
    }),
    true,
  );
  assert.equal(
    detectDefaultTouchUiEnabled({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      viewportWidth: 390,
      preference: 'auto',
    }),
    true,
  );
  assert.equal(
    detectDefaultTouchUiEnabled({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      viewportWidth: 1440,
      preference: 'on',
    }),
    true,
  );
  assert.equal(
    detectDefaultTouchUiEnabled({
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      viewportWidth: 390,
      preference: 'off',
    }),
    false,
  );

  const defaults = createDefaultTouchInput();
  assert.equal(defaults.moveX, 0);
  assert.equal(defaults.fireHeld, false);
});
