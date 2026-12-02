import { SF_ROADS, RoadSegment } from './sfMap';
import { VehicleModelId } from './types';

export type TrafficArchetype =
  | 'waymo_ev'
  | 'sf_taxi'
  | 'tech_shuttle'
  | 'commuter_ev'
  | 'exec_suv'
  | 'muscle_gt'
  | 'hyper_ev';

export interface TrafficLane {
  index: number;
  roadName: string;
  axis: 'x' | 'z';
  dir: 1 | -1;
  /** Fixed road centerline coordinate (road X for 'z' roads, road Z for 'x' roads) */
  roadCenter: number;
  /** Offset lane coordinate for right-hand US traffic */
  laneCoord: number;
  minPos: number;
  maxPos: number;
  yaw: number;
}

export interface TrafficBlueprint {
  archetype: TrafficArchetype;
  modelId: VehicleModelId;
  name: string;
  bodyHex: number;
  accentHex: number;
  cruiseSpeed: number;
  topSpeed: number;
  acceleration: number;
  handling: number;
}

export interface TrafficAgentState {
  id: string;
  laneIndex: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  cruiseSpeed: number;
  isBraking: boolean;
  lastIntersectionKey: string;
  turnCooldown: number;
}

export interface TrafficObstacle {
  id?: string;
  x: number;
  z: number;
  radius: number;
  isPlayer?: boolean;
}

export interface TrafficSpawnPlacement {
  blueprint: TrafficBlueprint;
  laneIndex: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  x: number;
  z: number;
  yaw: number;
}

export const TRAFFIC_CONFIG = {
  TARGET_TRAFFIC_COUNT: 18,
  LANE_OFFSET: 2.35,
  MIN_SPAWN_HEADWAY: 14.5,
  MIN_PLAYER_RESPAWN_DIST: 26,
  MAX_PLAYER_RESPAWN_DIST: 102,
  DESPAWN_RADIUS: 124,
  ROAD_END_MARGIN: 3,
} as const;

const ARCHETYPE_PALETTES: Record<
  TrafficArchetype,
  {
    weight: number;
    modelId: VehicleModelId;
    names: string[];
    bodies: number[];
    accents: number[];
    cruiseRange: [number, number];
    topSpeed: number;
    acceleration: number;
    handling: number;
  }
