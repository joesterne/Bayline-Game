import { checkSpatialMissionProgress, getCityNewsImpact } from './economy';
import { getDistrictName, resolveWorldCollisions } from './sfMap';
import { EconomyState } from './types';

export type FastTravelKind = 'district' | 'safehouse';

export interface FastTravelNode {
  id: string;
  kind: FastTravelKind;
  name: string;
  shortLabel: string;
  district: string;
  x: number;
  z: number;
  yaw: number;
  baseFee: number;
  description: string;
  accentColor: string;
  propertyId?: string;
  propertyPrice?: number;
  unlocked: boolean;
}

export interface FastTravelQuote {
  node: FastTravelNode;
  distanceMeters: number;
  fee: number;
  isNearby: boolean;
  canTravel: boolean;
  reasonBlocked: string | null;
}

export interface FastTravelResult {
  ok: boolean;
  state: EconomyState;
  destination: FastTravelNode | null;
  feePaid: number;
  reason?: string;
}

export const DISTRICT_TRANSIT_HUBS: readonly Omit<FastTravelNode, 'unlocked'>[] = [
  {
    id: 'dist_fidi',
    kind: 'district',
    name: 'Financial District',
    shortLabel: 'FiDi',
    district: 'Financial District',
    x: 18,
    z: -20,
    yaw: Math.PI,
    baseFee: 45,
    description: 'Market Blvd & California St hub beside AetherAI Tower and Transamerica Spire.',
    accentColor: '#38bdf8',
  },
  {
    id: 'dist_embarcadero',
    kind: 'district',
    name: 'The Embarcadero',
    shortLabel: 'Embarcadero',
    district: 'The Embarcadero',
    x: 54,
    z: -8,
    yaw: -Math.PI / 2,
    baseFee: 55,
    description: 'Waterfront transit promenade outside the Ferry Building and Quantis Cloud HQ.',
    accentColor: '#22d3ee',
  },
  {
    id: 'dist_soma',
    kind: 'district',
    name: 'SoMa Tech Corridor',
    shortLabel: 'SoMa',
    district: 'SoMa Tech Corridor',
    x: 18,
    z: 46,
    yaw: Math.PI,
    baseFee: 40,
    description: 'Market & Howard SoMa hub near Bayline Robotics, Helios Bio Labs, and SF Motors.',
    accentColor: '#f97316',
  },
  {
    id: 'dist_nobhill',
    kind: 'district',
    name: 'Nob Hill',
    shortLabel: 'Nob Hill',
    district: 'Nob Hill',
    x: -54,
    z: -10,
    yaw: Math.PI / 2,
    baseFee: 65,
    description: 'Van Ness hillside cable-car stop overlooking the Painted Ladies row.',
    accentColor: '#f59e0b',
  },
  {
    id: 'dist_mission',
    kind: 'district',
    name: 'Mission District',
    shortLabel: 'Mission',
    district: 'Mission District',
    x: -54,
    z: 46,
    yaw: Math.PI / 2,
    baseFee: 60,
    description: 'Howard & Van Ness transit plaza serving Valencia Market and Mission startups.',
    accentColor: '#fb7185',
  },
  {
    id: 'dist_marina',
    kind: 'district',
    name: 'Marina & Waterfront',
    shortLabel: 'Marina',
    district: 'Marina & Waterfront',
    x: 18,
    z: -62,
    yaw: Math.PI,
    baseFee: 70,
    description: 'Bay St shoreline overlook facing the Golden Gate Bridge and Marina Greens.',
    accentColor: '#34d399',
  },
  {
    id: 'dist_pacheights',
    kind: 'district',
    name: 'Pacific Heights',
    shortLabel: 'Pac Heights',
    district: 'Pacific Heights',
    x: -54,
    z: -62,
    yaw: Math.PI / 2,
    baseFee: 85,
    description: 'Northwest ridge vista above Billionaire Row and Presidio approach.',
    accentColor: '#a78bfa',
  },
  {
    id: 'dist_presidio',
    kind: 'district',
    name: 'Presidio Reserve',
    shortLabel: 'Presidio',
    district: 'Presidio Reserve',
    x: -126,
    z: -98,
    yaw: Math.PI / 2,
    baseFee: 95,
    description: 'Northern coastal cypress bluffs near the Palace of Fine Arts and Golden Gate.',
    accentColor: '#4ade80',
  },
  {
    id: 'dist_ggpark',
    kind: 'district',
    name: 'Golden Gate Park',
    shortLabel: 'GG Park',
    district: 'Golden Gate Park',
    x: -126,
    z: -26,
    yaw: Math.PI / 2,
    baseFee: 80,
    description: 'Botanical Conservatory & de Young Tower hub nestled in the emerald park.',
    accentColor: '#22c55e',
  },
  {
    id: 'dist_twinpeaks',
    kind: 'district',
    name: 'Twin Peaks',
    shortLabel: 'Twin Peaks',
    district: 'Twin Peaks',
    x: -126,
    z: 46,
    yaw: -Math.PI / 2,
    baseFee: 90,
    description: 'High summit vista under Sutro Relay Spire with panoramic bay views.',
    accentColor: '#f87171',
  },
  {
    id: 'dist_missionbay',
    kind: 'district',
    name: 'Mission Bay',
    shortLabel: 'Mission Bay',
    district: 'Mission Bay',
    x: 18,
    z: 116,
    yaw: 0,
    baseFee: 70,
    description: '16th & Market southern transit plaza outside Bayfront Arena and BioHub.',
    accentColor: '#38bdf8',
  },
  {
    id: 'dist_dogpatch',
    kind: 'district',
    name: 'Dogpatch',
    shortLabel: 'Dogpatch',
    district: 'Dogpatch',
    x: -54,
    z: 152,
    yaw: 0,
    baseFee: 80,
    description: 'Southern brick warehouse district by Dogpatch Foundry and 20th St.',
    accentColor: '#fb923c',
  },
  {
    id: 'dist_sunset',
    kind: 'district',
    name: 'Outer Sunset',
    shortLabel: 'Sunset',
    district: 'Outer Sunset',
    x: -162,
    z: 116,
    yaw: Math.PI / 2,
    baseFee: 105,
    description: '19th Ave Pacific surf corridor and coastal dune avenue hub.',
    accentColor: '#60a5fa',
  },
];

