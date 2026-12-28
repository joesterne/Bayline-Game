import { CompanyId, DailyMission } from './types';

export interface ReputationTier {
  title: string;
  minRep: number;
}

export const REPUTATION_TIERS: readonly ReputationTier[] = [
  { title: 'New Arrival', minRep: 0 },
  { title: 'Street Runner', minRep: 90 },
  { title: 'SoMa Fixer', minRep: 220 },
  { title: 'Bay Area Syndicate', minRep: 420 },
  { title: 'San Francisco Legend', minRep: 700 },
] as const;

export function getReputationTier(reputation: number): {
  current: ReputationTier;
  next: ReputationTier | null;
  progressPct: number;
} {
  let idx = 0;
  for (let i = 0; i < REPUTATION_TIERS.length; i++) {
    if (reputation >= REPUTATION_TIERS[i].minRep) {
      idx = i;
    }
  }
  const current = REPUTATION_TIERS[idx];
  const next = REPUTATION_TIERS[idx + 1] ?? null;
  if (!next) {
    return { current, next: null, progressPct: 100 };
  }
  const span = Math.max(1, next.minRep - current.minRep);
  const pct = Math.max(0, Math.min(100, ((reputation - current.minRep) / span) * 100));
  return { current, next, progressPct: pct };
}

interface MissionTemplate {
  key: string;
  kind: DailyMission['kind'];
  category: DailyMission['category'];
  title: string;
  description: string;
  locationLabel: string;
  targetDistrict?: string;
  targetCompanyId?: CompanyId;
  targetX?: number;
  targetZ?: number;
  goal: number;
  baseCash: number;
  baseRep: number;
}

const COURIER_TEMPLATES: MissionTemplate[] = [
  {
    key: 'deliver_mission',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver package to Mission District',
    description: 'Drive or run an encrypted prototype parcel south-west into the Mission District.',
    locationLabel: 'Mission District',
    targetDistrict: 'Mission District',
    targetX: -46,
    targetZ: 54,
    goal: 1,
    baseCash: 1450,
    baseRep: 45,
  },
  {
    key: 'deliver_pacheights',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver hardware drive to Pacific Heights',
    description: 'Carry an unlisted investor briefing up the northwest hills into Pacific Heights.',
    locationLabel: 'Pacific Heights',
    targetDistrict: 'Pacific Heights',
    targetX: -36,
    targetZ: -52,
    goal: 1,
    baseCash: 1750,
    baseRep: 55,
  },
  {
    key: 'deliver_embarcadero',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Drop off courier case at The Embarcadero',
    description: 'Deliver a sealed waterfront courier case near the Ferry Building promenade.',
    locationLabel: 'The Embarcadero',
    targetDistrict: 'The Embarcadero',
    targetX: 54,
    targetZ: -8,
    goal: 1,
    baseCash: 1300,
    baseRep: 40,
  },
  {
    key: 'deliver_nobhill',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver burner phone to Nob Hill',
    description: 'Drop off an untraceable BayPhone handset along the Painted Ladies ridge in Nob Hill.',
    locationLabel: 'Nob Hill',
    targetDistrict: 'Nob Hill',
    targetX: -44,
    targetZ: -10,
    goal: 1,
    baseCash: 1500,
    baseRep: 45,
  },
  {
    key: 'deliver_marina',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver optics kit to Marina & Waterfront',
    description: 'Haul a compact sensor kit up to the northern bayfront in Marina & Waterfront.',
    locationLabel: 'Marina & Waterfront',
    targetDistrict: 'Marina & Waterfront',
    targetX: 28,
    targetZ: -54,
    goal: 1,
    baseCash: 1650,
    baseRep: 50,
  },
  {
    key: 'deliver_presidio',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver encrypted crate to Presidio Reserve',
    description: 'Cross the northern bluffs past the Palace of Fine Arts into Presidio Reserve.',
    locationLabel: 'Presidio Reserve',
    targetDistrict: 'Presidio Reserve',
    targetX: -126,
    targetZ: -98,
    goal: 1,
    baseCash: 1950,
    baseRep: 60,
  },
  {
    key: 'deliver_ggpark',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver botanical vial to Golden Gate Park',
    description: 'Cut west through the city avenues to the Conservatory drop point in Golden Gate Park.',
    locationLabel: 'Golden Gate Park',
    targetDistrict: 'Golden Gate Park',
    targetX: -126,
    targetZ: -26,
    goal: 1,
    baseCash: 1800,
    baseRep: 55,
  },
  {
    key: 'deliver_twinpeaks',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver relay transceiver to Twin Peaks',
    description: 'Climb the western summit roads below Sutro Relay Spire in Twin Peaks.',
    locationLabel: 'Twin Peaks',
    targetDistrict: 'Twin Peaks',
    targetX: -126,
    targetZ: 46,
    goal: 1,
    baseCash: 2100,
    baseRep: 65,
  },
  {
    key: 'deliver_missionbay',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver VIP pass to Mission Bay Arena',
    description: 'Race south down Market & 16th St to the waterfront biotech plaza in Mission Bay.',
    locationLabel: 'Mission Bay',
    targetDistrict: 'Mission Bay',
    targetX: 18,
    targetZ: 116,
    goal: 1,
    baseCash: 1700,
    baseRep: 50,
  },
  {
    key: 'deliver_dogpatch',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver prototype rig to Dogpatch Foundry',
    description: 'Transport custom hardware south into the industrial blocks of Dogpatch.',
    locationLabel: 'Dogpatch',
    targetDistrict: 'Dogpatch',
    targetX: -54,
    targetZ: 152,
    goal: 1,
    baseCash: 1900,
    baseRep: 58,
  },
  {
    key: 'deliver_sunset',
    kind: 'deliver_district',
    category: 'Courier',
    title: 'Deliver surf telemetry to Outer Sunset',
    description: 'Head out to 19th Ave near the Pacific coast dunes in Outer Sunset.',
    locationLabel: 'Outer Sunset',
    targetDistrict: 'Outer Sunset',
    targetX: -162,
    targetZ: 116,
    goal: 1,
    baseCash: 2200,
    baseRep: 70,
  },
];

