import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCombatImpact,
  createCombatPhysicsState,
  resetCombatPhysicsState,
  stepCombatPhysics,
} from './combatPhysics';

test('melee strikes and gunfire apply directional knockback and scale by weapon force and target mass', () => {
  const civPhysics = createCombatPhysicsState();
  const resCiv = applyCombatImpact(civPhysics, 'fists', 0, -1, 'civilian', false);
  assert.equal(resCiv.knockedDown, true, 'melee strike should knock down light civilian');
  assert.equal(resCiv.hitKind, 'knockdown');
  assert.ok(civPhysics.vz < -10, 'knockback velocity should push target along -Z impact vector');
  assert.ok(civPhysics.vy > 2.5, 'knockdown should apply upward launch velocity');

  const juggPhysics = createCombatPhysicsState();
  const resJugg1 = applyCombatImpact(juggPhysics, 'pistol', 1, 0, 'juggernaut', false);
  assert.equal(resJugg1.knockedDown, false, 'single pistol hit should stagger heavy juggernaut');
  assert.equal(resJugg1.hitKind, 'hit');
  assert.equal(juggPhysics.posture, 'staggered');
  assert.ok(juggPhysics.vx > 0 && juggPhysics.vx < Math.abs(civPhysics.vz));

  // Heavy EMP blast overwhelms even juggernaut poise for immediate knockdown
  const resJuggEmp = applyCombatImpact(juggPhysics, 'emp', 1, 0, 'juggernaut', false);
  assert.equal(resJuggEmp.knockedDown, true);
  assert.equal(resJuggEmp.hitKind, 'knockdown');
  assert.equal(juggPhysics.posture, 'knocked_down');
});

test('stepCombatPhysics integrates ballistic air arc, ground landing, friction, and wall deflection', () => {
  const phys = createCombatPhysicsState();
  applyCombatImpact(phys, 'emp', 1, 0, 'enforcer', false);

  let x = 0;
  let z = 0;
  let sawAirborne = false;
  let bouncedOffWall = false;

  for (let i = 0; i < 40; i++) {
    const step = stepCombatPhysics(phys, x, z, 0.03, false, 'enforcer', (nx, nz) => {
      if (nx > 3.0) {
        bouncedOffWall = true;
        return { x: 3.0, z: nz, collided: true };
      }
      return { x: nx, z: nz, collided: false };
    });
    x = step.x;
    z = step.z;
    if (phys.airY > 0.1) sawAirborne = true;
  }

  assert.equal(sawAirborne, true, 'heavy blast should launch NPC briefly airborne');
  assert.equal(bouncedOffWall, true, 'knocked-back NPC should deflect off walls instead of clipping');
  assert.ok(x <= 3.01, 'NPC stays outside wall bounds');
  assert.ok(phys.bodyPitch < -0.9, 'knocked-down NPC pitches backward onto back');
});

test('alive knocked-down NPCs recover through getting_up to standing while KO targets remain flat', () => {
  const alive = createCombatPhysicsState();
  applyCombatImpact(alive, 'fists', 0, 1, 'enforcer', false);
  assert.equal(alive.posture, 'knocked_down');

  let x = 0;
  let z = 0;
  let sawGettingUp = false;
  for (let i = 0; i < 120; i++) {
    const out = stepCombatPhysics(alive, x, z, 0.04, false, 'enforcer');
    x = out.x;
    z = out.z;
    const currentPosture: string = alive.posture;
    if (currentPosture === 'getting_up') sawGettingUp = true;
  }

  assert.equal(sawGettingUp, true, 'knocked-down NPC must transition through getting_up');
  assert.equal(alive.posture as string, 'standing', 'alive NPC should recover to standing');
  assert.equal(alive.poiseDamage, 0, 'poise resets upon standing back up');

  const ko = createCombatPhysicsState();
  const killRes = applyCombatImpact(ko, 'pistol', 0, 1, 'police', true);
  assert.equal(killRes.hitKind, 'kill');
  assert.equal(killRes.knockedDown, true);

  for (let i = 0; i < 120; i++) {
    stepCombatPhysics(ko, 0, 0, 0.04, true, 'police');
  }
  assert.equal(ko.posture, 'knocked_down', 'KO target stays down until respawn');
  assert.ok(ko.bodyPitch < -1.2);

  resetCombatPhysicsState(ko);
  assert.equal(ko.posture, 'standing');
  assert.equal(ko.vx, 0);
  assert.equal(ko.bodyPitch, 0);
});
