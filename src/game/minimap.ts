import { BuildingFootprint, getDistrictName, SF_BUILDINGS } from './sfMap';

export type MapPoiCategory = 'campus' | 'property' | 'landmark';

export interface MapPoi {
  id: string;
  name: string;
  shortLabel: string;
  category: MapPoiCategory;
  x: number;
  z: number;
  district: string;
  color: string;
  propertyId?: string;
}

export interface NearbyPoi extends MapPoi {
  distanceMeters: number;
  bearingRad: number;
  owned: boolean;
}

export interface ProjectedMinimapPoint {
  x: number;
  y: number;
  inBounds: boolean;
  clampedX: number;
  clampedY: number;
}

const SHORT_LABELS: Record<string, string> = {
  b_transamerica: 'Transamerica',
  b_aether_tower: 'AetherAI',
  b_quantis_hq: 'Quantis',
  b_helios_bio: 'Helios Bio',
  b_bayline_robotics: 'Bayline',
  b_ferry: 'Ferry Bldg',
  b_showroom: 'SF Motors',
  b_prop_studio: 'Studio',
  b_prop_mission: 'Mission Loft',
  b_prop_marina: 'Marina Home',
  b_prop_pacheights: 'Pac Heights',
  b_victorian_1: 'Painted Ladies',
  b_coit_tower: 'Coit Tower',
  b_presidio_palace: 'Palace Arts',
  b_ggp_conservatory: 'Conservatory',
  b_sutro_spire: 'Sutro Spire',
  b_city_hall: 'Civic Hall',
  b_mission_bay_arena: 'Bay Arena',
  b_dogpatch_foundry: 'Foundry',
};

const LANDMARK_IDS = new Set([
  'b_transamerica',
  'b_ferry',
  'b_showroom',
  'b_victorian_1',
  'b_coit_tower',
  'b_presidio_palace',
  'b_ggp_conservatory',
  'b_sutro_spire',
  'b_city_hall',
  'b_mission_bay_arena',
  'b_dogpatch_foundry',
]);

function buildingToPoi(b: BuildingFootprint): MapPoi | null {
  if (b.companyId) {
    return {
      id: b.id,
      name: b.name,
      shortLabel: SHORT_LABELS[b.id] ?? b.name,
      category: 'campus',
      x: b.x,
      z: b.z,
      district: getDistrictName(b.x, b.z),
      color: b.accentHex ? `#${b.accentHex.toString(16).padStart(6, '0')}` : '#38bdf8',
    };
  }
  if (b.propertyId) {
    return {
      id: b.id,
      name: b.name,
      shortLabel: SHORT_LABELS[b.id] ?? b.name,
      category: 'property',
      x: b.x,
      z: b.z,
      district: getDistrictName(b.x, b.z),
      color: '#10b981',
      propertyId: b.propertyId,
    };
  }
  if (LANDMARK_IDS.has(b.id)) {
    return {
      id: b.id,
      name: b.id === 'b_victorian_1' ? 'Painted Ladies' : b.name,
      shortLabel: SHORT_LABELS[b.id] ?? b.name,
      category: 'landmark',
      x: b.x,
      z: b.z,
      district: getDistrictName(b.x, b.z),
      color: '#f59e0b',
    };
  }
  return null;
}

export const SF_POIS: readonly MapPoi[] = SF_BUILDINGS.map(buildingToPoi).filter(
  (p): p is MapPoi => p !== null,
);

/**
 * Projects a world (x, z) point into bird's-eye minimap canvas coordinates
 * centered on the player's position. Supports both Heading-Up (rotates with
 * player camera yaw so forward is always up) and North-Up orientation.
 */
export function projectWorldToMinimap(
  worldX: number,
  worldZ: number,
  playerX: number,
  playerZ: number,
  playerYaw: number,
  scale: number,
  width: number,
  height: number,
  northUp = false,
  edgePad = 9,
): ProjectedMinimapPoint {
  const dx = (worldX - playerX) * scale;
  const dz = (worldZ - playerZ) * scale;

  const angle = northUp ? 0 : playerYaw;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const rx = dx * cos - dz * sin;
  const ry = dx * sin + dz * cos;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const x = cx + rx;
  const y = cy + ry;

  const minX = edgePad;
  const maxX = width - edgePad;
  const minY = edgePad;
  const maxY = height - edgePad;
  const inBounds = x >= minX && x <= maxX && y >= minY && y <= maxY;

  if (inBounds) {
    return { x, y, inBounds: true, clampedX: x, clampedY: y };
  }

  // Clamp along the ray from center so off-screen markers point accurately toward the POI
  const halfW = Math.max(1, cx - edgePad);
  const halfH = Math.max(1, cy - edgePad);
  const scaleX = Math.abs(rx) > 1e-4 ? halfW / Math.abs(rx) : Infinity;
  const scaleY = Math.abs(ry) > 1e-4 ? halfH / Math.abs(ry) : Infinity;
  const t = Math.min(1, scaleX, scaleY);

  return {
    x,
    y,
    inBounds: false,
    clampedX: cx + rx * t,
    clampedY: cy + ry * t,
  };
}

/**
 * Returns the nearest San Francisco POIs (campuses, safe houses, landmarks)
 * sorted by distance from the player's current world coordinates.
 */
export function getNearbyPois(
  playerX: number,
  playerZ: number,
  maxDistance = 85,
  limit = 3,
  ownedPropertyIds: ReadonlySet<string> = new Set(),
): NearbyPoi[] {
  const results: NearbyPoi[] = [];
  for (let i = 0; i < SF_POIS.length; i++) {
    const poi = SF_POIS[i];
    const dx = poi.x - playerX;
    const dz = poi.z - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > maxDistance) continue;
    results.push({
      ...poi,
      distanceMeters: Math.round(dist),
      bearingRad: Math.atan2(dx, -dz),
      owned: poi.propertyId ? ownedPropertyIds.has(poi.propertyId) : false,
    });
  }
  results.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return results.slice(0, Math.max(0, limit));
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

/**
 * Converts camera yaw (0 = facing north/-Z, positive yaw rotates counter-clockwise)
 * into a 45-degree compass heading label.
 */
export function getCompassCardinal(playerYaw: number): string {
  // Forward direction is (-sin(yaw), -cos(yaw)); clockwise bearing from north is -yaw
  const deg = (((-playerYaw * 180) / Math.PI) % 360 + 360) % 360;
  const idx = Math.round(deg / 45) % 8;
  return CARDINALS[idx];
}