> = {
  commuter_ev: {
    weight: 30,
    modelId: 'commuter_ev',
    names: ['Bay Commuter EV', 'Mission Sedan', 'Marina Hatchback', 'Pacific Compact'],
    bodies: [0x475569, 0x3b82f6, 0x94a3b8, 0xe2e8f0, 0x0f766e, 0x7c2d12, 0x334155],
    accents: [0xcbd5e1, 0x1e293b, 0x38bdf8],
    cruiseRange: [9.0, 12.2],
    topSpeed: 28,
    acceleration: 19,
    handling: 2.4,
  },
  waymo_ev: {
    weight: 18,
    modelId: 'commuter_ev',
    names: ['Bay Autonomous EV', 'SF RoboTaxi EV'],
    bodies: [0xf8fafc, 0xf1f5f9],
    accents: [0x38bdf8, 0x0ea5e9],
    cruiseRange: [8.8, 10.6],
    topSpeed: 26,
    acceleration: 18,
    handling: 2.5,
  },
  sf_taxi: {
    weight: 15,
    modelId: 'commuter_ev',
    names: ['SF Yellow Cab', 'Bayline Taxi'],
    bodies: [0xeab308, 0xf59e0b],
    accents: [0x18181b],
    cruiseRange: [9.8, 12.8],
    topSpeed: 29,
    acceleration: 20,
    handling: 2.5,
  },
  tech_shuttle: {
    weight: 12,
    modelId: 'exec_suv',
    names: ['SoMa Tech Shuttle', 'Bay Transit Van', 'Peninsula Commuter Van'],
    bodies: [0x1e293b, 0x334155, 0x0f172a],
    accents: [0x14b8a6, 0x38bdf8],
    cruiseRange: [7.8, 9.8],
    topSpeed: 25,
    acceleration: 16,
    handling: 2.0,
  },
  exec_suv: {
    weight: 12,
    modelId: 'exec_suv',
    names: ['FiDi Black SUV', 'Nob Hill Crossover', 'Embarcadero SUV'],
    bodies: [0x18181b, 0x1e3a5f, 0x3f3f46, 0x78716c],
    accents: [0x94a3b8, 0xd4d4d8],
    cruiseRange: [8.8, 11.4],
    topSpeed: 30,
    acceleration: 18,
    handling: 2.1,
  },
  muscle_gt: {
    weight: 9,
    modelId: 'muscle_gt',
    names: ['Pacific Fastback', 'Twin Peaks GT', 'Golden Gate Coupe'],
    bodies: [0x166534, 0xd97706, 0x1d4ed8, 0x991b1b],
    accents: [0xe2e8f0, 0xf8fafc, 0x18181b],
    cruiseRange: [10.8, 13.8],
    topSpeed: 36,
    acceleration: 22,
    handling: 2.6,
  },
  hyper_ev: {
    weight: 4,
    modelId: 'hyper_ev',
    names: ['Founder Hyper EV', 'Sand Hill Roadster'],
    bodies: [0xdc2626, 0xf97316, 0x0284c7, 0xf8fafc],
    accents: [0xfacc15, 0x18181b, 0x38bdf8],
    cruiseRange: [11.8, 14.5],
    topSpeed: 44,
    acceleration: 25,
    handling: 2.8,
  },
};

const ARCHETYPE_ORDER: TrafficArchetype[] = [
  'commuter_ev',
  'waymo_ev',
  'sf_taxi',
  'tech_shuttle',
  'exec_suv',
  'muscle_gt',
  'hyper_ev',
];

const TOTAL_WEIGHT = ARCHETYPE_ORDER.reduce((sum, k) => sum + ARCHETYPE_PALETTES[k].weight, 0);

/**
 * Right-hand US lane coordinate for a given road segment and travel direction.
 * Coordinate convention: -Z is North, +Z is South, +X is East, -X is West.
 */
export function laneCoordForRoad(axis: 'x' | 'z', roadCenter: number, dir: 1 | -1): number {
  const offset = TRAFFIC_CONFIG.LANE_OFFSET;
  if (axis === 'z') {
    // Southbound (+Z): right side is West (-X). Northbound (-Z): right side is East (+X).
    return dir > 0 ? roadCenter - offset : roadCenter + offset;
  }
  // Eastbound (+X): right side is South (+Z). Westbound (-X): right side is North (-Z).
  return dir > 0 ? roadCenter + offset : roadCenter - offset;
}

export function yawForLane(axis: 'x' | 'z', dir: 1 | -1): number {
  if (axis === 'z') return dir > 0 ? 0 : Math.PI;
  return dir > 0 ? Math.PI / 2 : -Math.PI / 2;
}

let cachedLanes: TrafficLane[] | null = null;

/**
 * Builds the 18 directional main-road lanes derived directly from SF_ROADS.
 */
export function getMainRoadLanes(): TrafficLane[] {
  if (cachedLanes) return cachedLanes;
  const lanes: TrafficLane[] = [];
  const margin = TRAFFIC_CONFIG.ROAD_END_MARGIN;

  for (const road of SF_ROADS) {
    const isNS = Math.abs(road.x1 - road.x2) < 0.01;
    const axis: 'x' | 'z' = isNS ? 'z' : 'x';
    const roadCenter = isNS ? road.x1 : road.z1;
    const minPos = (isNS ? Math.min(road.z1, road.z2) : Math.min(road.x1, road.x2)) + margin;
    const maxPos = (isNS ? Math.max(road.z1, road.z2) : Math.max(road.x1, road.x2)) - margin;

    for (const dir of [1, -1] as const) {
      lanes.push({
        index: lanes.length,
        roadName: road.name,
        axis,
        dir,
        roadCenter,
        laneCoord: laneCoordForRoad(axis, roadCenter, dir),
        minPos,
        maxPos,
        yaw: yawForLane(axis, dir),
      });
    }
  }

  cachedLanes = lanes;
  return lanes;
}

