import { GuardArchetype, HitMarkerKind, WeaponId } from './types';

export type CombatPosture = 'standing' | 'staggered' | 'knocked_down' | 'getting_up';

export type CombatTargetKind =
  | 'civilian'
  | 'police'
  | 'heavy_swat'
  | GuardArchetype;

export interface CombatPhysicsState {
  vx: number;
  vy: number;
  vz: number;
  airY: number;
  posture: CombatPosture;
  postureTimer: number;
  bodyPitch: number;
  bodyRoll: number;
  pitchVel: number;
  rollVel: number;
  poiseDamage: number;
}

export interface WeaponForceProfile {
  horizontalImpulse: number;
  upwardImpulse: number;
  poiseImpact: number;
  pitchKick: number; // rad/s backward pitch snap
  rollKick: number; // rad/s lateral tumble
  knockdownDuration: number;
  staggerDuration: number;
}

export interface TargetPhysicsProfile {
  mass: number;
  poiseThreshold: number;
  getUpDuration: number;
}

export const COMBAT_GRAVITY = 22.0;
const GROUND_BOUNCE_RESTITUTION = 0.22;
const POISE_RECOVERY_PER_SEC = 14.0;

export const WEAPON_FORCE_PROFILES: Record<WeaponId, WeaponForceProfile> = {
  fists: {
    horizontalImpulse: 12.8,
    upwardImpulse: 3.4,
    poiseImpact: 64,
    pitchKick: -5.8,
    rollKick: 2.4,
    knockdownDuration: 1.85,
    staggerDuration: 0.34,
  },
  taser: {
    horizontalImpulse: 6.8,
    upwardImpulse: 1.9,
    poiseImpact: 72,
    pitchKick: -4.4,
    rollKick: 3.1,
    knockdownDuration: 2.1,
    staggerDuration: 0.42,
  },
  pistol: {
    horizontalImpulse: 9.6,
    upwardImpulse: 2.1,
    poiseImpact: 42,
    pitchKick: -4.5,
    rollKick: 1.8,
    knockdownDuration: 1.65,
    staggerDuration: 0.28,
  },
  carbine: {
    horizontalImpulse: 7.8,
    upwardImpulse: 1.5,
    poiseImpact: 32,
    pitchKick: -3.4,
    rollKick: 1.5,
    knockdownDuration: 1.55,
    staggerDuration: 0.24,
  },
  emp: {
    horizontalImpulse: 18.6,
    upwardImpulse: 5.9,
    poiseImpact: 135,
    pitchKick: -8.6,
    rollKick: 3.8,
    knockdownDuration: 2.5,
    staggerDuration: 0.5,
  },
};

export function getTargetPhysicsProfile(kind: CombatTargetKind): TargetPhysicsProfile {
  switch (kind) {
    case 'civilian':
      return { mass: 0.78, poiseThreshold: 34, getUpDuration: 0.65 };
    case 'juggernaut':
    case 'heavy_swat':
      return { mass: 1.45, poiseThreshold: 95, getUpDuration: 0.75 };
    case 'marksman':
      return { mass: 0.92, poiseThreshold: 52, getUpDuration: 0.55 };
    case 'enforcer':
    case 'police':
    default:
      return { mass: 1.0, poiseThreshold: 60, getUpDuration: 0.58 };
  }
}

export function createCombatPhysicsState(): CombatPhysicsState {
  return {
    vx: 0,
    vy: 0,
    vz: 0,
    airY: 0,
    posture: 'standing',
    postureTimer: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    pitchVel: 0,
    rollVel: 0,
    poiseDamage: 0,
  };
}

export function resetCombatPhysicsState(state: CombatPhysicsState): void {
  state.vx = 0;
  state.vy = 0;
  state.vz = 0;
  state.airY = 0;
  state.posture = 'standing';
  state.postureTimer = 0;
  state.bodyPitch = 0;
  state.bodyRoll = 0;
  state.pitchVel = 0;
  state.rollVel = 0;
  state.poiseDamage = 0;
}

export interface CombatImpactResult {
  knockedDown: boolean;
  hitKind: HitMarkerKind;
}

/**
 * Applies physical knockback impulse, upward launch velocity, poise damage,
 * and stagger/knockdown state transitions to an NPC hit by melee or gunfire.
 */
