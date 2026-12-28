export type TouchControlMode = 'on_foot' | 'driving' | 'drone' | 'photo';

export type TouchUiPreference = 'auto' | 'on' | 'off';

export interface TouchInputState {
  moveX: number; // -1 (left) to +1 (right)
  moveY: number; // -1 (back) to +1 (forward)
  autoSprint: boolean;
  sprintHeld: boolean;
  fireHeld: boolean;
  gasHeld: boolean;
  reverseHeld: boolean;
  steerLeftHeld: boolean;
  steerRightHeld: boolean;
  brakeHeld: boolean;
  ascendHeld: boolean;
  descendHeld: boolean;
}

export interface JoystickVectorResult {
  x: number;
  y: number;
  magnitude: number;
  knobX: number;
  knobY: number;
  autoSprint: boolean;
}

export interface TouchCapabilities {
  hasCoarsePointer: boolean;
  maxTouchPoints: number;
  viewportWidth: number;
  preference: TouchUiPreference;
}

export const TOUCH_PREF_STORAGE_KEY = 'bayline_sf_touch_ui';

export function createDefaultTouchInput(): TouchInputState {
  return {
    moveX: 0,
    moveY: 0,
    autoSprint: false,
    sprintHeld: false,
    fireHeld: false,
    gasHeld: false,
    reverseHeld: false,
    steerLeftHeld: false,
    steerRightHeld: false,
    brakeHeld: false,
    ascendHeld: false,
    descendHeld: false,
  };
}

/**
 * Resolves which touch control layout should be displayed for the active gameplay state.
 */
export function resolveTouchControlMode(params: {
  inVehicle: boolean;
  droneActive: boolean;
  photoActive: boolean;
}): TouchControlMode {
  if (params.photoActive) return 'photo';
  if (params.droneActive) return 'drone';
  if (params.inVehicle) return 'driving';
  return 'on_foot';
}

/**
 * Pure virtual-joystick math: clamps pointer delta to circular pad radius,
 * applies deadzone smoothing, and computes normalized analog axes + auto-sprint.
 * Screen Y down (+dy) maps to backward (-y); screen Y up (-dy) maps to forward (+y).
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
  autoSprintThreshold = 0.88,
): JoystickVectorResult {
  const safeRadius = Math.max(1, maxRadius);
  const rawDist = Math.hypot(dx, dy);
  if (rawDist <= 0.0001) {
    return { x: 0, y: 0, magnitude: 0, knobX: 0, knobY: 0, autoSprint: false };
  }

  const clampedDist = Math.min(rawDist, safeRadius);
  const scale = clampedDist / rawDist;
  const knobX = dx * scale;
  const knobY = dy * scale;
  const rawNorm = clampedDist / safeRadius;

  if (rawNorm <= deadzone) {
    return {
      x: 0,
      y: 0,
      magnitude: 0,
      knobX,
      knobY,
      autoSprint: false,
    };
  }

  const rescaledMag = Math.min(1, (rawNorm - deadzone) / Math.max(0.001, 1 - deadzone));
  const dirX = dx / rawDist;
  const dirY = -dy / rawDist; // Invert screen Y so pushing thumb up moves forward (+1)

  return {
    x: dirX * rescaledMag,
    y: dirY * rescaledMag,
    magnitude: rescaledMag,
    knobX,
    knobY,
    autoSprint: rawNorm >= autoSprintThreshold,
  };
}

/**
 * Converts a touch drag delta (CSS pixels) into yaw/pitch camera increments
 * while clamping single-frame multi-touch handoff spikes.
 */
export function computeCameraLookDelta(
  dx: number,
  dy: number,
  yawSensitivity = 0.0062,
  pitchSensitivity = 0.0046,
  maxStepPx = 90,
): { dYaw: number; dPitch: number } {
  const clampedDx = Math.max(-maxStepPx, Math.min(maxStepPx, dx));
  const clampedDy = Math.max(-maxStepPx, Math.min(maxStepPx, dy));
  return {
    dYaw: -clampedDx * yawSensitivity,
    dPitch: clampedDy * pitchSensitivity,
  };
}

/**
 * Determines whether Touch Controls UI should be enabled based on stored user preference
 * and device touch/viewport capabilities.
 */
export function detectDefaultTouchUiEnabled(caps: TouchCapabilities): boolean {
  if (caps.preference === 'on') return true;
  if (caps.preference === 'off') return false;
  return caps.hasCoarsePointer || caps.maxTouchPoints > 0 || caps.viewportWidth <= 820;
}

export function readStoredTouchPreference(): TouchUiPreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(TOUCH_PREF_STORAGE_KEY);
    if (raw === 'on' || raw === 'off' || raw === 'auto') return raw;
  } catch {
    // Ignore storage access restrictions in sandboxed iframes
  }
  return 'auto';
}

export function writeStoredTouchPreference(pref: TouchUiPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOUCH_PREF_STORAGE_KEY, pref);
  } catch {
    // Ignore storage access restrictions
  }
}