export interface RoadIntersection {
  key: string;
  x: number;
  z: number;
  nsRoad: RoadSegment;
  ewRoad: RoadSegment;
}

let cachedIntersections: RoadIntersection[] | null = null;

export function getRoadIntersections(): RoadIntersection[] {
  if (cachedIntersections) return cachedIntersections;
  const nsRoads = SF_ROADS.filter((r) => Math.abs(r.x1 - r.x2) < 0.01);
  const ewRoads = SF_ROADS.filter((r) => Math.abs(r.z1 - r.z2) < 0.01);
  const out: RoadIntersection[] = [];

  for (const ns of nsRoads) {
    for (const ew of ewRoads) {
      const ix = ns.x1;
      const iz = ew.z1;
      if (
        ix >= Math.min(ew.x1, ew.x2) &&
        ix <= Math.max(ew.x1, ew.x2) &&
        iz >= Math.min(ns.z1, ns.z2) &&
        iz <= Math.max(ns.z1, ns.z2)
      ) {
        out.push({
          key: `${ix},${iz}`,
          x: ix,
          z: iz,
          nsRoad: ns,
          ewRoad: ew,
        });
      }
    }
  }
  cachedIntersections = out;
  return out;
}

export function rollTrafficBlueprint(rng: () => number = Math.random): TrafficBlueprint {
  let roll = rng() * TOTAL_WEIGHT;
  let chosen: TrafficArchetype = 'commuter_ev';
  for (const arch of ARCHETYPE_ORDER) {
    roll -= ARCHETYPE_PALETTES[arch].weight;
    if (roll <= 0) {
      chosen = arch;
      break;
    }
  }
  const spec = ARCHETYPE_PALETTES[chosen];
  const name = spec.names[Math.floor(rng() * spec.names.length) % spec.names.length];
  const bodyHex = spec.bodies[Math.floor(rng() * spec.bodies.length) % spec.bodies.length];
  const accentHex = spec.accents[Math.floor(rng() * spec.accents.length) % spec.accents.length];
  const cruiseSpeed =
    spec.cruiseRange[0] + rng() * (spec.cruiseRange[1] - spec.cruiseRange[0]);

  return {
    archetype: chosen,
    modelId: spec.modelId,
    name,
    bodyHex,
    accentHex,
    cruiseSpeed,
    topSpeed: spec.topSpeed,
    acceleration: spec.acceleration,
    handling: spec.handling,
  };
}

function isSpotClear(
  x: number,
  z: number,
  occupied: Array<{ x: number; z: number }>,
  minDist: number,
): boolean {
  const minDistSq = minDist * minDist;
  for (let i = 0; i < occupied.length; i++) {
    const dx = occupied[i].x - x;
    const dz = occupied[i].z - z;
    if (dx * dx + dz * dz < minDistSq) return false;
  }
  return true;
}

/**
 * Generates the initial procedural San Francisco traffic fleet across all main roads.
 * Guarantees immediate visible city traffic near Market Blvd & Mission St while keeping
 * PLAYER_SPAWN and parked cars clear.
 */
