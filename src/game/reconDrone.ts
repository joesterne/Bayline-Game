import { computeCityNewsImpact, getAdjustedStorePrice } from './news';
import { BuildingFootprint, groundHeightAt, SF_BUILDINGS } from './sfMap';
import {
  CampusReconSummary,
  CompanyId,
  DroneGuardMarker,
  DroneLaserGridMarker,
  DroneModeHudState,
  EconomyState,
  GuardArchetype,
  ReconState,
  SpottedGuardInfo,
} from './types';

export const DRONE_BATTERY_PACK_PRICE = 160;
export const DRONE_OPTICS_UPGRADE_PRICE = 1400;
export const DRONE_PULSE_BATTERY_COST = 8;
export const DRONE_SCOUT_HEAT_MULTIPLIER = 0.65; // -35% heist heat on scouted campuses

export interface ReconDroneSpecs {
  scanRadius: number;
  pulseScanRadius: number;
  batteryDrainPerSec: number;
  flightSpeed: number;
  verticalSpeed: number;
  maxRange: number;
  minAltitude: number;
  maxAltitude: number;
}

export interface SecurityLaserGridSpec {
  id: string;
  companyId: CompanyId;
  label: string;
  x: number;
  yOffset: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  beamCount: number;
  interior: boolean;
}

export const SECURITY_LASER_GRIDS: SecurityLaserGridSpec[] = [
  {
    id: 'laser_aether_vault',
    companyId: 'aether',
    label: 'AETHER Vault Grid',
    x: 0,
    yOffset: 2.2,
    z: -8,
    yaw: 0,
    width: 10.6,
    height: 3.4,
    beamCount: 4,
    interior: true,
  },
  {
    id: 'laser_aether_north',
    companyId: 'aether',
    label: 'AETHER North Dock',
    x: 0,
    yOffset: 1.9,
    z: -18.5,
    yaw: 0,
    width: 9.2,
    height: 2.8,
    beamCount: 3,
    interior: false,
  },
  {
    id: 'laser_quantis_vault',
    companyId: 'quantis',
    label: 'QUANT Server Grid',
    x: 36,
    yOffset: 2.2,
    z: -8,
    yaw: 0,
    width: 10.2,
    height: 3.4,
    beamCount: 4,
    interior: true,
  },
  {
    id: 'laser_quantis_west',
    companyId: 'quantis',
    label: 'QUANT Side Vault',
    x: 26.2,
    yOffset: 1.9,
    z: -8,
    yaw: Math.PI / 2,
    width: 8.6,
    height: 2.8,
    beamCount: 3,
    interior: false,
  },
  {
    id: 'laser_helios_vault',
    companyId: 'helios',
    label: 'HELIOS Bio Vault',
    x: 36,
    yOffset: 2.1,
    z: 28,
    yaw: 0,
    width: 10.4,
    height: 3.2,
    beamCount: 4,
    interior: true,
  },
  {
    id: 'laser_helios_north',
    companyId: 'helios',
    label: 'HELIOS North Lab',
    x: 36,
    yOffset: 1.9,
    z: 18.2,
    yaw: 0,
    width: 9.0,
    height: 2.8,
    beamCount: 3,
    interior: false,
  },
  {
    id: 'laser_bayline_vault',
    companyId: 'bayline',
    label: 'BAYL Vault Grid',
    x: 0,
    yOffset: 2.2,
    z: 28,
    yaw: 0,
    width: 10.6,
    height: 3.4,
    beamCount: 4,
    interior: true,
  },
  {
    id: 'laser_bayline_north',
    companyId: 'bayline',
    label: 'BAYL Rear Dock',
    x: 0,
    yOffset: 1.9,
    z: 17.4,
    yaw: 0,
    width: 9.2,
    height: 2.8,
    beamCount: 3,
    interior: false,
  },
];

