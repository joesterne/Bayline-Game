import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialEconomyState, stealCorporateSecret } from './economy';
import {
  buyDroneBatteryPack,
  buyDroneOpticsUpgrade,
  clampDronePosition,
  createInitialReconState,
  evaluateDroneReconScan,
  getCampusReconBriefing,
  getReconDroneSpecs,
  isSegmentBlockedByBuildings,
  projectGuardMarkerToHud,
  projectLaserGridMarkerToHud,
  rechargeDroneBattery,
  SECURITY_LASER_GRIDS,
  stepDroneBattery,
} from './reconDrone';

test('initial economy starts with deployable SkyPulse Recon Drone and 2 battery cells', () => {
  const eco = createInitialEconomyState();
  assert.equal(eco.recon.owned, true);
  assert.equal(eco.recon.battery, 100);
  assert.equal(eco.recon.batteryPacks, 2);
  assert.equal(eco.recon.upgradedOptics, false);
  assert.equal(Object.keys(eco.recon.spottedGuards).length, 0);
});

test('stepDroneBattery clamps between 0 and 100 and recharge consumes a battery pack', () => {
  const drained = stepDroneBattery(12, 10, 2.0);
  assert.equal(drained, 0);

  let eco = createInitialEconomyState();
  eco = {
    ...eco,
    recon: { ...eco.recon, battery: 34, batteryPacks: 2 },
  };
  const recharged = rechargeDroneBattery(eco);
  assert.equal(recharged.ok, true);
  assert.equal(recharged.state.recon.battery, 100);
  assert.equal(recharged.state.recon.batteryPacks, 1);

  const alreadyFull = rechargeDroneBattery(recharged.state);
  assert.equal(alreadyFull.ok, false);
});

test('Armory purchases add battery cells and upgrade drone optics specs', () => {
  const eco = createInitialEconomyState();
  const baseSpecs = getReconDroneSpecs(eco.recon);
  assert.equal(baseSpecs.scanRadius, 28);

  const cellRes = buyDroneBatteryPack(eco);
  assert.equal(cellRes.ok, true);
  assert.equal(cellRes.state.recon.batteryPacks, 3);
  assert.ok(cellRes.state.cash < eco.cash);

  const upgRes = buyDroneOpticsUpgrade(cellRes.state);
  assert.equal(upgRes.ok, true);
  assert.equal(upgRes.state.recon.upgradedOptics, true);
  const upgradedSpecs = getReconDroneSpecs(upgRes.state.recon);
  assert.equal(upgradedSpecs.scanRadius, 44);
  assert.ok(upgradedSpecs.batteryDrainPerSec < baseSpecs.batteryDrainPerSec);
});

test('evaluateDroneReconScan spots nearby guards, skips KO guards, and scouts campus', () => {
  const recon = createInitialReconState();
  const result = evaluateDroneReconScan({
    recon,
    droneX: 0,
    droneZ: 34,
    scanRadius: 28,
    guards: [
      {
        id: 'g_bayline_1',
        companyId: 'bayline',
        archetype: 'enforcer',
        x: -10,
        z: 39,
        hp: 85,
        maxHp: 85,
        alerted: false,
        ko: false,
      },
      {
        id: 'g_bayline_2',
        companyId: 'bayline',
        archetype: 'marksman',
        x: 10,
        z: 39,
        hp: 75,
        maxHp: 75,
        alerted: true,
        ko: false,
      },
      {
        id: 'g_aether_1',
        companyId: 'aether',
        archetype: 'marksman',
        x: -10,
        z: 3,
        hp: 75,
        maxHp: 75,
        alerted: false,
        ko: false,
      },
      {
        id: 'g_ko',
        companyId: 'bayline',
        archetype: 'enforcer',
        x: 1,
        z: 35,
        hp: 0,
        maxHp: 85,
        alerted: false,
        ko: true,
      },
    ],
    companies: [
      { id: 'bayline', name: 'Bayline Robotics', x: 0, z: 28 },
      { id: 'aether', name: 'AetherAI', x: 0, z: -8 },
    ],
    dayNumber: 1,
    gameTimeMinutes: 990,
    isPulse: true,
  });

  assert.equal(result.changed, true);
  assert.deepEqual(result.newlySpottedGuardIds.sort(), ['g_bayline_1', 'g_bayline_2']);
  assert.deepEqual(result.newlyScoutedCompanyIds, ['bayline']);
  assert.equal(result.recon.scoutedCampuses.bayline?.scouted, true);
  assert.equal(result.recon.scoutedCampuses.bayline?.guardIds.length, 2);
  assert.equal(result.recon.spottedGuards.g_ko, undefined);
  assert.equal(result.recon.totalScans, 1);
});

