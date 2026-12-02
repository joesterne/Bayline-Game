import { EconomyState } from './types';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'Career' | 'Espionage' | 'Wealth' | 'Street' | 'Driving';
  cashReward: number;
  xpReward: number;
  goal: number;
  getProgress: (state: EconomyState) => number;
}

export interface AchievementProgress {
  def: AchievementDef;
  unlocked: boolean;
  progress: number;
  goal: number;
  pct: number;
}

function estimateNetWorth(state: EconomyState): number {
  const stockVal = state.stocks.reduce((sum, s) => sum + s.price * s.sharesOwned, 0);
  const propVal = state.properties.reduce((sum, p) => (p.owned ? sum + p.price : sum), 0);
  const carVal = state.vehicles.reduce((sum, v) => (v.owned ? sum + v.price : sum), 0);
  return Math.round(state.cash + stockVal + propVal + carVal);
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_shift',
    title: 'Onboarding Complete',
    description: 'Complete your first San Francisco tech engineering shift.',
    category: 'Career',
    cashReward: 750,
    xpReward: 40,
    goal: 1,
    getProgress: (s) => s.career.shiftsCompleted,
  },
  {
    id: 'senior_rank',
    title: 'Staffing Up',
    description: 'Earn promotion to Senior Systems Engineer or higher.',
    category: 'Career',
    cashReward: 1500,
    xpReward: 60,
    goal: 1,
    getProgress: (s) => s.career.tierIndex,
  },
  {
    id: 'first_heist',
    title: 'NDA Breaker',
    description: 'Exfiltrate your first classified corporate trade secret.',
    category: 'Espionage',
    cashReward: 1200,
    xpReward: 50,
    goal: 1,
    getProgress: (s) => s.secretsStolenTotal,
  },
  {
    id: 'market_mover',
    title: 'Market Catalyst',
    description: 'Execute 5 trades on the BayMarket Stock Exchange.',
    category: 'Wealth',
    cashReward: 1400,
    xpReward: 55,
    goal: 5,
    getProgress: (s) => s.tradesExecutedTotal,
  },
  {
    id: 'property_mogul',
    title: 'SF Landlord',
    description: 'Acquire your first San Francisco safe house property.',
    category: 'Wealth',
    cashReward: 2000,
    xpReward: 65,
    goal: 1,
    getProgress: (s) => s.properties.filter((p) => p.owned).length,
  },
  {
    id: 'fleet_owner',
    title: 'Bay Area Garage',
    description: 'Purchase an upgraded street vehicle from SF Motors.',
    category: 'Driving',
    cashReward: 1500,
    xpReward: 45,
    goal: 2,
    getProgress: (s) => s.vehicles.filter((v) => v.owned).length,
  },
  {
    id: 'security_breaker',
    title: 'Perimeter Cleared',
    description: 'Neutralize 5 hostile security guards or SFPD units.',
    category: 'Street',
    cashReward: 1600,
    xpReward: 60,
    goal: 5,
    getProgress: (s) => s.guardsNeutralized,
  },
  {
    id: 'most_wanted',
    title: 'Citywide APB',
    description: 'Trigger Tactical Response at Wanted Level ★3 or higher.',
    category: 'Street',
    cashReward: 1800,
    xpReward: 70,
    goal: 3,
    getProgress: (s) => s.wantedLevel,
  },
  {
    id: 'drift_king',
    title: 'Bullitt Tribute',
    description: 'Hold tires sliding in a drift across SF streets for 4 seconds total.',
    category: 'Driving',
    cashReward: 1100,
    xpReward: 45,
    goal: 4,
    getProgress: (s) => Math.floor(s.driftSecondsTotal),
  },
  {
    id: 'net_worth_50k',
    title: 'Unicorn Status',
    description: 'Grow your combined cash, equity, real estate, and garage net worth to $50,000.',
    category: 'Wealth',
    cashReward: 5000,
    xpReward: 120,
    goal: 50000,
    getProgress: (s) => estimateNetWorth(s),
  },
] as const;

export function evaluateAchievementProgress(state: EconomyState): AchievementProgress[] {
  const unlockedSet = new Set(state.unlockedAchievements);
  return ACHIEVEMENTS.map((def) => {
    const raw = Math.max(0, def.getProgress(state));
    const unlocked = unlockedSet.has(def.id) || raw >= def.goal;
    const progress = unlocked ? def.goal : Math.min(def.goal, raw);
    const pct = Math.max(0, Math.min(100, Math.round((progress / Math.max(1, def.goal)) * 100)));
    return {
      def,
      unlocked,
      progress,
      goal: def.goal,
      pct,
    };
  });
}

const TIER_THRESHOLDS = [0, 100, 230, 420, 680] as const;

/**
 * Checks for newly achieved milestones, grants their Cash + Career XP rewards
 * (including automatic tier promotions), and records celebratory notifications.
 */
export function applyAchievementUnlocks(state: EconomyState): {
  state: EconomyState;
  newlyUnlocked: AchievementDef[];
} {
  const unlockedSet = new Set(state.unlockedAchievements);
  const newlyUnlocked: AchievementDef[] = [];

  for (const def of ACHIEVEMENTS) {
    if (unlockedSet.has(def.id)) continue;
    if (def.getProgress(state) >= def.goal) {
      newlyUnlocked.push(def);
      unlockedSet.add(def.id);
    }
  }

  if (newlyUnlocked.length === 0) {
    return { state, newlyUnlocked };
  }

  let bonusCash = 0;
  let bonusXp = 0;
  const newToasts = [...state.notifications];

  for (const badge of newlyUnlocked) {
    bonusCash += badge.cashReward;
    bonusXp += badge.xpReward;
    newToasts.push({
      id: Date.now() + newToasts.length + Math.floor(Math.random() * 1000),
      text: `Badge Unlocked: ${badge.title} (+$${badge.cashReward.toLocaleString()} · +${badge.xpReward} XP)`,
      tone: 'secret',
      createdAt: Date.now(),
    });
  }

  const nextXp = state.career.xp + bonusXp;
  let nextTierIndex = state.career.tierIndex;
  while (
    nextTierIndex + 1 < TIER_THRESHOLDS.length &&
    nextXp >= TIER_THRESHOLDS[nextTierIndex + 1]
  ) {
    nextTierIndex++;
  }

  return {
    state: {
      ...state,
      cash: state.cash + bonusCash,
      career: {
        ...state.career,
        xp: nextXp,
        tierIndex: nextTierIndex,
      },
      unlockedAchievements: Array.from(unlockedSet),
      notifications: newToasts.slice(-4),
    },
    newlyUnlocked,
  };
}