export function applyCombatImpact(
  physics: CombatPhysicsState,
  weaponId: WeaponId,
  dirX: number,
  dirZ: number,
  targetKind: CombatTargetKind,
  isKill: boolean,
  lateralSign: 1 | -1 = 1,
): CombatImpactResult {
  const len = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / len;
  const nz = dirZ / len;

  const force = WEAPON_FORCE_PROFILES[weaponId];
  const target = getTargetPhysicsProfile(targetKind);
  const invMass = 1 / target.mass;
  const killBoost = isKill ? 1.28 : 1.0;

  physics.vx += nx * force.horizontalImpulse * invMass * killBoost;
  physics.vz += nz * force.horizontalImpulse * invMass * killBoost;
  physics.poiseDamage += force.poiseImpact;

  const alreadyDown = physics.posture === 'knocked_down';
  const triggersKnockdown = isKill || alreadyDown || physics.poiseDamage >= target.poiseThreshold;

  if (triggersKnockdown) {
    const launchBoost = isKill ? 1.22 : 1.0;
    physics.vy = Math.max(physics.vy, force.upwardImpulse * invMass * launchBoost);
    physics.pitchVel = Math.min(physics.pitchVel, force.pitchKick * invMass);
    physics.rollVel += force.rollKick * invMass * lateralSign;
    physics.posture = 'knocked_down';
    physics.postureTimer = Math.max(physics.postureTimer, force.knockdownDuration);
    physics.poiseDamage = target.poiseThreshold;
  } else {
    // Crisp knockback stagger without full knockdown
    physics.vy = Math.max(physics.vy, force.upwardImpulse * 0.35 * invMass);
    physics.pitchVel += force.pitchKick * 0.55 * invMass;
    physics.rollVel += force.rollKick * 0.45 * invMass * lateralSign;
    physics.posture = 'staggered';
    physics.postureTimer = Math.max(physics.postureTimer, force.staggerDuration);
  }

  const hitKind: HitMarkerKind = isKill
    ? 'kill'
    : triggersKnockdown
      ? 'knockdown'
      : 'hit';

  return {
    knockedDown: triggersKnockdown,
    hitKind,
  };
}

export interface StepPhysicsOutput {
  x: number;
  z: number;
  isImmobile: boolean;
}

/**
 * Advances NPC knockback translation, ballistic air arc + ground bounce,
 * collision deflection, and knockdown / recovery posture kinematics.
 */