export const DEFAULT_DRONE_MODE_HUD: DroneModeHudState = {
  active: false,
  thermalMode: false,
  battery: 100,
  batteryPacks: 2,
  upgradedOptics: false,
  altitudeMeters: 16,
  scanRadiusMeters: 28,
  distanceFromPlayerMeters: 0,
  maxRangeMeters: 145,
  droneX: 0,
  droneZ: 0,
  pulseActive: false,
  laserGridsDetected: 0,
  nearestCampusId: null,
  nearestCampusName: null,
  nearestCampusDistance: null,
};

let nextReconToastId = 80000;

function appendReconToast(
  state: EconomyState,
  text: string,
  tone: 'neutral' | 'cash' | 'alert' | 'secret',
): EconomyState['notifications'] {
  return [
    ...state.notifications.slice(-3),
    {
      id: nextReconToastId++,
      text,
      tone,
      createdAt: Date.now(),
    },
  ];
}

export function createInitialReconState(): ReconState {
  return {
    owned: true,
    upgradedOptics: false,
    battery: 100,
    batteryPacks: 2,
    spottedGuards: {},
    scoutedCampuses: {},
    totalScans: 0,
  };
}

export function getReconDroneSpecs(recon: ReconState): ReconDroneSpecs {
  if (recon.upgradedOptics) {
    return {
      scanRadius: 44,
      pulseScanRadius: 62,
      batteryDrainPerSec: 1.35,
      flightSpeed: 32,
      verticalSpeed: 18,
      maxRange: 175,
      minAltitude: 4,
      maxAltitude: 52,
    };
  }
  return {
    scanRadius: 28,
    pulseScanRadius: 42,
    batteryDrainPerSec: 2.0,
    flightSpeed: 26,
    verticalSpeed: 15,
    maxRange: 145,
    minAltitude: 5,
    maxAltitude: 42,
  };
}

export function formatGuardRoleLabel(archetype: GuardArchetype): string {
  switch (archetype) {
    case 'marksman':
      return 'Marksman';
    case 'juggernaut':
      return 'Juggernaut';
    case 'enforcer':
    default:
      return 'Enforcer';
  }
}

export function stepDroneBattery(battery: number, dt: number, drainPerSec: number): number {
  const safeDt = Math.max(0, dt);
  return Math.max(0, Math.min(100, battery - drainPerSec * safeDt));
}

export function clampDronePosition(
  playerX: number,
  playerZ: number,
  targetX: number,
  targetZ: number,
  maxRange: number,
): { x: number; z: number; distance: number; clamped: boolean } {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const dist = Math.hypot(dx, dz);
  if (dist <= maxRange || dist <= 0.0001) {
    return { x: targetX, z: targetZ, distance: dist, clamped: false };
  }
  const scale = maxRange / dist;
  return {
    x: playerX + dx * scale,
    z: playerZ + dz * scale,
    distance: maxRange,
    clamped: true,
  };
}

export function rechargeDroneBattery(
  state: EconomyState,
): { state: EconomyState; ok: boolean; error?: string } {
  if (!state.recon.owned) {
    return { state, ok: false, error: 'Recon drone not owned.' };
  }
  if (state.recon.battery >= 99.5) {
    return { state, ok: false, error: 'Drone battery is already at 100%.' };
  }
  if (state.recon.batteryPacks <= 0) {
    return { state, ok: false, error: 'No drone battery cells left. Buy cells in BayPhone Armory.' };
  }
  const next: EconomyState = {
    ...state,
    recon: {
      ...state.recon,
      battery: 100,
      batteryPacks: state.recon.batteryPacks - 1,
    },
    notifications: appendReconToast(state, 'SkyPulse Drone recharged to 100%', 'neutral'),
  };
  return { state: next, ok: true };
}