export function createInitialTrafficFleet(
  playerX: number,
  playerZ: number,
  existingOccupied: Array<{ x: number; z: number }> = [],
  count: number = TRAFFIC_CONFIG.TARGET_TRAFFIC_COUNT,
  rng: () => number = Math.random,
): TrafficSpawnPlacement[] {
  const lanes = getMainRoadLanes();
  const occupied = [...existingOccupied, { x: playerX, z: playerZ }];
  const placements: TrafficSpawnPlacement[] = [];

  // Curated hero-vista starter slots on Market Blvd, Mission St, California St & Embarcadero
  // so traffic density is immediately visible from frame 1 (using procedural vehicle blueprints).
  const vistaHints: Array<{ roadName: string; dir: 1 | -1; along: number }> = [
    { roadName: 'Market Blvd', dir: 1, along: -8 },     // oncoming southbound on Market Blvd
    { roadName: 'Market Blvd', dir: -1, along: -24 },   // northbound ahead on Market Blvd
    { roadName: 'Mission St', dir: 1, along: 6 },       // crossing eastbound at Mission St ahead
    { roadName: 'Mission St', dir: -1, along: 34 },     // crossing westbound toward Market Blvd
    { roadName: 'California St', dir: -1, along: 24 },  // FiDi cross street ahead
    { roadName: 'The Embarcadero', dir: 1, along: -18 },
  ];

  for (const hint of vistaHints) {
    if (placements.length >= count) break;
    const lane = lanes.find((l) => l.roadName === hint.roadName && l.dir === hint.dir);
    if (!lane) continue;
    const x = lane.axis === 'z' ? lane.laneCoord : hint.along;
    const z = lane.axis === 'z' ? hint.along : lane.laneCoord;
    if (!isSpotClear(x, z, occupied, 10)) continue;
    placements.push({
      blueprint: rollTrafficBlueprint(rng),
      laneIndex: lane.index,
      axis: lane.axis,
      dir: lane.dir,
      laneCoord: lane.laneCoord,
      x,
      z,
      yaw: lane.yaw,
    });
    occupied.push({ x, z });
  }

  // Fill remaining citywide traffic procedurally across all 18 main-road lanes
  let attempts = 0;
  while (placements.length < count && attempts < count * 20) {
    attempts++;
    const lane = lanes[Math.floor(rng() * lanes.length) % lanes.length];
    const span = lane.maxPos - lane.minPos;
    const along = lane.minPos + (0.08 + rng() * 0.84) * span;
    const x = lane.axis === 'z' ? lane.laneCoord : along;
    const z = lane.axis === 'z' ? along : lane.laneCoord;

    // Keep immediate spawn bubble clear
    if (Math.hypot(x - playerX, z - playerZ) < 13) continue;
    if (!isSpotClear(x, z, occupied, TRAFFIC_CONFIG.MIN_SPAWN_HEADWAY)) continue;

    placements.push({
      blueprint: rollTrafficBlueprint(rng),
      laneIndex: lane.index,
      axis: lane.axis,
      dir: lane.dir,
      laneCoord: lane.laneCoord,
      x,
      z,
      yaw: lane.yaw,
    });
    occupied.push({ x, z });
  }

  return placements;
}

/**
 * Picks a procedural respawn placement on a main SF road at a natural distance from the player
 * (used when recycling out-of-bounds vehicles or replenishing hijacked traffic).
 */