const RECON_TEMPLATES: MissionTemplate[] = [
  {
    key: 'scope_aether',
    kind: 'scope_company',
    category: 'Recon',
    title: 'Scope out Aether Corp',
    description: 'Approach AetherAI Tower in the Financial District to log lobby guards and server access.',
    locationLabel: 'AetherAI Tower · FiDi',
    targetCompanyId: 'aether',
    targetX: 0,
    targetZ: -8,
    goal: 1,
    baseCash: 1550,
    baseRep: 55,
  },
  {
    key: 'scope_quantis',
    kind: 'scope_company',
    category: 'Recon',
    title: 'Scope out Quantis Cloud HQ',
    description: 'Survey the Quantis Cloud waterfront campus on Embarcadero for blind spots.',
    locationLabel: 'Quantis Cloud · Embarcadero',
    targetCompanyId: 'quantis',
    targetX: 36,
    targetZ: -8,
    goal: 1,
    baseCash: 1350,
    baseRep: 45,
  },
  {
    key: 'scope_helios',
    kind: 'scope_company',
    category: 'Recon',
    title: 'Scope out Helios Bio Labs',
    description: 'Recon the Helios Bio campus perimeter in SoMa Waterfront to map security patrols.',
    locationLabel: 'Helios Bio · SoMa Waterfront',
    targetCompanyId: 'helios',
    targetX: 36,
    targetZ: 28,
    goal: 1,
    baseCash: 1450,
    baseRep: 50,
  },
  {
    key: 'scope_bayline',
    kind: 'scope_company',
    category: 'Recon',
    title: 'Scope out Bayline Robotics',
    description: 'Check Bayline Robotics loading bays in SoMa Tech Corridor for autonomous test fleets.',
    locationLabel: 'Bayline Robotics · SoMa',
    targetCompanyId: 'bayline',
    targetX: 0,
    targetZ: 28,
    goal: 1,
    baseCash: 1250,
    baseRep: 40,
  },
];

const OPERATIONS_TEMPLATES: MissionTemplate[] = [
  {
    key: 'op_shift',
    kind: 'work_shift',
    category: 'Corporate',
    title: 'Complete a tech engineering shift',
    description: 'Finish an on-site campus shift or quick remote sprint to build insider credibility.',
    locationLabel: 'Any Tech Campus or BayPhone',
    goal: 1,
    baseCash: 1200,
    baseRep: 40,
  },
  {
    key: 'op_trade',
    kind: 'stock_trade',
    category: 'Market',
    title: 'Execute 2 BayMarket stock trades',
    description: 'Buy or sell San Francisco tech equities twice on the BayMarket exchange today.',
    locationLabel: 'BayMarket Stocks App',
    goal: 2,
    baseCash: 1100,
    baseRep: 35,
  },
  {
    key: 'op_steal',
    kind: 'steal_secret',
    category: 'Espionage',
    title: 'Exfiltrate corporate trade secrets',
    description: 'Breach a San Francisco tech campus server vault and escape with classified files.',
    locationLabel: 'Any Corporate Campus [E]',
    goal: 1,
    baseCash: 2500,
    baseRep: 85,
  },
  {
    key: 'op_guard',
    kind: 'neutralize_guard',
    category: 'Security',
    title: 'Neutralize a corporate security patrol',
    description: 'Take down an armed corporate security unit patrolling the downtown corridor.',
    locationLabel: 'Financial District / SoMa',
    goal: 1,
    baseCash: 1850,
    baseRep: 65,
  },
];

function pickOne<T>(items: readonly T[], randFn: () => number, excludeKey?: string): T {
  const pool = excludeKey
    ? items.filter((item) => (item as { key?: string }).key !== excludeKey)
    : items;
  const source = pool.length > 0 ? pool : items;
  const index = Math.floor(Math.max(0, Math.min(0.999999, randFn())) * source.length);
  return source[index];
}

