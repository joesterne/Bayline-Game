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

export const CITY_MIN_X = -192;
export const BAY_WATERLINE_X = 68;
export const NORTH_BAY_WATERLINE_Z = -124;
export const CITY_MAX_Z = 204;
export const WORLD_HALF_EXTENT = 215;

export const GOLDEN_GATE_PARK_BOUNDS = {
  minX: -154,
  maxX: -98,
  minZ: -54,
  maxZ: 2,
} as const;

/**
 * Deterministic San Francisco terrain elevation function.
 * Keeps central avenues, SoMa, FiDi, Mission Bay, and Embarcadero gently graded,
 * while rising into Pacific Heights, Nob Hill, Presidio bluffs, and Twin Peaks in the west.
 */
export function groundHeightAt(x: number, z: number): number {
  // Bay & Pacific ocean water level outside peninsula seawalls
  if (x > BAY_WATERLINE_X + 4 || x < CITY_MIN_X - 4 || z < NORTH_BAY_WATERLINE_Z - 4) {
    return -1.4;
  }

  // Smooth coastal transition near Embarcadero, northern waterfront, and western ocean beach
  let coastFactor = 1;
  if (x > BAY_WATERLINE_X - 4) {
    const t = Math.max(0, Math.min(1, (BAY_WATERLINE_X + 4 - x) / 8));
    coastFactor = Math.min(coastFactor, t * t * (3 - 2 * t));
  }
  if (x < CITY_MIN_X + 6) {
    const t = Math.max(0, Math.min(1, (x - (CITY_MIN_X - 4)) / 10));
    coastFactor = Math.min(coastFactor, t * t * (3 - 2 * t));
  }
  if (z < NORTH_BAY_WATERLINE_Z + 4) {
    const t = Math.max(0, Math.min(1, (z - (NORTH_BAY_WATERLINE_Z - 4)) / 8));
    coastFactor = Math.min(coastFactor, t * t * (3 - 2 * t));
  }

  // Iconic broad SF hills: Nob Hill / Pacific Heights ridge + Twin Peaks summits + Potrero knoll
  const nobPacHill =
    8.2 * Math.exp(-(Math.pow((x + 56) / 42, 2) + Math.pow((z + 40) / 44, 2)));
  const presidioBluff =
    6.4 * Math.exp(-(Math.pow((x + 125) / 48, 2) + Math.pow((z + 82) / 36, 2)));
  const twinPeaksHill =
    12.5 * Math.exp(-(Math.pow((x + 132) / 44, 2) + Math.pow((z - 52) / 46, 2)));
  const potreroHill =
    4.5 * Math.exp(-(Math.pow((x + 36) / 36, 2) + Math.pow((z - 128) / 38, 2)));

  const subtleRoll = Math.sin(x * 0.032) * Math.cos(z * 0.032) * 0.32;
  const raw = Math.max(0, nobPacHill + presidioBluff + twinPeaksHill + potreroHill + subtleRoll);
  return coastFactor < 1 ? raw * coastFactor - (1 - coastFactor) * 1.4 : raw;
}

export function getDistrictName(x: number, z: number): string {
  if (z < -78) {
    if (x < -72) return 'Presidio Reserve';
    return 'Marina & Waterfront';
  }
  if (z < -42) {
    if (x > 46) return 'The Embarcadero';
    if (x < -82) return 'Presidio Reserve';
    if (x < -10) return 'Pacific Heights';
    return 'Marina & Waterfront';
  }
  if (z <= 22) {
    if (x > 46) return 'The Embarcadero';
    if (x < -82) return 'Golden Gate Park';
    if (x < -28) return 'Nob Hill';
    return 'Financial District';
  }
  if (z <= 96) {
    if (x > 46) return 'The Embarcadero';
    if (x < -92) return 'Twin Peaks';
    if (x < -28) return 'Mission District';
    return 'SoMa Tech Corridor';
  }
  if (x < -92) return 'Outer Sunset';
  if (x < -12) return 'Dogpatch';
  return 'Mission Bay';
}