export function stepCombatPhysics(
  physics: CombatPhysicsState,
  x: number,
  z: number,
  dt: number,
  isKo: boolean,
  targetKind: CombatTargetKind,
  resolveCollision?: (nextX: number, nextZ: number) => { x: number; z: number; collided: boolean },
): StepPhysicsOutput {
  const clampedDt = Math.min(dt, 0.05);
  const target = getTargetPhysicsProfile(targetKind);

  // Horizontal displacement + wall deflection
  let nextX = x + physics.vx * clampedDt;
  let nextZ = z + physics.vz * clampedDt;

  if (resolveCollision && (Math.abs(physics.vx) > 0.01 || Math.abs(physics.vz) > 0.01)) {
    const col = resolveCollision(nextX, nextZ);
    if (col.collided) {
      // Dampen & rebound slightly off building walls
      physics.vx *= -0.35;
      physics.vz *= -0.35;
      nextX = col.x;
      nextZ = col.z;
    }
  }

  // Vertical ballistic arc + ground bounce
  if (physics.airY > 0 || physics.vy > 0) {
    physics.vy -= COMBAT_GRAVITY * clampedDt;
    physics.airY += physics.vy * clampedDt;
    if (physics.airY <= 0) {
      physics.airY = 0;
      if (physics.vy < -2.4) {
        physics.vy = -physics.vy * GROUND_BOUNCE_RESTITUTION;
      } else {
        physics.vy = 0;
      }
    }
  }

  // Horizontal friction (lower in air, slide on pavement when knocked down, higher upright)
  const frictionRate =
    physics.airY > 0.02
      ? 1.4
      : physics.posture === 'knocked_down' || isKo
        ? 4.4
        : 7.6;
  const damp = Math.exp(-frictionRate * clampedDt);
  physics.vx *= damp;
  physics.vz *= damp;
  if (Math.hypot(physics.vx, physics.vz) < 0.04) {
    physics.vx = 0;
    physics.vz = 0;
  }

  // Posture & body pitch/roll kinematics
  if (isKo) {
    physics.posture = 'knocked_down';
    const targetPitch = -Math.PI * 0.48;
    physics.bodyPitch += physics.pitchVel * clampedDt;
    physics.pitchVel *= Math.exp(-6.5 * clampedDt);
    physics.bodyPitch += (targetPitch - physics.bodyPitch) * (1 - Math.exp(-9.5 * clampedDt));
    physics.bodyPitch = Math.max(-Math.PI * 0.52, Math.min(0.25, physics.bodyPitch));

    physics.bodyRoll += physics.rollVel * clampedDt;
    physics.rollVel *= Math.exp(-6.0 * clampedDt);
    physics.bodyRoll = Math.max(-0.45, Math.min(0.45, physics.bodyRoll));
  } else if (physics.posture === 'knocked_down') {
    const targetPitch = -Math.PI * 0.47;
    physics.bodyPitch += physics.pitchVel * clampedDt;
    physics.pitchVel *= Math.exp(-6.0 * clampedDt);
    physics.bodyPitch += (targetPitch - physics.bodyPitch) * (1 - Math.exp(-10.0 * clampedDt));
    physics.bodyPitch = Math.max(-Math.PI * 0.52, Math.min(0.25, physics.bodyPitch));

    physics.bodyRoll += physics.rollVel * clampedDt;
    physics.rollVel *= Math.exp(-6.0 * clampedDt);
    physics.bodyRoll = Math.max(-0.42, Math.min(0.42, physics.bodyRoll));

    // Only count down recovery timer once landed on the pavement
    if (physics.airY <= 0.02) {
      physics.postureTimer -= clampedDt;
      if (physics.postureTimer <= 0) {
        physics.posture = 'getting_up';
        physics.postureTimer = target.getUpDuration;
      }
    }
  } else if (physics.posture === 'getting_up') {
    const recoverFactor = 1 - Math.exp(-7.5 * clampedDt);
    physics.bodyPitch += (0 - physics.bodyPitch) * recoverFactor;
    physics.bodyRoll += (0 - physics.bodyRoll) * recoverFactor;
    physics.pitchVel = 0;
    physics.rollVel = 0;
    physics.postureTimer -= clampedDt;
    if (physics.postureTimer <= 0) {
      physics.posture = 'standing';
      physics.postureTimer = 0;
      physics.bodyPitch = 0;
      physics.bodyRoll = 0;
      physics.poiseDamage = 0;
    }
  } else if (physics.posture === 'staggered') {
    physics.bodyPitch += physics.pitchVel * clampedDt;
    physics.bodyRoll += physics.rollVel * clampedDt;
    physics.pitchVel *= Math.exp(-9.0 * clampedDt);
    physics.rollVel *= Math.exp(-9.0 * clampedDt);
    const springBack = 1 - Math.exp(-10.5 * clampedDt);
    physics.bodyPitch += (0 - physics.bodyPitch) * springBack;
    physics.bodyRoll += (0 - physics.bodyRoll) * springBack;
    physics.bodyPitch = Math.max(-0.55, Math.min(0.3, physics.bodyPitch));
    physics.bodyRoll = Math.max(-0.35, Math.min(0.35, physics.bodyRoll));

    physics.postureTimer -= clampedDt;
    if (physics.postureTimer <= 0) {
      physics.posture = 'standing';
      physics.postureTimer = 0;
    }
  } else {
    // Standing: settle residual angles & recover poise
    const settle = 1 - Math.exp(-11 * clampedDt);
    physics.bodyPitch += (0 - physics.bodyPitch) * settle;
    physics.bodyRoll += (0 - physics.bodyRoll) * settle;
    physics.pitchVel = 0;
    physics.rollVel = 0;
    if (physics.poiseDamage > 0) {
      physics.poiseDamage = Math.max(0, physics.poiseDamage - POISE_RECOVERY_PER_SEC * clampedDt);
    }
  }

  const isImmobile =
    isKo ||
    physics.posture === 'knocked_down' ||
    physics.posture === 'getting_up' ||
    physics.airY > 0.05;

  return {
    x: nextX,
    z: nextZ,
    isImmobile,
  };
}
