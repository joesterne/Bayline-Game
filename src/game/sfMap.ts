import { CompanyId } from './types';

export interface BuildingFootprint {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  style: 'spire' | 'pyramid' | 'tech_glass' | 'victorian' | 'ferry' | 'office' | 'showroom' | 'residence';
  colorHex: number;
  accentHex?: number;
  companyId?: CompanyId;
  propertyId?: string;
}

export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  name: string;
}

export const WORLD_HALF_EXTENT = 135;
export const BAY_WATERLINE_X = 68;
export const NORTH_BAY_WATERLINE_Z = -84;

/**
 * Deterministic San Francisco terrain elevation function.
 * Keeps central avenues, SoMa, FiDi, and Embarcadero gently graded and playable,
 * while rising into Nob Hill / Pacific Heights in the northwest.
 */
export function groundHeightAt(x: number, z: number): number {
  // Bay water level in east & far north
  if (x > BAY_WATERLINE_X + 4 || z < NORTH_BAY_WATERLINE_Z - 4) {
    return -1.4;
  }

  // Smooth seawall transition near Embarcadero & northern waterfront
  let coastFactor = 1;
  if (x > BAY_WATERLINE_X - 4) {
    const t = Math.max(0, Math.min(1, (BAY_WATERLINE_X + 4 - x) / 8));
    coastFactor = Math.min(coastFactor, t * t * (3 - 2 * t));
  }
  if (z < NORTH_BAY_WATERLINE_Z + 4) {
    const t = Math.max(0, Math.min(1, (z - (NORTH_BAY_WATERLINE_Z - 4)) / 8));
    coastFactor = Math.min(coastFactor, t * t * (3 - 2 * t));
  }

  // Iconic gentle SF hills on the west side (Nob Hill & Twin Peaks slope)
  const westHill = Math.max(0, (-x - 16) / 75);
  const northRidge = Math.exp(-Math.pow((z + 32) / 55, 2));
  const southSlope = Math.exp(-Math.pow((z - 42) / 52, 2));
  const hillElevation = (westHill * westHill * 8.5) * (0.45 + 0.55 * northRidge) + (westHill * 3.2 * southSlope);

  const subtleRoll = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 0.35;
  const raw = Math.max(0, hillElevation + subtleRoll);
  return coastFactor < 1 ? raw * coastFactor - (1 - coastFactor) * 1.4 : raw;
}

export function getDistrictName(x: number, z: number): string {
  if (x > 46) return 'The Embarcadero';
  if (z < -42 && x < -10) return 'Pacific Heights';
  if (z < -42) return 'Marina & Waterfront';
  if (x < -28 && z > 18) return 'Mission District';
  if (x < -28) return 'Nob Hill';
  if (z > 22) return 'SoMa Tech Corridor';
  return 'Financial District';
}

export const SF_ROADS: RoadSegment[] = [
  // North-South Avenues (x = -54, -18, 18, 54)
  { x1: -54, z1: -76, x2: -54, z2: 88, width: 11, name: 'Van Ness Ave' },
  { x1: -18, z1: -76, x2: -18, z2: 88, width: 11, name: 'Montgomery St' },
  { x1: 18, z1: -76, x2: 18, z2: 88, width: 12, name: 'Market Blvd' },
  { x1: 54, z1: -76, x2: 54, z2: 88, width: 13, name: 'The Embarcadero' },

  // East-West Cross Streets (z = -62, -26, 10, 46, 80)
  { x1: -78, z1: -62, x2: 60, z2: -62, width: 11, name: 'Bay St' },
  { x1: -78, z1: -26, x2: 60, z2: -26, width: 11, name: 'California St' },
  { x1: -78, z1: 10, x2: 60, z2: 10, width: 12, name: 'Mission St' },
  { x1: -78, z1: 46, x2: 60, z2: 46, width: 11, name: 'Howard St' },
  { x1: -78, z1: 80, x2: 60, z2: 80, width: 11, name: 'Brannan St' },
];

