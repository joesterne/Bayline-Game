import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAFFIC_CONFIG,
  TrafficAgentState,
  computeTrafficTargetSpeed,
  createInitialTrafficFleet,
  getMainRoadLanes,
  getRoadIntersections,
  pickProceduralTrafficSpawn,
  stepTrafficVehicle,
} from './traffic';
import { PLAYER_SPAWN, SF_ROADS } from './sfMap';

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('getMainRoadLanes generates two right-hand directional lanes per SF main road', () => {
  const lanes = getMainRoadLanes();
  assert.equal(lanes.length, SF_ROADS.length * 2);

  // Market Blvd (x = 18): southbound (+Z) on West side (x < 18), northbound (-Z) on East side (x > 18)
  const marketSouth = lanes.find((l) => l.roadName === 'Market Blvd' && l.dir === 1);
  const marketNorth = lanes.find((l) => l.roadName === 'Market Blvd' && l.dir === -1);
  assert.ok(marketSouth && marketNorth);
  assert.equal(marketSouth.laneCoord, 18 - TRAFFIC_CONFIG.LANE_OFFSET);
  assert.equal(marketNorth.laneCoord, 18 + TRAFFIC_CONFIG.LANE_OFFSET);
  assert.equal(marketSouth.yaw, 0);
  assert.equal(marketNorth.yaw, Math.PI);

  // Mission St (z = 10): eastbound (+X) on South side (z > 10), westbound (-X) on North side (z < 10)
  const missionEast = lanes.find((l) => l.roadName === 'Mission St' && l.dir === 1);
  const missionWest = lanes.find((l) => l.roadName === 'Mission St' && l.dir === -1);
  assert.ok(missionEast && missionWest);
  assert.equal(missionEast.laneCoord, 10 + TRAFFIC_CONFIG.LANE_OFFSET);
  assert.equal(missionWest.laneCoord, 10 - TRAFFIC_CONFIG.LANE_OFFSET);

  // 7 N-S avenues x 9 E-W streets = 63 intersections across the expanded city
  assert.equal(getRoadIntersections().length, 63);
});

test('createInitialTrafficFleet spawns target density on main roads with varied SF archetypes and safe clearance', () => {
  const rng = createSeededRng(1337);
  const parkedPlayerCar = { x: 21.4, z: 14.5 };
  const fleet = createInitialTrafficFleet(
    PLAYER_SPAWN.x,
    PLAYER_SPAWN.z,
    [parkedPlayerCar],
    TRAFFIC_CONFIG.TARGET_TRAFFIC_COUNT,
    rng,
  );

  assert.equal(fleet.length, TRAFFIC_CONFIG.TARGET_TRAFFIC_COUNT);

  const uniqueArchetypes = new Set(fleet.map((v) => v.blueprint.archetype));
  assert.ok(uniqueArchetypes.size >= 3, 'Should spawn diverse SF traffic archetypes');

  // Verify no vehicle spawns on top of the player or parked car
  for (const v of fleet) {
    assert.ok(
      Math.hypot(v.x - PLAYER_SPAWN.x, v.z - PLAYER_SPAWN.z) >= 10,
      'Traffic car must not spawn on player',
    );
    assert.ok(
      Math.hypot(v.x - parkedPlayerCar.x, v.z - parkedPlayerCar.z) >= 9,
      'Traffic car must not overlap parked starter car',
    );
  }
});

test('computeTrafficTargetSpeed slows and brakes for ahead obstacles and respects weather', () => {
  const lane = getMainRoadLanes().find((l) => l.roadName === 'Market Blvd' && l.dir === 1)!;
  const agent: TrafficAgentState = {
    id: 't_test',
    laneIndex: lane.index,
    axis: 'z',
    dir: 1,
    laneCoord: lane.laneCoord,
    x: lane.laneCoord,
    z: 0,
    yaw: 0,
    speed: 10,
    cruiseSpeed: 10,
    isBraking: false,
    lastIntersectionKey: '',
    turnCooldown: 0,
  };

  // Clear road in sunshine vs rain
  const clearSun = computeTrafficTargetSpeed(agent, [], 1.0);
  assert.equal(clearSun.targetSpeed, 10);
  assert.equal(clearSun.isBraking, false);

  const clearRain = computeTrafficTargetSpeed(agent, [], 0.72);
  assert.ok(Math.abs(clearRain.targetSpeed - 7.2) < 1e-6);

  // Car stopped directly 5m ahead -> full brake
  const blocked = computeTrafficTargetSpeed(
    agent,
    [{ id: 'other', x: lane.laneCoord, z: 5.5, radius: 2.2 }],
    1.0,
  );
  assert.equal(blocked.targetSpeed, 0);
  assert.equal(blocked.isBraking, true);

  // Car in opposite lane should NOT trigger braking
  const oncoming = computeTrafficTargetSpeed(
    agent,
    [{ id: 'oncoming', x: 18 + TRAFFIC_CONFIG.LANE_OFFSET, z: 6, radius: 2.2 }],
    1.0,
  );
  assert.equal(oncoming.targetSpeed, 10);
  assert.equal(oncoming.isBraking, false);
});

test('stepTrafficVehicle moves smoothly, turns onto intersecting main roads, and signals boundary respawn', () => {
  const lanes = getMainRoadLanes();
  const marketSouth = lanes.find((l) => l.roadName === 'Market Blvd' && l.dir === 1)!;
  const agent: TrafficAgentState = {
    id: 't_turn',
    laneIndex: marketSouth.index,
    axis: 'z',
    dir: 1,
    laneCoord: marketSouth.laneCoord,
    x: marketSouth.laneCoord,
    z: 4, // Approaching Mission St (z = 10)
    yaw: 0,
    speed: 10,
    cruiseSpeed: 10,
    isBraking: false,
    lastIntersectionKey: '',
    turnCooldown: 0,
  };

  // Force rng < 0.42 so it commits to turning at Mission St intersection (18, 10)
  let turnedAtIntersection = false;
  for (let i = 0; i < 40; i++) {
    const res = stepTrafficVehicle(agent, 0.05, 10, false, () => 0.1);
    if (res.turned) turnedAtIntersection = true;
  }

  assert.equal(turnedAtIntersection, true, 'Vehicle should turn onto intersecting road');
  assert.equal(agent.axis, 'x', 'Turned vehicle should now be traveling East-West on Mission St');
  assert.equal(agent.lastIntersectionKey, '18,10');

  // Verify boundary respawn signal when driving past road end
  const edgeAgent: TrafficAgentState = {
    ...agent,
    laneIndex: marketSouth.index,
    axis: 'z',
    dir: 1,
    laneCoord: marketSouth.laneCoord,
    x: marketSouth.laneCoord,
    z: marketSouth.maxPos - 0.1,
    turnCooldown: 5,
  };
  const edgeStep = stepTrafficVehicle(edgeAgent, 0.05, 10, false, () => 0.9);
  assert.equal(edgeStep.needsRespawn, true);
});

test('pickProceduralTrafficSpawn finds clear main-road placements outside player bubble', () => {
  const rng = createSeededRng(99);
  const occupied = [{ x: 18, z: 10 }, { x: 54, z: -26 }];
  const spawn = pickProceduralTrafficSpawn(PLAYER_SPAWN.x, PLAYER_SPAWN.z, occupied, rng);
  assert.ok(spawn !== null);
  const distToPlayer = Math.hypot(spawn.x - PLAYER_SPAWN.x, spawn.z - PLAYER_SPAWN.z);
  assert.ok(distToPlayer >= TRAFFIC_CONFIG.MIN_PLAYER_RESPAWN_DIST - 8);
});