export const SF_ROADS: RoadSegment[] = [
  // North-South Avenues (x = -162, -126, -90, -54, -18, 18, 54)
  { x1: -162, z1: -112, x2: -162, z2: 196, width: 11, name: '19th Ave' },
  { x1: -126, z1: -112, x2: -126, z2: 196, width: 11, name: 'Park Presidio Blvd' },
  { x1: -90, z1: -112, x2: -90, z2: 196, width: 11, name: 'Arguello Blvd' },
  { x1: -54, z1: -112, x2: -54, z2: 196, width: 11, name: 'Van Ness Ave' },
  { x1: -18, z1: -112, x2: -18, z2: 196, width: 11, name: 'Montgomery St' },
  { x1: 18, z1: -112, x2: 18, z2: 196, width: 12, name: 'Market Blvd' },
  { x1: 54, z1: -112, x2: 54, z2: 196, width: 13, name: 'The Embarcadero' },

  // East-West Cross Streets (z = -98, -62, -26, 10, 46, 80, 116, 152, 188)
  { x1: -184, z1: -98, x2: 60, z2: -98, width: 11, name: 'Marina Blvd' },
  { x1: -184, z1: -62, x2: 60, z2: -62, width: 11, name: 'Bay St' },
  { x1: -184, z1: -26, x2: 60, z2: -26, width: 11, name: 'California St' },
  { x1: -184, z1: 10, x2: 60, z2: 10, width: 12, name: 'Mission St' },
  { x1: -184, z1: 46, x2: 60, z2: 46, width: 11, name: 'Howard St' },
  { x1: -184, z1: 80, x2: 60, z2: 80, width: 11, name: 'Brannan St' },
  { x1: -184, z1: 116, x2: 60, z2: 116, width: 11, name: '16th St' },
  { x1: -184, z1: 152, x2: 60, z2: 152, width: 11, name: '20th St' },
  { x1: -184, z1: 188, x2: 60, z2: 188, width: 11, name: '24th St' },
];