export function pickProceduralTrafficSpawn(
  playerX: number,
  playerZ: number,
  occupied: Array<{ x: number; z: number }>,
  rng: () => number = Math.random,
): TrafficSpawnPlacement | null {
  const lanes = getMainRoadLanes();

  for (let attempt = 0; attempt < 48; attempt++) {
    const lane = lanes[Math.floor(rng() * lanes.length) % lanes.length];
    // Prefer spawning near road entry edges so cars enter the city naturally, or mid-corridor beyond view bubble
    const fromEdge = attempt < 28;
    let along: number;
    if (fromEdge) {
      along = lane.dir > 0 ? lane.minPos + rng() * 14 : lane.maxPos - rng() * 14;
    } else {
      along = lane.minPos + rng() * (lane.maxPos - lane.minPos);
    }
    const x = lane.axis === 'z' ? lane.laneCoord : along;
    const z = lane.axis === 'z' ? along : lane.laneCoord;

    const distToPlayer = Math.hypot(x - playerX, z - playerZ);
    if (
      distToPlayer < TRAFFIC_CONFIG.MIN_PLAYER_RESPAWN_DIST ||
      distToPlayer > TRAFFIC_CONFIG.MAX_PLAYER_RESPAWN_DIST
    ) {
      continue;
    }
    if (!isSpotClear(x, z, occupied, TRAFFIC_CONFIG.MIN_SPAWN_HEADWAY)) continue;

    return {
      blueprint: rollTrafficBlueprint(rng),
      laneIndex: lane.index,
      axis: lane.axis,
      dir: lane.dir,
      laneCoord: lane.laneCoord,
      x,
      z,
      yaw: lane.yaw,
    };
  }

  // Fallback: any clear edge slot anywhere on the road network
  for (let attempt = 0; attempt < 24; attempt++) {
    const lane = lanes[Math.floor(rng() * lanes.length) % lanes.length];
    const along = lane.dir > 0 ? lane.minPos + 4 : lane.maxPos - 4;
    const x = lane.axis === 'z' ? lane.laneCoord : along;
    const z = lane.axis === 'z' ? along : lane.laneCoord;
    if (Math.hypot(x - playerX, z - playerZ) < 18) continue;
    if (!isSpotClear(x, z, occupied, 11)) continue;
    return {
      blueprint: rollTrafficBlueprint(rng),
      laneIndex: lane.index,
      axis: lane.axis,
      dir: lane.dir,
      laneCoord: lane.laneCoord,
      x,
      z,
      yaw: lane.yaw,
    };
  }

  return null;
}

/**
 * Evaluates headway distance ahead of a traffic vehicle against other vehicles and the player
 * so traffic smoothly slows down, stops for obstacles, and activates brake lights.
 */
export function computeTrafficTargetSpeed(
  agent: TrafficAgentState,
  obstacles: TrafficObstacle[],
  weatherSpeedMult: number,
): { targetSpeed: number; isBraking: boolean } {
  const desiredCruise = agent.cruiseSpeed * weatherSpeedMult;
  const fwdX = agent.axis === 'z' ? 0 : agent.dir;
  const fwdZ = agent.axis === 'z' ? agent.dir : 0;

  let minForwardClearance = Infinity;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.id && obs.id === agent.id) continue;
    const dx = obs.x - agent.x;
    const dz = obs.z - agent.z;

    const forward = dx * fwdX + dz * fwdZ;
    if (forward <= 0.5 || forward > 17.5) continue;

    // Lateral distance perpendicular to lane heading
    const lateral = Math.abs(dx * -fwdZ + dz * fwdX);
    const corridorHalfWidth = obs.isPlayer ? 2.4 : 2.25;
    if (lateral > corridorHalfWidth + obs.radius * 0.45) continue;

    const bumperGap = forward - obs.radius;
    if (bumperGap < minForwardClearance) {
      minForwardClearance = bumperGap;
    }
  }

  const stopGap = 5.4;
  const slowGap = 14.5;

  if (minForwardClearance <= stopGap) {
    return { targetSpeed: 0, isBraking: true };
  }
  if (minForwardClearance < slowGap) {
    const t = (minForwardClearance - stopGap) / (slowGap - stopGap);
    const scaled = desiredCruise * Math.max(0, Math.min(1, t * t));
    return { targetSpeed: scaled, isBraking: scaled < agent.speed - 0.6 || t < 0.55 };
  }

  return { targetSpeed: desiredCruise, isBraking: false };
}

