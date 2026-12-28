import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICT_TRANSIT_HUBS } from './fastTravel';
import {
  BAY_WATERLINE_X,
  CITY_MAX_Z,
  CITY_MIN_X,
  getDistrictName,
  groundHeightAt,
  NORTH_BAY_WATERLINE_Z,
  PLAYER_SPAWN,
  resolveWorldCollisions,
  SF_BUILDINGS,
  SF_ROADS,
} from './sfMap';
import { DISTRICT_ACOUSTIC_PROFILES } from './soundscape';

test('expanded San Francisco city footprint spans all 12 districts with substantial playable area', () => {
  const width = BAY_WATERLINE_X - CITY_MIN_X;
  const length = CITY_MAX_Z - NORTH_BAY_WATERLINE_Z;
  assert.ok(width >= 250, 'City east-west width should be >= 250m');
  assert.ok(length >= 320, 'City north-south length should be >= 320m');
  assert.ok(width * length >= 80000, 'Playable city area should exceed 80,000 sq m');

  const expectedDistricts = [
    'Financial District',
    'SoMa Tech Corridor',
    'The Embarcadero',
    'Marina & Waterfront',
    'Nob Hill',
    'Pacific Heights',
    'Mission District',
    'Presidio Reserve',
    'Golden Gate Park',
    'Twin Peaks',
    'Mission Bay',
    'Dogpatch',
    'Outer Sunset',
  ];

  const sampledDistricts = new Set(DISTRICT_TRANSIT_HUBS.map((h) => getDistrictName(h.x, h.z)));
  for (const d of expectedDistricts) {
    assert.ok(sampledDistricts.has(d), `District "${d}" should be reachable via fast travel hub`);
    assert.ok(
      Object.prototype.hasOwnProperty.call(DISTRICT_ACOUSTIC_PROFILES, d),
      `District "${d}" must have a soundscape acoustic profile`,
    );
  }
});

test('all buildings sit within city bounds and do not overlap any street corridor', () => {
  assert.ok(SF_BUILDINGS.length >= 50, 'Expanded city should contain 50+ distinct buildings/landmarks');

  for (const b of SF_BUILDINGS) {
    const minX = b.x - b.width * 0.5;
    const maxX = b.x + b.width * 0.5;
    const minZ = b.z - b.depth * 0.5;
    const maxZ = b.z + b.depth * 0.5;

    assert.ok(minX >= CITY_MIN_X, `${b.id} exceeds west boundary`);
    assert.ok(maxX <= BAY_WATERLINE_X, `${b.id} exceeds east bay waterline`);
    assert.ok(minZ >= NORTH_BAY_WATERLINE_Z, `${b.id} exceeds north bay waterline`);
    assert.ok(maxZ <= CITY_MAX_Z, `${b.id} exceeds south boundary`);
    assert.ok(groundHeightAt(b.x, b.z) >= -0.2, `${b.id} sits above bay water`);

    for (const road of SF_ROADS) {
      const isNS = Math.abs(road.x1 - road.x2) < 0.01;
      const rMinX = (isNS ? road.x1 - road.width * 0.5 : Math.min(road.x1, road.x2));
      const rMaxX = (isNS ? road.x1 + road.width * 0.5 : Math.max(road.x1, road.x2));
      const rMinZ = (isNS ? Math.min(road.z1, road.z2) : road.z1 - road.width * 0.5);
      const rMaxZ = (isNS ? Math.max(road.z1, road.z2) : road.z1 + road.width * 0.5);

      const overlaps = maxX > rMinX && minX < rMaxX && maxZ > rMinZ && minZ < rMaxZ;
      assert.equal(overlaps, false, `Building ${b.id} must not overlap road ${road.name}`);
    }
  }

  assert.equal(resolveWorldCollisions(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0.8).collided, false);
});