function instantiateMission(tpl: MissionTemplate, day: number, slot: number): DailyMission {
  const dayScale = 1 + Math.min(0.75, Math.max(0, day - 1) * 0.08);
  const rewardCash = Math.round((tpl.baseCash * dayScale) / 50) * 50;
  const rewardReputation = Math.round(tpl.baseRep * (1 + Math.min(0.5, Math.max(0, day - 1) * 0.05)));

  return {
    id: `day${day}_${slot}_${tpl.key}`,
    day,
    kind: tpl.kind,
    category: tpl.category,
    title: tpl.title,
    description: tpl.description,
    locationLabel: tpl.locationLabel,
    targetDistrict: tpl.targetDistrict,
    targetCompanyId: tpl.targetCompanyId,
    targetX: tpl.targetX,
    targetZ: tpl.targetZ,
    progress: 0,
    goal: tpl.goal,
    rewardCash,
    rewardReputation,
    status: 'active',
  };
}

/**
 * Generates 3 randomly selected, non-duplicate daily objectives for the given day:
 * one Courier delivery, one Corporate Recon sweep, and one Operations contract.
 */
export function generateDailyMissions(
  day: number,
  randFn: () => number = Math.random,
  previousMissionIds: string[] = [],
): DailyMission[] {
  const prevKeys = new Set(
    previousMissionIds.map((id) => {
      const parts = id.split('_');
      return parts.slice(2).join('_');
    }),
  );

  const pickFresh = (pool: MissionTemplate[]): MissionTemplate => {
    const fresh = pool.filter((t) => !prevKeys.has(t.key));
    return pickOne(fresh.length > 0 ? fresh : pool, randFn);
  };

  const courier = pickFresh(COURIER_TEMPLATES);
  const recon = pickFresh(RECON_TEMPLATES);
  const op = pickFresh(OPERATIONS_TEMPLATES);

  return [
    instantiateMission(courier, day, 1),
    instantiateMission(recon, day, 2),
    instantiateMission(op, day, 3),
  ];
}

export type MissionActionEvent =
  | { type: 'work_shift'; companyId: CompanyId }
  | { type: 'steal_secret'; companyId: CompanyId }
  | { type: 'stock_trade' }
  | { type: 'neutralize_guard' };

export function applyMissionAction(
  missions: DailyMission[],
  event: MissionActionEvent,
): { missions: DailyMission[]; newlyCompleted: DailyMission[] } {
  const newlyCompleted: DailyMission[] = [];
  let changed = false;

  const updated = missions.map((m) => {
    if (m.status !== 'active') return m;

    let matches = false;
    if (event.type === 'work_shift' && m.kind === 'work_shift') {
      matches = !m.targetCompanyId || m.targetCompanyId === event.companyId;
    } else if (event.type === 'steal_secret' && m.kind === 'steal_secret') {
      matches = !m.targetCompanyId || m.targetCompanyId === event.companyId;
    } else if (event.type === 'stock_trade' && m.kind === 'stock_trade') {
      matches = true;
    } else if (event.type === 'neutralize_guard' && m.kind === 'neutralize_guard') {
      matches = true;
    }

    if (!matches) return m;

    changed = true;
    const nextProgress = Math.min(m.goal, m.progress + 1);
    const done = nextProgress >= m.goal;
    const nextMission: DailyMission = {
      ...m,
      progress: nextProgress,
      status: done ? 'completed' : 'active',
    };
    if (done) newlyCompleted.push(nextMission);
    return nextMission;
  });

  return { missions: changed ? updated : missions, newlyCompleted };
}

/**
 * Evaluates spatial missions (district deliveries & corporate recon) from the player's world coordinates.
 */
export function evaluateSpatialMissions(
  missions: DailyMission[],
  playerX: number,
  playerZ: number,
  currentDistrict: string,
): { missions: DailyMission[]; newlyCompleted: DailyMission[] } {
  const newlyCompleted: DailyMission[] = [];
  let changed = false;

  const updated = missions.map((m) => {
    if (m.status !== 'active') return m;

    let reached = false;
    if (m.kind === 'deliver_district') {
      const inDistrict = m.targetDistrict !== undefined && currentDistrict === m.targetDistrict;
      const nearDrop =
        m.targetX !== undefined &&
        m.targetZ !== undefined &&
        Math.hypot(playerX - m.targetX, playerZ - m.targetZ) <= 20;
      reached = inDistrict || nearDrop;
    } else if (m.kind === 'scope_company') {
      if (m.targetX !== undefined && m.targetZ !== undefined) {
        reached = Math.hypot(playerX - m.targetX, playerZ - m.targetZ) <= 21;
      }
    }

    if (!reached) return m;

    changed = true;
    const nextMission: DailyMission = {
      ...m,
      progress: m.goal,
      status: 'completed',
    };
    newlyCompleted.push(nextMission);
    return nextMission;
  });

  return { missions: changed ? updated : missions, newlyCompleted };
}
