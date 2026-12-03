import test from 'node:test';
import assert from 'node:assert/strict';
import { buyProperty, createInitialEconomyState } from './economy';
import {
  buildFastTravelNodes,
  computeFastTravelFee,
  DISTRICT_TRANSIT_HUBS,
  evaluateFastTravelQuote,
  executeFastTravel,
} from './fastTravel';
import { getDistrictName, PLAYER_SPAWN, resolveWorldCollisions } from './sfMap';

test('all major district hubs map to their exact district and have open collision-free coordinates', () => {
  for (const hub of DISTRICT_TRANSIT_HUBS) {
    assert.equal(getDistrictName(hub.x, hub.z), hub.district);
    const col = resolveWorldCollisions(hub.x, hub.z, 0.75);
    assert.equal(col.collided, false, `${hub.id} should not collide with any building`);
  }
});

test('buildFastTravelNodes locks unowned safehouses and unlocks them once purchased', () => {
  const eco = createInitialEconomyState();
  const initialNodes = buildFastTravelNodes(eco);
  const initialSafehouses = initialNodes.filter((n) => n.kind === 'safehouse');
  assert.equal(initialSafehouses.length, eco.properties.length);
  assert.ok(initialSafehouses.every((s) => s.unlocked === false));

  const rich = { ...eco, cash: 25000 };
  const bought = buyProperty(rich, 'prop_studio');
  assert.equal(bought.ok, true);

  const updatedNodes = buildFastTravelNodes(bought.state);
  const studioNode = updatedNodes.find((n) => n.propertyId === 'prop_studio');
  assert.ok(studioNode);
  assert.equal(studioNode.unlocked, true);
  assert.equal(resolveWorldCollisions(studioNode.x, studioNode.z, 0.75).collided, false);
});

test('fast travel deducts transit fee, prevents locked/nearby/unaffordable trips, and rewards safehouse discounts', () => {
  const eco = createInitialEconomyState();
  const nodes = buildFastTravelNodes(eco);
  const missionHub = nodes.find((n) => n.id === 'dist_mission')!;
  const studioLocked = nodes.find((n) => n.propertyId === 'prop_studio')!;

  // Locked safehouse cannot be used yet
  const lockedRes = executeFastTravel(eco, studioLocked.id, PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(lockedRes.ok, false);

  // District hub works and deducts exact transit fee
  const quote = evaluateFastTravelQuote(eco, missionHub, PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(quote.canTravel, true);
  assert.ok(quote.fee >= 35);

  const traveled = executeFastTravel(eco, missionHub.id, PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(traveled.ok, true);
  assert.equal(traveled.feePaid, quote.fee);
  assert.equal(traveled.state.cash, eco.cash - quote.fee);
  assert.deepEqual(
    { x: traveled.destination?.x, z: traveled.destination?.z },
    { x: missionHub.x, z: missionHub.z },
  );

  // Already nearby destination is blocked so player doesn't waste fare
  const nearbyQuote = evaluateFastTravelQuote(
    traveled.state,
    missionHub,
    missionHub.x,
    missionHub.z,
  );
  assert.equal(nearbyQuote.isNearby, true);
  assert.equal(nearbyQuote.canTravel, false);

  // Insufficient funds fails cleanly
  const broke = { ...eco, cash: 5 };
  const brokeRes = executeFastTravel(broke, missionHub.id, PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(brokeRes.ok, false);
  assert.equal(brokeRes.state.cash, 5);

  // Safehouse travel fee is lower than equivalent district travel fee
  const rich = buyProperty({ ...eco, cash: 25000 }, 'prop_studio').state;
  const richNodes = buildFastTravelNodes(rich);
  const studioUnlocked = richNodes.find((n) => n.propertyId === 'prop_studio')!;
  const studioFee = computeFastTravelFee(studioUnlocked, PLAYER_SPAWN.x, PLAYER_SPAWN.z, 1).fee;
  const pacFee = computeFastTravelFee(
    richNodes.find((n) => n.id === 'dist_pacheights')!,
    PLAYER_SPAWN.x,
    PLAYER_SPAWN.z,
    1,
  ).fee;
  assert.ok(studioFee < pacFee);
});