export function buyDroneBatteryPack(
  state: EconomyState,
): { state: EconomyState; ok: boolean; price: number; error?: string } {
  const impact = computeCityNewsImpact(state.newsFeed);
  const price = getAdjustedStorePrice(DRONE_BATTERY_PACK_PRICE, impact.storePriceMultiplier);
  if (state.cash < price) {
    return {
      state,
      ok: false,
      price,
      error: `Need $${price.toLocaleString()} for a Drone Battery Cell.`,
    };
  }
  const next: EconomyState = {
    ...state,
    cash: state.cash - price,
    recon: {
      ...state.recon,
      batteryPacks: state.recon.batteryPacks + 1,
      battery: state.recon.battery < 25 ? 100 : state.recon.battery,
    },
    notifications: appendReconToast(
      state,
      state.recon.battery < 25
        ? `Bought Drone Cell (-$${price}) — auto-charged drone to 100%`
        : `Bought Drone Battery Cell (-$${price})`,
      'cash',
    ),
  };
  return { state: next, ok: true, price };
}

export function buyDroneOpticsUpgrade(
  state: EconomyState,
): { state: EconomyState; ok: boolean; price: number; error?: string } {
  if (state.recon.upgradedOptics) {
    return { state, ok: false, price: 0, error: 'Long-Range Recon Optics already installed.' };
  }
  const impact = computeCityNewsImpact(state.newsFeed);
  const price = getAdjustedStorePrice(DRONE_OPTICS_UPGRADE_PRICE, impact.storePriceMultiplier);
  if (state.cash < price) {
    return {
      state,
      ok: false,
      price,
      error: `Need $${price.toLocaleString()} for Long-Range Recon Optics.`,
    };
  }
  const next: EconomyState = {
    ...state,
    cash: state.cash - price,
    recon: {
      ...state.recon,
      upgradedOptics: true,
      battery: 100,
    },
    notifications: appendReconToast(
      state,
      `Installed SkyPulse Mk-II Long-Range Optics (-$${price.toLocaleString()})`,
      'cash',
    ),
  };
  return { state: next, ok: true, price };
}

export interface ScanGuardSample {
  id: string;
  companyId: CompanyId;
  archetype: GuardArchetype;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alerted: boolean;
  ko: boolean;
  hidden?: boolean;
  occluded?: boolean;
}

export interface ScanCompanySample {
  id: CompanyId;
  name: string;
  x: number;
  z: number;
}

export function isSegmentBlockedByBuildings(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  buildings: readonly BuildingFootprint[] = SF_BUILDINGS,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const baseY = groundHeightAt(b.x, b.z) - 0.5;
    const minX = b.x - b.width * 0.5;
    const maxX = b.x + b.width * 0.5;
    const minY = baseY;
    const maxY = baseY + b.height + 0.5;
    const minZ = b.z - b.depth * 0.5;
    const maxZ = b.z + b.depth * 0.5;

    let tMin = -Infinity;
    let tMax = Infinity;

    // X slab
    if (Math.abs(dx) < 1e-6) {
      if (ax < minX || ax > maxX) continue;
    } else {
      const tx1 = (minX - ax) / dx;
      const tx2 = (maxX - ax) / dx;
      tMin = Math.max(tMin, Math.min(tx1, tx2));
      tMax = Math.min(tMax, Math.max(tx1, tx2));
    }

    // Y slab
    if (Math.abs(dy) < 1e-6) {
      if (ay < minY || ay > maxY) continue;
    } else {
      const ty1 = (minY - ay) / dy;
      const ty2 = (maxY - ay) / dy;
      tMin = Math.max(tMin, Math.min(ty1, ty2));
      tMax = Math.min(tMax, Math.max(ty1, ty2));
    }

    // Z slab
    if (Math.abs(dz) < 1e-6) {
      if (az < minZ || az > maxZ) continue;
    } else {
      const tz1 = (minZ - az) / dz;
      const tz2 = (maxZ - az) / dz;
      tMin = Math.max(tMin, Math.min(tz1, tz2));
      tMax = Math.min(tMax, Math.max(tz1, tz2));
    }

    if (tMax >= Math.max(tMin, 0.02) && tMin <= 0.97 && (tMin > 0.01 || tMax < 0.99)) {
      return true;
    }
  }

  return false;
}