export const SF_BUILDINGS: BuildingFootprint[] = [
  // ---- Financial District & SoMa Core Icons ----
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

  // ---- Embarcadero Waterfront Landmarks ----
  {
    id: 'b_ferry',
    name: 'Ferry Building',
    x: 64,
    z: -8,
    width: 7,
    depth: 32,
    height: 14,
    style: 'ferry',
    colorHex: 0xd9cdb8,
    accentHex: 0x9a7b4f,
  },
  {
    id: 'b_coit_tower',
    name: 'Coit Signal Tower',
    x: 36,
    z: -80,
    width: 13,
    depth: 13,
    height: 54,
    style: 'spire',
    colorHex: 0xdfd7c8,
    accentHex: 0xf59e0b,
  },
  {
    id: 'b_pier_27',
    name: 'Pier 27 Cruise Terminal',
    x: 64,
    z: -44,
    width: 7,
    depth: 26,
    height: 12,
    style: 'tech_glass',
    colorHex: 0x334155,
    accentHex: 0x38bdf8,
  },
  {
    id: 'b_oracle_pier',
    name: 'Pier 40 Marina Hub',
    x: 64,
    z: 63,
    width: 7,
    depth: 24,
    height: 11,
    style: 'showroom',
    colorHex: 0x263242,
    accentHex: 0x22d3ee,
  },

  // ---- SF Motors Showroom (SoMa) ----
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

  // ---- Real Estate Properties (Purchasable Safe Houses) ----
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

  // ---- Painted Ladies / Alamo Square Row on Nob Hill West ----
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

  // ---- Central FiDi / SoMa / Nob Hill Skyline Infill ----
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
    id: 'b_fidi_bay_1',
    name: 'North Beach Arcade',
    x: 0,
    z: -80,
    width: 16,
    depth: 16,
    height: 22,
    style: 'office',
    colorHex: 0xb8a38d,
  },
  {
    id: 'b_marina_flats',
    name: 'Chestnut Row',
    x: -36,
    z: -80,
    width: 16,
    depth: 16,
    height: 15,
    style: 'victorian',
    colorHex: 0xd8c3a5,
    accentHex: 0x52796f,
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

  // ---- Presidio Reserve & Northern Waterfront (NW Expansion) ----
  {
    id: 'b_presidio_palace',
    name: 'Palace of Fine Arts',
    x: -72,
    z: -80,
    width: 19,
    depth: 18,
    height: 26,
    style: 'residence',
    colorHex: 0xe6d4bc,
    accentHex: 0xc88a5b,
  },
  {
    id: 'b_presidio_tech',
    name: 'Presidio Annex',
    x: -108,
    z: -80,
    width: 18,
    depth: 17,
    height: 18,
    style: 'residence',
    colorHex: 0xd9cbb8,
    accentHex: 0x3b6e4c,
  },
  {
    id: 'b_presidio_barracks',
    name: 'Main Post Commons',
    x: -144,
    z: -80,
    width: 18,
    depth: 16,
    height: 14,
    style: 'office',
    colorHex: 0xc89d84,
    accentHex: 0x7c2d12,
  },
  {
    id: 'b_presidio_lookout',
    name: 'Battery Bluff',
    x: -178,
    z: -80,
    width: 15,
    depth: 17,
    height: 12,
    style: 'office',
    colorHex: 0x78828c,
  },
  {
    id: 'b_marina_waterfront_west',
    name: 'Crissy Bay Pavilion',
    x: -36,
    z: -112,
    width: 17,
    depth: 12,
    height: 12,
    style: 'showroom',
    colorHex: 0x334155,
    accentHex: 0x34d399,
  },
  {
    id: 'b_marina_yacht',
    name: 'St. Francis Yacht Club',
    x: 0,
    z: -112,
    width: 18,
    depth: 12,
    height: 11,
    style: 'residence',
    colorHex: 0xf1ece1,
    accentHex: 0x0284c7,
  },
  {
    id: 'b_marina_pier',
    name: 'Aquatic Park Annex',
    x: 36,
    z: -112,
    width: 17,
    depth: 12,
    height: 13,
    style: 'office',
    colorHex: 0xc9beae,
  },
  {
    id: 'b_presidio_fort',
    name: 'Fort Point Bunker',
    x: -108,
    z: -112,
    width: 18,
    depth: 12,
    height: 11,
    style: 'office',
    colorHex: 0x9b5a42,
  },
  {
    id: 'b_lands_end',
    name: 'Lands End Cliffhouse',
    x: -178,
    z: -44,
    width: 15,
    depth: 17,
    height: 14,
    style: 'victorian',
    colorHex: 0xdfd3c3,
    accentHex: 0x0f766e,
  },
  {
    id: 'b_clement_arcade',
    name: 'Clement Street Plaza',
    x: -108,
    z: -44,
    width: 18,
    depth: 17,
    height: 16,
    style: 'office',
    colorHex: 0xb2876d,
  },
  {
    id: 'b_richmond_rows',
    name: 'Inner Richmond Rows',
    x: -144,
    z: -44,
    width: 17,
    depth: 16,
    height: 13,
    style: 'victorian',
    colorHex: 0x94b0a8,
    accentHex: 0xfaf5ef,
  },

  // ---- Golden Gate Park & Western Neighborhoods ----
  {
    id: 'b_ggp_conservatory',
    name: 'Conservatory of Flowers',
    x: -108,
    z: -8,
    width: 20,
    depth: 14,
    height: 16,
    style: 'showroom',
    colorHex: 0xeaf4f4,
    accentHex: 0x22c55e,
  },
  {
    id: 'b_ggp_museum',
    name: 'de Young Tower',
    x: -144,
    z: -8,
    width: 16,
    depth: 16,
    height: 34,
    style: 'pyramid',
    colorHex: 0x8f6246,
    accentHex: 0xd97706,
  },
  {
    id: 'b_ocean_beach_pavilion',
    name: 'Ocean Beach Chalet',
    x: -178,
    z: -8,
    width: 15,
    depth: 18,
    height: 14,
    style: 'residence',
    colorHex: 0xd6c7b2,
    accentHex: 0x0ea5e9,
  },

  // ---- Twin Peaks & Outer Sunset (SW Expansion) ----
  {
    id: 'b_sutro_spire',
    name: 'Sutro Relay Spire',
    x: -144,
    z: 28,
    width: 15,
    depth: 15,
    height: 76,
    style: 'spire',
    colorHex: 0xd9e2ec,
    accentHex: 0xef4444,
  },
  {
    id: 'b_twin_peaks_obs',
    name: 'Twin Peaks Observatory',
    x: -108,
    z: 28,
    width: 18,
    depth: 16,
    height: 20,
    style: 'tech_glass',
    colorHex: 0x3f4e5f,
    accentHex: 0xf59e0b,
  },
  {
    id: 'b_haight_row',
    name: 'Haight Ashbury Row',
    x: -108,
    z: 63,
    width: 17,
    depth: 16,
    height: 13,
    style: 'victorian',
    colorHex: 0xb983b2,
    accentHex: 0xfef3c7,
  },
  {
    id: 'b_cole_valley',
    name: 'Cole Valley Flats',
    x: -144,
    z: 63,
    width: 17,
    depth: 15,
    height: 13,
    style: 'victorian',
    colorHex: 0x89a894,
    accentHex: 0xf8fafc,
  },
  {
    id: 'b_sunset_surf',
    name: 'Judah Surf Haus',
    x: -178,
    z: 28,
    width: 15,
    depth: 17,
    height: 12,
    style: 'residence',
    colorHex: 0x7ea8be,
    accentHex: 0xfbbf24,
  },
  {
    id: 'b_sunset_dunes',
    name: 'Outer Sunset Station',
    x: -178,
    z: 63,
    width: 15,
    depth: 16,
    height: 14,
    style: 'office',
    colorHex: 0xc29979,
  },
  {
    id: 'b_sunset_plaza',
    name: 'Noriega Market Hall',
    x: -144,
    z: 98,
    width: 18,
    depth: 17,
    height: 14,
    style: 'office',
    colorHex: 0xa48066,
  },
  {
    id: 'b_ucsf_research',
    name: 'Parnassus Med Center',
    x: -108,
    z: 98,
    width: 19,
    depth: 18,
    height: 32,
    style: 'tech_glass',
    colorHex: 0x3b4d63,
    accentHex: 0x38bdf8,
  },
  {
    id: 'b_west_portal',
    name: 'West Portal Arcade',
    x: -144,
    z: 134,
    width: 17,
    depth: 16,
    height: 15,
    style: 'office',
    colorHex: 0xb99d81,
  },
  {
    id: 'b_forest_hill',
    name: 'Forest Hill Manor',
    x: -108,
    z: 134,
    width: 17,
    depth: 16,
    height: 16,
    style: 'residence',
    colorHex: 0xe3d8c8,
    accentHex: 0x7c2d12,
  },
  {
    id: 'b_taraval_row',
    name: 'Taraval Flats',
    x: -178,
    z: 134,
    width: 15,
    depth: 16,
    height: 12,
    style: 'victorian',
    colorHex: 0x9eb7c2,
  },
  {
    id: 'b_sf_zoo_gate',
    name: 'Sloat Coastal Lodge',
    x: -144,
    z: 170,
    width: 18,
    depth: 15,
    height: 13,
    style: 'residence',
    colorHex: 0xc2b29b,
    accentHex: 0x2f6b4f,
  },
  {
    id: 'b_stonestown',
    name: 'Lakeshore Galleria',
    x: -108,
    z: 170,
    width: 19,
    depth: 16,
    height: 18,
    style: 'showroom',
    colorHex: 0x475569,
    accentHex: 0xf59e0b,
  },

  // ---- Mission Bay, Dogpatch & Southern Tech / Arena District (South Expansion) ----
  {
    id: 'b_city_hall',
    name: 'Civic Rotunda Hall',
    x: -72,
    z: 98,
    width: 19,
    depth: 18,
    height: 36,
    style: 'pyramid',
    colorHex: 0xded6c6,
    accentHex: 0xeab308,
  },
  {
    id: 'b_mission_bay_campus',
    name: 'Mission Bay BioHub',
    x: 0,
    z: 98,
    width: 19,
    depth: 17,
    height: 34,
    style: 'tech_glass',
    colorHex: 0x284359,
    accentHex: 0x10b981,
  },
  {
    id: 'b_mission_bay_arena',
    name: 'Bayfront Arena',
    x: 36,
    z: 134,
    width: 21,
    depth: 19,
    height: 26,
    style: 'showroom',
    colorHex: 0x1e293b,
    accentHex: 0x38bdf8,
  },
  {
    id: 'b_oracle_south_park',
    name: 'South Beach Exchange',
    x: 36,
    z: 98,
    width: 18,
    depth: 17,
    height: 28,
    style: 'office',
    colorHex: 0x4f5d6d,
  },
  {
    id: 'b_ucsf_mission_bay',
    name: 'Mission Bay Tower',
    x: 0,
    z: 134,
    width: 18,
    depth: 18,
    height: 46,
    style: 'spire',
    colorHex: 0x32526e,
    accentHex: 0x22d3ee,
  },
  {
    id: 'b_potrero_heights',
    name: 'Potrero Hill Lofts',
    x: -36,
    z: 98,
    width: 17,
    depth: 16,
    height: 17,
    style: 'office',
    colorHex: 0x9f755a,
  },
  {
    id: 'b_dogpatch_foundry',
    name: 'Dogpatch Foundry',
    x: -36,
    z: 134,
    width: 19,
    depth: 17,
    height: 21,
    style: 'office',
    colorHex: 0x7e4d3b,
    accentHex: 0xf97316,
  },
  {
    id: 'b_noe_valley',
    name: '24th St Brownstones',
    x: -72,
    z: 134,
    width: 17,
    depth: 16,
    height: 15,
    style: 'victorian',
    colorHex: 0xc2937d,
    accentHex: 0xfaf5ef,
  },
  {
    id: 'b_bernal_studios',
    name: 'Bernal Creek Studios',
    x: -72,
    z: 170,
    width: 17,
    depth: 15,
    height: 16,
    style: 'office',
    colorHex: 0x877b6f,
  },
  {
    id: 'b_dogpatch_warehouse',
    name: 'Pier 70 Tech Depot',
    x: 36,
    z: 170,
    width: 19,
    depth: 16,
    height: 18,
    style: 'tech_glass',
    colorHex: 0x2e3b48,
    accentHex: 0xf59e0b,
  },
  {
    id: 'b_india_basin',
    name: 'Bayview Innovation Lab',
    x: 0,
    z: 170,
    width: 18,
    depth: 16,
    height: 24,
    style: 'tech_glass',
    colorHex: 0x334155,
    accentHex: 0x38bdf8,
  },
  {
    id: 'b_cesar_chavez',
    name: 'Third St Exchange',
    x: -36,
    z: 170,
    width: 17,
    depth: 15,
    height: 19,
    style: 'office',
    colorHex: 0x5c6672,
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
  let outX = Math.max(CITY_MIN_X + 2, Math.min(BAY_WATERLINE_X - 2.2, x));
  let outZ = Math.max(NORTH_BAY_WATERLINE_Z + 4, Math.min(CITY_MAX_Z - 2, z));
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
