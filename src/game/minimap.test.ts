import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCompassCardinal,
  getNearbyPois,
  projectWorldToMinimap,
  SF_POIS,
} from './minimap';
import { PLAYER_SPAWN } from './sfMap';

test('SF_POIS includes San Francisco tech campuses, properties, and landmarks', () => {
  assert.ok(SF_POIS.length >= 10);
  const categories = new Set(SF_POIS.map((p) => p.category));
  assert.ok(categories.has('campus'));
  assert.ok(categories.has('property'));
  assert.ok(categories.has('landmark'));
});

test('projectWorldToMinimap centers player and rotates cleanly for heading-up vs north-up', () => {
  // Player sits at exact canvas center
  const self = projectWorldToMinimap(18, 22, 18, 22, 0.7, 1.5, 240, 160, false);
  assert.equal(self.x, 120);
  assert.equal(self.y, 80);
  assert.equal(self.inBounds, true);

  // Point 20m north (-Z) appears straight up (-Y) when facing north (yaw = 0)
  const north = projectWorldToMinimap(18, 2, 18, 22, 0, 1.5, 240, 160, false);
  assert.equal(Math.round(north.x), 120);
  assert.equal(Math.round(north.y), 50);
  assert.equal(north.inBounds, true);

  // In North-Up mode, player yaw does not rotate world projection
  const northUp = projectWorldToMinimap(38, 22, 18, 22, Math.PI / 2, 1.5, 240, 160, true);
  assert.equal(Math.round(northUp.x), 150);
  assert.equal(Math.round(northUp.y), 80);

  // Far POI clamps cleanly to the edge of the minimap viewport
  const far = projectWorldToMinimap(18, -200, 18, 22, 0, 1.5, 240, 160, true, 10);
  assert.equal(far.inBounds, false);
  assert.equal(Math.round(far.clampedX), 120);
  assert.equal(Math.round(far.clampedY), 10);
});

test('getNearbyPois sorts nearest POIs first, filters by range, and tracks owned properties', () => {
  const owned = new Set(['prop_studio']);
  const nearby = getNearbyPois(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 90, 4, owned);
  assert.equal(nearby.length, 4);

  for (let i = 1; i < nearby.length; i++) {
    assert.ok(nearby[i].distanceMeters >= nearby[i - 1].distanceMeters);
  }

  // Helios Bio Labs (36, 28) & Bayline Robotics (0, 28) are closest to spawn (18, 22)
  const topNames = nearby.slice(0, 2).map((p) => p.shortLabel);
  assert.ok(topNames.includes('Helios Bio'));
  assert.ok(topNames.includes('Bayline'));

  // Owned property status is preserved when near Tenderloin Studio (-36, 28)
  const nearStudio = getNearbyPois(-36, 28, 30, 3, owned);
  const studio = nearStudio.find((p) => p.propertyId === 'prop_studio');
  assert.ok(studio);
  assert.equal(studio.owned, true);
  assert.equal(studio.distanceMeters, 0);
});

test('getCompassCardinal maps camera yaw to accurate compass headings', () => {
  assert.equal(getCompassCardinal(0), 'N');
  assert.equal(getCompassCardinal(-Math.PI / 2), 'E');
  assert.equal(getCompassCardinal(Math.PI), 'S');
  assert.equal(getCompassCardinal(Math.PI / 2), 'W');
});