export const NEARBY_FAST_TRAVEL_RADIUS = 13;

const SAFEHOUSE_SHORT_LABELS: Record<string, string> = {
  prop_studio: 'Studio',
  prop_mission: 'Mission Loft',
  prop_marina: 'Marina Home',
  prop_pacheights: 'Pac Estate',
};

export function buildFastTravelNodes(economy: EconomyState): FastTravelNode[] {
  const safehouseNodes: FastTravelNode[] = economy.properties.map((prop) => {
    const safeDrop = resolveWorldCollisions(prop.x - 2.5, prop.z + 10.6, 0.8);
    return {
      id: `safe_${prop.id}`,
      kind: 'safehouse',
      name: prop.name,
      shortLabel: SAFEHOUSE_SHORT_LABELS[prop.id] ?? prop.name,
      district: getDistrictName(safeDrop.x, safeDrop.z),
      x: safeDrop.x,
      z: safeDrop.z,
      yaw: Math.PI * 0.78,
      baseFee: 25,
      description: prop.owned
        ? `Private safehouse drop at ${prop.name}. Express owner transit rate; press E at door to rest & clear heat.`
        : `Locked safehouse in ${prop.district}. Purchase in Bay Realty to unlock private shuttle access.`,
      accentColor: '#10b981',
      propertyId: prop.id,
      propertyPrice: prop.price,
      unlocked: prop.owned,
    };
  });

  const districtNodes: FastTravelNode[] = DISTRICT_TRANSIT_HUBS.map((hub) => {
    const safeDrop = resolveWorldCollisions(hub.x, hub.z, 0.8);
    return {
      ...hub,
      x: safeDrop.x,
      z: safeDrop.z,
      unlocked: true,
    };
  });

  return [...safehouseNodes, ...districtNodes];
}

export function computeFastTravelFee(
  node: FastTravelNode,
  playerX: number,
  playerZ: number,
  storePriceMultiplier = 1,
): { distanceMeters: number; fee: number } {
  const distanceMeters = Math.round(Math.hypot(node.x - playerX, node.z - playerZ));
  const perMeter = node.kind === 'safehouse' ? 0.25 : 0.55;
  const rawFee = (node.baseFee + distanceMeters * perMeter) * storePriceMultiplier;
  const minFee = node.kind === 'safehouse' ? 20 : 35;
  const fee = Math.max(minFee, Math.round(rawFee / 5) * 5);
  return { distanceMeters, fee };
}

export function evaluateFastTravelQuote(
  economy: EconomyState,
  node: FastTravelNode,
  playerX: number,
  playerZ: number,
): FastTravelQuote {
  const impact = getCityNewsImpact(economy);
  const { distanceMeters, fee } = computeFastTravelFee(
    node,
    playerX,
    playerZ,
    impact.storePriceMultiplier,
  );
  const isNearby = distanceMeters <= NEARBY_FAST_TRAVEL_RADIUS;

  if (!node.unlocked) {
    return {
      node,
      distanceMeters,
      fee,
      isNearby,
      canTravel: false,
      reasonBlocked: 'Purchase safehouse in Bay Realty to unlock',
    };
  }
  if (isNearby) {
    return {
      node,
      distanceMeters,
      fee,
      isNearby: true,
      canTravel: false,
      reasonBlocked: 'You are already at this location',
    };
  }
  if (economy.cash < fee) {
    return {
      node,
      distanceMeters,
      fee,
      isNearby: false,
      canTravel: false,
      reasonBlocked: `Need $${fee.toLocaleString()} for transit fare`,
    };
  }

  return {
    node,
    distanceMeters,
    fee,
    isNearby: false,
    canTravel: true,
    reasonBlocked: null,
  };
}

export function executeFastTravel(
  state: EconomyState,
  destinationId: string,
  playerX: number,
  playerZ: number,
): FastTravelResult {
  const nodes = buildFastTravelNodes(state);
  const target = nodes.find((n) => n.id === destinationId);
  if (!target) {
    return { ok: false, state, destination: null, feePaid: 0, reason: 'Unknown destination' };
  }

  const quote = evaluateFastTravelQuote(state, target, playerX, playerZ);
  if (!quote.canTravel) {
    return {
      ok: false,
      state,
      destination: target,
      feePaid: 0,
      reason: quote.reasonBlocked ?? 'Fast travel unavailable',
    };
  }

  let nextState: EconomyState = {
    ...state,
    cash: state.cash - quote.fee,
    notifications: [
      ...state.notifications.slice(-3),
      {
        id: Date.now(),
        text: `Transit arrival: ${target.name} (-$${quote.fee})`,
        tone: 'neutral',
        createdAt: Date.now(),
      },
    ],
  };

  const missionCheck = checkSpatialMissionProgress(
    nextState,
    target.x,
    target.z,
    target.district,
  );
  nextState = missionCheck.state;

  return {
    ok: true,
    state: nextState,
    destination: target,
    feePaid: quote.fee,
  };
}