export function evaluateDroneReconScan(params: {
  recon: ReconState;
  droneX: number;
  droneZ: number;
  scanRadius: number;
  guards: ScanGuardSample[];
  companies: ScanCompanySample[];
  dayNumber: number;
  gameTimeMinutes: number;
  isPulse?: boolean;
  thermalMode?: boolean;
}): {
  recon: ReconState;
  newlySpottedGuardIds: string[];
  newlyScoutedCompanyIds: CompanyId[];
  changed: boolean;
} {
  const {
    recon,
    droneX,
    droneZ,
    scanRadius,
    guards,
    companies,
    dayNumber,
    gameTimeMinutes,
    isPulse = false,
    thermalMode = false,
  } = params;

  let changed = isPulse;
  const nextSpotted: Record<string, SpottedGuardInfo> = { ...recon.spottedGuards };
  const nextScouted: Partial<Record<CompanyId, CampusReconSummary>> = { ...recon.scoutedCampuses };
  const newlySpottedGuardIds: string[] = [];
  const newlyScoutedCompanyIds: CompanyId[] = [];

  for (let i = 0; i < guards.length; i++) {
    const g = guards[i];
    if (g.ko) continue;
    if (!thermalMode && g.hidden && g.occluded) continue;
    const dist = Math.hypot(g.x - droneX, g.z - droneZ);
    if (dist <= scanRadius) {
      const wasSpotted = Boolean(nextSpotted[g.id]);
      const prev = nextSpotted[g.id];
      const coordsChanged =
        !prev ||
        Math.hypot(prev.x - g.x, prev.z - g.z) > 1.2 ||
        prev.alerted !== g.alerted ||
        Math.abs(prev.hp - g.hp) > 1;
      if (!wasSpotted) {
        newlySpottedGuardIds.push(g.id);
      }
      if (!wasSpotted || coordsChanged) {
        changed = true;
        nextSpotted[g.id] = {
          id: g.id,
          companyId: g.companyId,
          archetype: g.archetype,
          label: `${g.companyId.toUpperCase()} ${formatGuardRoleLabel(g.archetype)}`,
          x: Math.round(g.x * 10) / 10,
          z: Math.round(g.z * 10) / 10,
          hp: Math.round(g.hp),
          maxHp: Math.round(g.maxHp),
          alerted: g.alerted,
          spottedAtDay: dayNumber,
          spottedAtMinutes: Math.round(gameTimeMinutes),
        };
      }
    }
  }

  for (let i = 0; i < companies.length; i++) {
    const c = companies[i];
    const dist = Math.hypot(c.x - droneX, c.z - droneZ);
    const companySpottedIds = Object.values(nextSpotted)
      .filter((sg) => sg.companyId === c.id)
      .map((sg) => sg.id);

    const campusScoutRadius = isPulse
      ? Math.min(24, scanRadius * 0.8)
      : Math.min(16, scanRadius * 0.56);
    const campusInRange = dist <= campusScoutRadius;
    if (campusInRange) {
      const prevCampus = nextScouted[c.id];
      const wasScouted = Boolean(prevCampus?.scouted);
      const prevCount = prevCampus?.guardIds.length ?? 0;
      if (!wasScouted) {
        newlyScoutedCompanyIds.push(c.id);
      }
      if (!wasScouted || prevCount !== companySpottedIds.length || isPulse) {
        changed = true;
        nextScouted[c.id] = {
          companyId: c.id,
          scouted: true,
          guardIds: companySpottedIds,
          lastScoutedDay: dayNumber,
          lastScoutedMinutes: Math.round(gameTimeMinutes),
        };
      }
    }
  }

  if (!changed) {
    return {
      recon,
      newlySpottedGuardIds,
      newlyScoutedCompanyIds,
      changed: false,
    };
  }

  return {
    recon: {
      ...recon,
      spottedGuards: nextSpotted,
      scoutedCampuses: nextScouted,
      totalScans: recon.totalScans + (isPulse ? 1 : 0),
    },
    newlySpottedGuardIds,
    newlyScoutedCompanyIds,
    changed: true,
  };
}