test('scouting a campus reduces stealCorporateSecret Wanted Heat by 35%', () => {
  const unscoutedEco = createInitialEconomyState();
  const unscoutedHeist = stealCorporateSecret(unscoutedEco, 'aether', 0);

  const scoutedEco = {
    ...unscoutedEco,
    recon: {
      ...unscoutedEco.recon,
      scoutedCampuses: {
        aether: {
          companyId: 'aether' as const,
          scouted: true,
          guardIds: ['g_aether_1'],
          lastScoutedDay: 1,
          lastScoutedMinutes: 990,
        },
      },
      spottedGuards: {
        g_aether_1: {
          id: 'g_aether_1',
          companyId: 'aether' as const,
          archetype: 'marksman' as const,
          label: 'AETHER Marksman',
          x: -10,
          z: 3,
          hp: 75,
          maxHp: 75,
          alerted: false,
          spottedAtDay: 1,
          spottedAtMinutes: 990,
        },
      },
    },
  };

  const briefing = getCampusReconBriefing(scoutedEco, 'aether');
  assert.equal(briefing.scouted, true);
  assert.equal(briefing.heatReductionPct, 35);
  assert.equal(briefing.spottedGuards.length, 1);

  const scoutedHeist = stealCorporateSecret(scoutedEco, 'aether', 0);
  assert.ok(
    scoutedHeist.state.wantedHeat < unscoutedHeist.state.wantedHeat,
    `Expected scouted heat (${scoutedHeist.state.wantedHeat}) < unscouted heat (${unscoutedHeist.state.wantedHeat})`,
  );
});

test('clampDronePosition enforces max range and projectGuardMarkerToHud clips behind-camera points', () => {
  const clamped = clampDronePosition(0, 0, 200, 0, 145);
  assert.equal(clamped.clamped, true);
  assert.equal(Math.round(clamped.x), 145);

  const behindCamera = projectGuardMarkerToHud({
    id: 'g1',
    companyId: 'bayline',
    archetype: 'enforcer',
    label: 'BAYLINE Enforcer',
    hp: 85,
    maxHp: 85,
    alerted: false,
    spotted: true,
    distanceMeters: 20,
    ndcX: 0,
    ndcY: 0,
    ndcZ: 1.2,
  });
  assert.equal(behindCamera, null);

  const visible = projectGuardMarkerToHud({
    id: 'g1',
    companyId: 'bayline',
    archetype: 'enforcer',
    label: 'BAYLINE Enforcer',
    hp: 85,
    maxHp: 85,
    alerted: false,
    spotted: true,
    distanceMeters: 20,
    ndcX: 0,
    ndcY: 0,
    ndcZ: 0.4,
    occluded: true,
    hidden: true,
  });
  assert.ok(visible !== null);
  assert.equal(visible?.screenX, 50);
  assert.equal(visible?.screenY, 50);
  assert.equal(visible?.occluded, true);
  assert.equal(visible?.hidden, true);
});

test('isSegmentBlockedByBuildings detects walls blocking hidden guards and interior vault laser grids', () => {
  // Drone south of Bayline Robotics (z=52) looking at front guard (z=39): unblocked
  assert.equal(isSegmentBlockedByBuildings(0, 16, 52, -10, 2, 39), false);

  // Looking through Bayline Robotics (z=28, width=18, depth=18, height=36) to rear guard (z=17.2): blocked
  assert.equal(isSegmentBlockedByBuildings(0, 16, 52, 0, 2, 17.2), true);

  // Looking into Bayline interior vault laser grid (z=28): blocked by building walls
  assert.equal(isSegmentBlockedByBuildings(0, 16, 52, 0, 2.2, 28), true);
});

test('thermalMode unlocks scanning of wall-occluded hidden guards and SECURITY_LASER_GRIDS covers all 4 campuses', () => {
  const companies = new Set(SECURITY_LASER_GRIDS.map((g) => g.companyId));
  assert.deepEqual([...companies].sort(), ['aether', 'bayline', 'helios', 'quantis']);

  const opticalScan = evaluateDroneReconScan({
    recon: createInitialReconState(),
    droneX: 0,
    droneZ: 48,
    scanRadius: 42,
    guards: [
      {
        id: 'g_bayline_hidden',
        companyId: 'bayline',
        archetype: 'marksman',
        x: 0,
        z: 17.2,
        hp: 75,
        maxHp: 75,
        alerted: false,
        ko: false,
        hidden: true,
        occluded: true,
      },
    ],
    companies: [{ id: 'bayline', name: 'Bayline Robotics', x: 0, z: 28 }],
    dayNumber: 1,
    gameTimeMinutes: 1000,
    thermalMode: false,
  });
  assert.equal(opticalScan.newlySpottedGuardIds.length, 0);

  const thermalScan = evaluateDroneReconScan({
    recon: createInitialReconState(),
    droneX: 0,
    droneZ: 48,
    scanRadius: 42,
    guards: [
      {
        id: 'g_bayline_hidden',
        companyId: 'bayline',
        archetype: 'marksman',
        x: 0,
        z: 17.2,
        hp: 75,
        maxHp: 75,
        alerted: false,
        ko: false,
        hidden: true,
        occluded: true,
      },
    ],
    companies: [{ id: 'bayline', name: 'Bayline Robotics', x: 0, z: 28 }],
    dayNumber: 1,
    gameTimeMinutes: 1000,
    thermalMode: true,
  });
  assert.deepEqual(thermalScan.newlySpottedGuardIds, ['g_bayline_hidden']);

  const laserMarker = projectLaserGridMarkerToHud({
    id: 'laser_bayline_vault',
    companyId: 'bayline',
    label: 'BAYL Robotics Vault Grid',
    beamCount: 4,
    distanceMeters: 22,
    occluded: true,
    ndcX: 0.2,
    ndcY: -0.2,
    ndcZ: 0.5,
  });
  assert.ok(laserMarker !== null);
  assert.equal(laserMarker?.beamCount, 4);
  assert.equal(laserMarker?.occluded, true);
  assert.equal(laserMarker?.screenX, 60);
  assert.equal(laserMarker?.screenY, 60);
});