function normalizeAngleDelta(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Advances a traffic vehicle along SF's main road network, handling smooth speed damping,
 * procedural turning at intersections, lateral lane centering, and road boundary wrap/recycle.
 */
export function stepTrafficVehicle(
  agent: TrafficAgentState,
  dt: number,
  targetSpeed: number,
  isBraking: boolean,
  rng: () => number = Math.random,
): { movedDistance: number; needsRespawn: boolean; turned: boolean } {
  const lanes = getMainRoadLanes();
  const currentLane = lanes[agent.laneIndex] ?? lanes[0];

  // Smooth acceleration / heavier braking
  const accelRate = targetSpeed < agent.speed ? 7.5 : 3.2;
  agent.speed += (targetSpeed - agent.speed) * (1 - Math.exp(-accelRate * dt));
  if (targetSpeed === 0 && agent.speed < 0.15) agent.speed = 0;
  agent.isBraking = isBraking || (targetSpeed < agent.speed - 0.8 && agent.speed > 0.4);

  const move = agent.speed * dt;
  if (agent.turnCooldown > 0) {
    agent.turnCooldown = Math.max(0, agent.turnCooldown - dt);
  }

  // Advance along primary lane axis & smoothly converge laterally toward right-hand laneCoord
  const lateralRate = 1 - Math.exp(-5.5 * dt);
  if (agent.axis === 'z') {
    agent.z += agent.dir * move;
    agent.x += (agent.laneCoord - agent.x) * lateralRate;
  } else {
    agent.x += agent.dir * move;
    agent.z += (agent.laneCoord - agent.z) * lateralRate;
  }

  // Smoothly damp visual yaw toward lane heading
  const targetYaw = yawForLane(agent.axis, agent.dir);
  agent.yaw += normalizeAngleDelta(targetYaw, agent.yaw) * (1 - Math.exp(-7.5 * dt));

  // Intersection decision logic: allow smooth left/right turns onto intersecting main roads
  let turned = false;
  if (agent.speed > 1.2 && agent.turnCooldown <= 0) {
    const intersections = getRoadIntersections();
    for (let i = 0; i < intersections.length; i++) {
      const inter = intersections[i];
      if (inter.key === agent.lastIntersectionKey) continue;

      const distToCenter = Math.hypot(agent.x - inter.x, agent.z - inter.z);
      if (distToCenter < 3.6) {
        agent.lastIntersectionKey = inter.key;
        agent.turnCooldown = 2.6;

        // Gather candidate perpendicular outgoing lanes that have room ahead
        const perpAxis: 'x' | 'z' = agent.axis === 'z' ? 'x' : 'z';
        const perpCenter = perpAxis === 'z' ? inter.x : inter.z;
        const alongAtInter = perpAxis === 'z' ? inter.z : inter.x;

        const candidates = lanes.filter((l) => {
          if (l.axis !== perpAxis || Math.abs(l.roadCenter - perpCenter) > 0.5) return false;
          const remaining = l.dir > 0 ? l.maxPos - alongAtInter : alongAtInter - l.minPos;
          return remaining > 22;
        });

        // 55% go straight (if straight has room), 45% turn onto perpendicular avenue/street
        const straightRemaining =
          currentLane.dir > 0
            ? currentLane.maxPos - (agent.axis === 'z' ? agent.z : agent.x)
            : (agent.axis === 'z' ? agent.z : agent.x) - currentLane.minPos;

        const mustTurn = straightRemaining < 18 && candidates.length > 0;
        if (candidates.length > 0 && (mustTurn || rng() < 0.42)) {
          const picked = candidates[Math.floor(rng() * candidates.length) % candidates.length];
          agent.laneIndex = picked.index;
          agent.axis = picked.axis;
          agent.dir = picked.dir;
          agent.laneCoord = picked.laneCoord;
          turned = true;
        }
        break;
      }
    }
  }

  // Check road bounds for recycling
  const activeLane = lanes[agent.laneIndex] ?? currentLane;
  const posAlong = activeLane.axis === 'z' ? agent.z : agent.x;
  const outOfBounds =
    (activeLane.dir > 0 && posAlong > activeLane.maxPos) ||
    (activeLane.dir < 0 && posAlong < activeLane.minPos);

  return {
    movedDistance: move,
    needsRespawn: outOfBounds,
    turned,
  };
}