export const SF_BUILDINGS: BuildingFootprint[] = [
  // Financial District Icons (Block between x=-18..18, z=-62..-26 and z=-26..10)
  {
    id: 'b_transamerica',
    name: 'Transamerica Spire',
    x: 0,
    z: -44,
    width: 17,
    depth: 17,
    height: 62,
    style: 'pyramid',
    colorHex: 0xd8dce2,
    accentHex: 0xe6a15c,
  },
  {
    id: 'b_aether_tower',
    name: 'AetherAI Tower',
    x: 0,
    z: -8,
    width: 18,
    depth: 18,
    height: 70,
    style: 'spire',
    colorHex: 0x3b6e8c,
    accentHex: 0x38bdf8,
    companyId: 'aether',
  },
  {
    id: 'b_quantis_hq',
    name: 'Quantis Cloud HQ',
    x: 36,
    z: -8,
    width: 17,
    depth: 17,
    height: 44,
    style: 'tech_glass',
    colorHex: 0x2f435a,
    accentHex: 0x22c55e,
    companyId: 'quantis',
  },
  {
    id: 'b_helios_bio',
    name: 'Helios Bio Labs',
    x: 36,
    z: 28,
    width: 18,
    depth: 16,
    height: 30,
    style: 'tech_glass',
    colorHex: 0x3d4b58,
    accentHex: 0xf59e0b,
    companyId: 'helios',
  },
  {
    id: 'b_bayline_robotics',
    name: 'Bayline Robotics',
    x: 0,
    z: 28,
    width: 18,
    depth: 18,
    height: 36,
    style: 'tech_glass',
    colorHex: 0x2d3748,
    accentHex: 0xf97316,
    companyId: 'bayline',
  },

  // Embarcadero Ferry Building Landmark (waterfront)
  {
    id: 'b_ferry',
    name: 'Ferry Building',
    x: 64,
    z: -8,
    width: 9,
    depth: 32,
    height: 14,
    style: 'ferry',
    colorHex: 0xd9cdb8,
    accentHex: 0x9a7b4f,
  },

  // SF Motors Showroom (SoMa)
  {
    id: 'b_showroom',
    name: 'SF Motors Gallery',
    x: 36,
    z: 63,
    width: 18,
    depth: 15,
    height: 11,
    style: 'showroom',
    colorHex: 0x1f2937,
    accentHex: 0xef4444,
  },

  // Real Estate Properties (Purchasable Safe Houses)
  {
    id: 'b_prop_studio',
    name: 'Tenderloin Studio',
    x: -36,
    z: 28,
    width: 16,
    depth: 16,
    height: 16,
    style: 'office',
    colorHex: 0x8b6f5c,
    propertyId: 'prop_studio',
  },
  {
    id: 'b_prop_mission',
    name: 'Mission Loft',
    x: -36,
    z: 63,
    width: 17,
    depth: 15,
    height: 15,
    style: 'office',
    colorHex: 0xa66b4f,
    propertyId: 'prop_mission',
  },
  {
    id: 'b_prop_marina',
    name: 'Marina Townhouse',
    x: 36,
    z: -44,
    width: 16,
    depth: 16,
    height: 14,
    style: 'victorian',
    colorHex: 0xc2d5db,
    accentHex: 0x2d6a4f,
    propertyId: 'prop_marina',
  },
  {
    id: 'b_prop_pacheights',
    name: 'Pacific Heights Estate',
    x: -36,
    z: -44,
    width: 18,
    depth: 16,
    height: 18,
    style: 'residence',
    colorHex: 0xe7dfd1,
    accentHex: 0x8c5a3c,
    propertyId: 'prop_pacheights',
  },

  // Painted Ladies / Alamo Square Row on Nob Hill West
  {
    id: 'b_victorian_1',
    name: 'Painted Lady I',
    x: -36,
    z: -14,
    width: 14,
    depth: 9,
    height: 12,
    style: 'victorian',
    colorHex: 0xd98a7c,
    accentHex: 0xf7efe5,
  },
  {
    id: 'b_victorian_2',
    name: 'Painted Lady II',
    x: -36,
    z: -2,
    width: 14,
    depth: 9,
    height: 12,
    style: 'victorian',
    colorHex: 0x8fb3a8,
    accentHex: 0xf7efe5,
  },

  // Surrounding FiDi / SoMa / Nob Hill Skyline Infill
  {
    id: 'b_fidi_north_1',
    name: 'Montgomery Plaza',
    x: 0,
    z: 63,
    width: 17,
    depth: 15,
    height: 28,
    style: 'office',
    colorHex: 0x5c6875,
  },
  {
    id: 'b_west_nob_1',
    name: 'Nob Hill Terrace',
    x: -70,
    z: -44,
    width: 16,
    depth: 18,
    height: 22,
    style: 'office',
    colorHex: 0xb7a796,
  },
  {
    id: 'b_west_nob_2',
    name: 'Cathedral Tower',
    x: -70,
    z: -8,
    width: 16,
    depth: 18,
    height: 26,
    style: 'office',
    colorHex: 0x8b959e,
  },
  {
    id: 'b_west_mission_1',
    name: 'Valencia Market',
    x: -70,
    z: 28,
    width: 16,
    depth: 17,
    height: 15,
    style: 'office',
    colorHex: 0xb87654,
  },
  {
    id: 'b_west_mission_2',
    name: 'Dolores Lofts',
    x: -70,
    z: 63,
    width: 16,
    depth: 16,
    height: 14,
    style: 'victorian',
    colorHex: 0xc9b492,
  },
];

/**
 * Resolves circular actor vs AABB building collisions and keeps the actor
 * within the playable San Francisco bayfront peninsula.
 */
export function resolveWorldCollisions(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number; collided: boolean } {
  let outX = Math.max(-84, Math.min(BAY_WATERLINE_X - 2.2, x));
  let outZ = Math.max(NORTH_BAY_WATERLINE_Z + 4, Math.min(90, z));
  let collided = outX !== x || outZ !== z;

  for (let i = 0; i < SF_BUILDINGS.length; i++) {
    const b = SF_BUILDINGS[i];
    const halfW = b.width * 0.5;
    const halfD = b.depth * 0.5;
    const minX = b.x - halfW;
    const maxX = b.x + halfW;
    const minZ = b.z - halfD;
    const maxZ = b.z + halfD;

    const closestX = Math.max(minX, Math.min(outX, maxX));
    const closestZ = Math.max(minZ, Math.min(outZ, maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      } else {
        // Inside box center fallback: push out along nearest face
        const penLeft = Math.abs(outX - minX);
        const penRight = Math.abs(maxX - outX);
        const penTop = Math.abs(outZ - minZ);
        const penBottom = Math.abs(maxZ - outZ);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) outX = minX - radius;
        else if (minPen === penRight) outX = maxX + radius;
        else if (minPen === penTop) outZ = minZ - radius;
        else outZ = maxZ + radius;
      }
    }
  }

  return { x: outX, z: outZ, collided };
}

/**
 * Verified open spawn location on Market Blvd facing north toward AetherAI Tower,
 * Transamerica Spire, and the Golden Gate Bridge horizon.
 */
export const PLAYER_SPAWN = {
  x: 18,
  z: 22,
  yaw: Math.PI, // Facing -Z (north toward Financial District & Golden Gate)
};