export function projectGuardMarkerToHud(params: {
  id: string;
  companyId: CompanyId;
  archetype: GuardArchetype;
  label: string;
  hp: number;
  maxHp: number;
  alerted: boolean;
  spotted: boolean;
  distanceMeters: number;
  ndcX: number;
  ndcY: number;
  ndcZ: number;
  occluded?: boolean;
  hidden?: boolean;
}): DroneGuardMarker | null {
  if (params.ndcZ < -1 || params.ndcZ > 1) return null;
  if (Math.abs(params.ndcX) > 1.05 || Math.abs(params.ndcY) > 1.05) return null;

  const screenX = Math.max(7, Math.min(93, (params.ndcX * 0.5 + 0.5) * 100));
  const screenY = Math.max(10, Math.min(88, (-params.ndcY * 0.5 + 0.5) * 100));

  return {
    id: params.id,
    companyId: params.companyId,
    archetype: params.archetype,
    label: params.label,
    screenX,
    screenY,
    hpPct: Math.max(0, Math.min(100, Math.round((params.hp / Math.max(1, params.maxHp)) * 100))),
    distanceMeters: Math.round(params.distanceMeters),
    alerted: params.alerted,
    spotted: params.spotted,
    occluded: Boolean(params.occluded),
    hidden: Boolean(params.hidden),
  };
}

export function projectLaserGridMarkerToHud(params: {
  id: string;
  companyId: CompanyId;
  label: string;
  beamCount: number;
  distanceMeters: number;
  occluded: boolean;
  ndcX: number;
  ndcY: number;
  ndcZ: number;
}): DroneLaserGridMarker | null {
  if (params.ndcZ < -1 || params.ndcZ > 1) return null;
  if (Math.abs(params.ndcX) > 1.05 || Math.abs(params.ndcY) > 1.05) return null;

  const screenX = Math.max(7, Math.min(93, (params.ndcX * 0.5 + 0.5) * 100));
  const screenY = Math.max(10, Math.min(88, (-params.ndcY * 0.5 + 0.5) * 100));

  return {
    id: params.id,
    companyId: params.companyId,
    label: params.label,
    beamCount: params.beamCount,
    screenX,
    screenY,
    distanceMeters: Math.round(params.distanceMeters),
    occluded: params.occluded,
  };
}

export interface CampusReconBriefing {
  scouted: boolean;
  spottedGuards: SpottedGuardInfo[];
  heistHeatMultiplier: number;
  heatReductionPct: number;
  bonusLabel: string;
  summaryLine: string;
}

export function getCampusReconBriefing(
  economy: EconomyState,
  companyId: CompanyId,
): CampusReconBriefing {
  const spottedGuards = Object.values(economy.recon.spottedGuards).filter(
    (g) => g.companyId === companyId,
  );
  const campusSummary = economy.recon.scoutedCampuses[companyId];
  const scouted = Boolean(campusSummary?.scouted || spottedGuards.length > 0);

  if (!scouted) {
    return {
      scouted: false,
      spottedGuards: [],
      heistHeatMultiplier: 1,
      heatReductionPct: 0,
      bonusLabel: 'Unscouted Perimeter',
      summaryLine:
        'Deploy your Recon Drone from Inventory [I] to spot campus guards and cut heist Wanted Heat by 35%.',
    };
  }

  return {
    scouted: true,
    spottedGuards,
    heistHeatMultiplier: DRONE_SCOUT_HEAT_MULTIPLIER,
    heatReductionPct: 35,
    bonusLabel: '-35% Heist Heat (Drone Recon)',
    summaryLine:
      spottedGuards.length > 0
        ? `Drone tagged ${spottedGuards.length} security detail unit${spottedGuards.length === 1 ? '' : 's'} — patrol blindspots mapped for quieter exfiltration.`
        : 'Aerial perimeter mapped — entry and exfiltration vectors clear (-35% Wanted Heat).',
  };
}

export function getReconHeistHeatMultiplier(economy: EconomyState, companyId: CompanyId): number {
  return getCampusReconBriefing(economy, companyId).heistHeatMultiplier;
}
