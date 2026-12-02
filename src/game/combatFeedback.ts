import { FloatingDamageNumber, HitMarkerKind, PhotoFilterPreset, PhotoModeSettings } from './types';

export interface DriftStepInput {
  speed: number;
  topSpeed: number;
  steer: number;
  braking: boolean;
  grip: number;
  lateralVel: number;
  driftYawOffset: number;
  dt: number;
}

export interface DriftStepOutput {
  lateralVel: number;
  driftYawOffset: number;
  driftIntensity: number; // 0..1
  isDrifting: boolean;
  chassisRoll: number;
  chassisPitch: number;
}

/**
 * Computes snappy lateral tire slip, drift yaw kick, and chassis weight transfer
 * when cornering fast or tapping the handbrake (Space).
 */
export function stepVehicleDrift(input: DriftStepInput): DriftStepOutput {
  const speedAbs = Math.abs(input.speed);
  const speedRatio = Math.min(1, speedAbs / Math.max(8, input.topSpeed));
  const gripFactor = Math.max(0.45, Math.min(1.2, input.grip));

  // Cornering lateral demand grows sharply with speed and handbrake engagement
  const turnDemand = input.steer * speedRatio * (input.braking ? 15.5 : 8.2);
  const lateralGripDecay = input.braking ? 3.2 : 6.4 * gripFactor;

  let nextLat = input.lateralVel + turnDemand * input.dt;
  nextLat *= Math.max(0, 1 - lateralGripDecay * input.dt);
  nextLat = Math.max(-14, Math.min(14, nextLat));

  const targetYawOffset =
    speedAbs > 5.5 ? Math.max(-0.46, Math.min(0.46, -nextLat * 0.038)) : 0;
  const yawDamp = 1 - Math.exp(-11 * input.dt);
  const nextDriftYaw = input.driftYawOffset + (targetYawOffset - input.driftYawOffset) * yawDamp;

  const slipAbs = Math.abs(nextLat);
  const handbrakeSlide = input.braking && speedAbs > 8.5 ? 0.65 : 0;
  const rawIntensity = Math.max(handbrakeSlide, (slipAbs - 2.1) / 6.5) * Math.min(1, speedAbs / 10);
  const driftIntensity = Math.max(0, Math.min(1, rawIntensity));
  const isDrifting = driftIntensity > 0.24 && speedAbs > 6.5;

  const chassisRoll =
    Math.max(-0.14, Math.min(0.14, input.steer * speedRatio * 0.095 + nextLat * 0.005));
  const chassisPitch = input.braking && speedAbs > 4 ? -0.042 : speedRatio * 0.025;

  return {
    lateralVel: nextLat,
    driftYawOffset: nextDriftYaw,
    driftIntensity,
    isDrifting,
    chassisRoll,
    chassisPitch,
  };
}

/**
 * Computes radial speed-line intensity (0..1) from driving velocity, drift intensity, or sprinting.
 */
export function computeSpeedLinesIntensity(params: {
  inVehicle: boolean;
  speed: number;
  topSpeed: number;
  driftIntensity: number;
  isSprinting: boolean;
}): number {
  if (params.inVehicle) {
    const absSpd = Math.abs(params.speed);
    const threshold = Math.max(14, params.topSpeed * 0.56);
    const speedPortion =
      absSpd <= threshold
        ? 0
        : Math.min(1, (absSpd - threshold) / Math.max(6, params.topSpeed - threshold));
    return Math.max(0, Math.min(1, speedPortion * 0.85 + params.driftIntensity * 0.28));
  }
  return params.isSprinting ? 0.28 : 0;
}

export interface WorldDamageEvent {
  id: number;
  amount: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  life: number;
  maxLife: number;
  kind: HitMarkerKind;
  isCrit: boolean;
}

/**
 * Steps world-space rising damage popups and filters expired entries.
 */
export function stepWorldDamageEvents(events: WorldDamageEvent[], dt: number): WorldDamageEvent[] {
  if (events.length === 0) return events;
  const kept: WorldDamageEvent[] = [];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const nextLife = ev.life - dt;
    if (nextLife <= 0) continue;
    kept.push({
      ...ev,
      life: nextLife,
      worldY: ev.worldY + dt * 1.45,
    });
  }
  return kept;
}

export function buildHudDamageNumber(
  ev: WorldDamageEvent,
  ndcX: number,
  ndcY: number,
  ndcZ: number,
): FloatingDamageNumber | null {
  if (ndcZ > 1 || ndcZ < -1) return null;
  const screenX = (ndcX * 0.5 + 0.5) * 100;
  const screenY = (-ndcY * 0.5 + 0.5) * 100;
  if (screenX < -5 || screenX > 105 || screenY < -5 || screenY > 105) return null;
  return {
    id: ev.id,
    amount: Math.round(ev.amount),
    screenX,
    screenY,
    life: ev.life,
    maxLife: ev.maxLife,
    kind: ev.kind,
    isCrit: ev.isCrit,
  };
}

export const DEFAULT_PHOTO_MODE: PhotoModeSettings = {
  active: false,
  fov: 54,
  rollDeg: 0,
  filter: 'clean',
  hideHud: false,
};

export const PHOTO_FILTER_PRESETS: ReadonlyArray<{
  id: PhotoFilterPreset;
  label: string;
  cssFilter: string;
}> = [
  { id: 'clean', label: 'Clean SF', cssFilter: 'none' },
  { id: 'cinema', label: 'Golden Cinema', cssFilter: 'contrast(1.12) saturate(1.18) sepia(0.14)' },
  { id: 'noir', label: 'Market Noir', cssFilter: 'grayscale(1) contrast(1.25) brightness(0.95)' },
  { id: 'chrome', label: 'Bay Chrome', cssFilter: 'contrast(1.16) saturate(1.32) hue-rotate(-6deg)' },
];

export function getPhotoFilterCss(filter: PhotoFilterPreset): string {
  return PHOTO_FILTER_PRESETS.find((p) => p.id === filter)?.cssFilter ?? 'none';
}
