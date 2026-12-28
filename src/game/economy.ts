import {
  CompanyId,
  ConsumableDef,
  ConsumableId,
  EconomyState,
  PlayerVitals,
  PropertyDef,
  StolenSecret,
  StockQuote,
  TechCompanyDef,
  VehicleDef,
  VehicleModelId,
  WeaponDef,
  WeaponId,
} from './types';
import {
  applyMissionAction,
  evaluateSpatialMissions,
  generateDailyMissions,
  MissionActionEvent,
} from './missions';
import { applyWantedCrime, CrimeEvent } from './wanted';
import {
  computeCityNewsImpact,
  createEspionageNewsArticle,
  createInitialNewsFeed,
  createTradeMoveNewsArticle,
  detectMarketShiftNews,
  getAdjustedStorePrice,
  prependNewsArticle,
} from './news';
import { createInitialAppearance, STARTER_OWNED_OUTFITS } from './wardrobe';
import { createInitialReconState, getReconHeistHeatMultiplier } from './reconDrone';

export const CAREER_TIERS = [
  { title: 'Junior Software Engineer', payMultiplier: 1.0, xpRequired: 0 },
  { title: 'Senior Systems Engineer', payMultiplier: 1.45, xpRequired: 100 },
  { title: 'Staff AI Architect', payMultiplier: 2.15, xpRequired: 230 },
  { title: 'Principal Engineer', payMultiplier: 3.1, xpRequired: 420 },
  { title: 'VP of Engineering', payMultiplier: 4.6, xpRequired: 680 },
] as const;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fists: {
    id: 'fists',
    name: 'Street Combat',
    role: 'Silent melee · Zero ammo',
    keyBind: '1',
    damage: 24,
    range: 3.4,
    fireRate: 0.42,
    staminaCost: 10,
    isRanged: false,
    price: 0,
    ammoPackPrice: 0,
    ammoPackAmount: 0,
    maxAmmo: 0,
    accentColor: '#e2e8f0',
  },
  taser: {
    id: 'taser',
    name: 'Arc Stun Taser',
    role: 'Non-lethal shock · Stuns guards',
    keyBind: '2',
    damage: 36,
    range: 15,
    fireRate: 0.58,
    staminaCost: 3,
    isRanged: true,
    price: 750,
    ammoPackPrice: 110,
    ammoPackAmount: 12,
    maxAmmo: 48,
    accentColor: '#38bdf8',
  },
  pistol: {
    id: 'pistol',
    name: '9mm Bayline Compact',
    role: 'Semi-auto sidearm · Balanced',
    keyBind: '3',
    damage: 40,
    range: 40,
    fireRate: 0.30,
    staminaCost: 2,
    isRanged: true,
    price: 2100,
    ammoPackPrice: 180,
    ammoPackAmount: 30,
    maxAmmo: 150,
    accentColor: '#f59e0b',
  },
  carbine: {
    id: 'carbine',
    name: 'SoMa Tactical Carbine',
    role: 'Rapid rifle · High DPS',
    keyBind: '4',
    damage: 34,
    range: 54,
    fireRate: 0.145,
    staminaCost: 2,
    isRanged: true,
    price: 6400,
    ammoPackPrice: 360,
    ammoPackAmount: 60,
    maxAmmo: 240,
    accentColor: '#ef4444',
  },
  emp: {
    id: 'emp',
    name: 'EMP Pulse Disruptor',
    role: 'Anti-armor blast · Pierces heavy vests',
    keyBind: '5',
    damage: 84,
    range: 34,
    fireRate: 0.82,
    staminaCost: 7,
    isRanged: true,
    price: 14500,
    ammoPackPrice: 680,
    ammoPackAmount: 10,
    maxAmmo: 40,
    accentColor: '#22d3ee',
  },
};

export const CONSUMABLES: Record<ConsumableId, ConsumableDef> = {
  espresso: {
    id: 'espresso',
    name: 'Mission Cold Brew',
    role: '+65 Stamina instant boost',
    price: 45,
    hpRestore: 5,
    staminaRestore: 65,
    armorRestore: 0,
    accentColor: '#d97706',
  },
  burrito: {
    id: 'burrito',
    name: 'Super Mission Burrito',
    role: '+45 Health · +35 Stamina',
    price: 95,
    hpRestore: 45,
    staminaRestore: 35,
    armorRestore: 0,
    accentColor: '#f97316',
  },
  medkit: {
    id: 'medkit',
    name: 'Trauma Field Kit',
    role: 'Full +100 Health recovery',
    price: 380,
    hpRestore: 100,
    staminaRestore: 20,
    armorRestore: 0,
    accentColor: '#10b981',
  },
  kevlar: {
    id: 'kevlar',
    name: 'Ballistic Kevlar Vest',
    role: '+100 Tactical Armor',
    price: 1200,
    hpRestore: 0,
    staminaRestore: 0,
    armorRestore: 100,
    accentColor: '#3b82f6',
  },
};

export const TECH_COMPANIES: Record<CompanyId, TechCompanyDef> = {
  aether: {
    id: 'aether',
    name: 'AetherAI',
    ticker: 'AETH',
    district: 'Financial District',
    x: 0,
    z: -8,
    color: '#38bdf8',
    accentHex: 0x38bdf8,
    baseSalary: 1450,
    secretTitles: [
      'Aether-7 Reasoning Weights',
      'Synthetic Training Pipeline',
      'Confidential GPU Cluster Specs',
    ],
    securityLevel: 3,
  },
  quantis: {
    id: 'quantis',
    name: 'Quantis Cloud',
    ticker: 'QNTS',
    district: 'Embarcadero',
    x: 36,
    z: -8,
    color: '#22c55e',
    accentHex: 0x22c55e,
    baseSalary: 1150,
    secretTitles: [
      'Zero-Trust Kernel Keys',
      'Sovereign Cloud Pricing Ledger',
      'Quantum Routing Blueprint',
    ],
    securityLevel: 2,
  },
  helios: {
    id: 'helios',
    name: 'Helios Bio',
    ticker: 'HLIO',
    district: 'SoMa Waterfront',
    x: 36,
    z: 28,
    color: '#f59e0b',
    accentHex: 0xf59e0b,
    baseSalary: 1280,
    secretTitles: [
      'Longevity Trial Phase-III Data',
      'CRISPR Lipid Formula',
      'FDA Fast-Track Dossier',
    ],
    securityLevel: 2,
  },
  bayline: {
    id: 'bayline',
    name: 'Bayline Robotics',
    ticker: 'BAYX',
    district: 'SoMa Tech Corridor',
    x: 0,
    z: 28,
    color: '#f97316',
    accentHex: 0xf97316,
    baseSalary: 1050,
    secretTitles: [
      'Autonomous LiDAR Firmware',
      'Humanoid Actuator CAD',
      'Fleet Telemetry Override',
    ],
    securityLevel: 1,
  },
};

export const INITIAL_STOCKS: StockQuote[] = [
  {
    ticker: 'AETH',
    name: 'AetherAI Corp',
    companyId: 'aether',
    price: 412.5,
    prevPrice: 408.0,
    volatility: 0.028,
    history: [392, 398, 401, 405, 403, 409, 408, 412.5],
    sharesOwned: 0,
    avgCost: 0,
  },
  {
    ticker: 'QNTS',
    name: 'Quantis Cloud Inc',
    companyId: 'quantis',
    price: 218.2,
    prevPrice: 216.8,
    volatility: 0.018,
    history: [210, 212, 211, 215, 214, 217, 216.8, 218.2],
    sharesOwned: 0,
    avgCost: 0,
  },
  {
    ticker: 'HLIO',
    name: 'Helios Biosciences',
    companyId: 'helios',
    price: 164.0,
    prevPrice: 167.5,
    volatility: 0.032,
    history: [174, 171, 169, 172, 168, 166, 167.5, 164.0],
    sharesOwned: 0,
    avgCost: 0,
  },
  {
    ticker: 'BAYX',
    name: 'Bayline Robotics',
    companyId: 'bayline',
    price: 94.6,
    prevPrice: 92.1,
    volatility: 0.024,
    history: [88, 89, 90.5, 91, 90, 91.5, 92.1, 94.6],
    sharesOwned: 0,
    avgCost: 0,
  },
  {
    ticker: 'SFRE',
    name: 'Bay Area Realty Trust',
    companyId: null,
    price: 128.4,
    prevPrice: 127.9,
    volatility: 0.011,
    history: [125, 125.5, 126, 126.8, 127, 127.4, 127.9, 128.4],
    sharesOwned: 0,
    avgCost: 0,
  },
];

export const INITIAL_PROPERTIES: PropertyDef[] = [
  {
    id: 'prop_studio',
    name: 'Tenderloin Micro-Studio',
    district: 'Nob Hill Border',
    x: -36,
    z: 28,
    price: 7200,
    rentPerMinute: 420,
    description: 'Compact starter safe house with fast recovery bed and low-profile garage.',
    owned: false,
  },
  {
    id: 'prop_mission',
    name: 'Mission Valencia Loft',
    district: 'Mission District',
    x: -36,
    z: 63,
    price: 19500,
    rentPerMinute: 1350,
    description: 'Converted brick warehouse loft popular with founders. Generates strong rental yield.',
    owned: false,
  },
  {
    id: 'prop_marina',
    name: 'Marina Bayfront Townhouse',
    district: 'Marina & Waterfront',
    x: 36,
    z: -44,
    price: 48000,
    rentPerMinute: 3400,
    description: 'Golden Gate views, private courtyard, and prime Bayfront real estate appreciation.',
    owned: false,
  },
  {
    id: 'prop_pacheights',
    name: 'Pacific Heights Estate',
    district: 'Pacific Heights',
    x: -36,
    z: -44,
    price: 112000,
    rentPerMinute: 8200,
    description: 'Billionaire Row mansion overlooking the Bay. Maximum passive income and instant heat clearance.',
    owned: false,
  },
];

export const INITIAL_VEHICLES: VehicleDef[] = [
  {
    id: 'commuter_ev',
    name: 'Bay Commuter EV',
    category: 'Electric Sedan',
    price: 0,
    topSpeed: 30,
    acceleration: 23,
    handling: 2.75,
    bodyHex: 0x3b82f6,
    accentHex: 0xe2e8f0,
    owned: true,
  },
  {
    id: 'muscle_gt',
    name: 'Bullitt 390 Fastback',
    category: 'SF Classic Muscle',
    price: 11000,
    topSpeed: 39,
    acceleration: 29,
    handling: 2.55,
    bodyHex: 0x166534,
    accentHex: 0xd4d4d8,
    owned: false,
  },
  {
    id: 'exec_suv',
    name: 'Presidio Armored SUV',
    category: 'Heavy Executive',
    price: 24500,
    topSpeed: 34,
    acceleration: 24,
    handling: 2.25,
    bodyHex: 0x18181b,
    accentHex: 0x94a3b8,
    owned: false,
  },
  {
    id: 'hyper_ev',
    name: 'Embarcadero Apex GT',
    category: 'Hyper-Electric Coupe',
    price: 58000,
    topSpeed: 50,
    acceleration: 40,
    handling: 3.1,
    bodyHex: 0xdc2626,
    accentHex: 0xfacc15,
    owned: false,
  },
];

let nextToastId = 1;
let nextSecretId = 1;
let nextNewsId = 1;

export function createInitialEconomyState(): EconomyState {
  const initialMissions = generateDailyMissions(1);
  return {
    cash: 3850,
    reputation: 0,
    dayNumber: 1,
    dailyMissions: initialMissions,
    trackedMissionId: initialMissions[0]?.id ?? null,
    unclaimedRent: 0,
    wantedLevel: 0,
    wantedHeat: 0,
    vitals: {
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      armor: 35,
      maxArmor: 100,
      regenDelayTimer: 0,
      staminaDelayTimer: 0,
    },
    inventory: {
      ownedWeapons: ['fists', 'pistol'],
      equippedWeapon: 'pistol',
      ammo: {
        fists: 0,
        taser: 0,
        pistol: 42,
        carbine: 0,
        emp: 0,
      },
      consumables: {
        espresso: 2,
        burrito: 1,
        medkit: 1,
        kevlar: 0,
      },
      secrets: [],
    },
    career: {
      employerId: 'bayline',
      tierIndex: 0,
      xp: 0,
      shiftsCompleted: 0,
    },
    stocks: INITIAL_STOCKS.map((s) => ({ ...s, history: [...s.history] })),
    properties: INITIAL_PROPERTIES.map((p) => ({ ...p })),
    vehicles: INITIAL_VEHICLES.map((v) => ({ ...v })),
    activeVehicleModel: 'commuter_ev',
    secretsStolenTotal: 0,
    guardsNeutralized: 0,
    hospitalVisits: 0,
    tradesExecutedTotal: 0,
    driftSecondsTotal: 0,
    unlockedAchievements: [],
    gameTimeMinutes: 990, // 16:30 Golden Hour
    newsFeed: createInitialNewsFeed(1, 990),
    unreadNewsCount: 0,
    appearance: createInitialAppearance(),
    ownedOutfits: [...STARTER_OWNED_OUTFITS],
    npcReputations: {},
    recon: createInitialReconState(),
    notifications: [],
  };
}

export function getCityNewsImpact(state: EconomyState) {
  return computeCityNewsImpact(state.newsFeed);
}

export function markNewsRead(state: EconomyState): EconomyState {
  if (state.unreadNewsCount === 0) return state;
  return { ...state, unreadNewsCount: 0 };
}

export function pushToast(
  state: EconomyState,
  text: string,
  tone: 'neutral' | 'cash' | 'alert' | 'secret' = 'neutral',
  now = Date.now(),
): EconomyState {
  const next = [
    ...state.notifications.slice(-3),
    { id: nextToastId++, text, tone, createdAt: now },
  ];
  return { ...state, notifications: next };
}

/**
 * Pure vitals update: handles sprint stamina drain, stamina natural regeneration,
 * and gradual passive health recovery after avoiding combat damage.
 * Accepts optional weather-clothing multipliers for stamina drain and regeneration.
 */
export function tickVitals(
  vitals: PlayerVitals,
  dt: number,
  isSprinting: boolean,
  isMoving: boolean,
  modifiers: { staminaDrainMultiplier?: number; staminaRegenMultiplier?: number } = {},
): PlayerVitals {
  let { hp, stamina, regenDelayTimer, staminaDelayTimer } = vitals;
  const drainMult = Math.max(0.25, modifiers.staminaDrainMultiplier ?? 1);
  const regenMult = Math.max(0.25, modifiers.staminaRegenMultiplier ?? 1);

  if (isSprinting && isMoving && stamina > 0) {
    stamina = Math.max(0, stamina - 26 * drainMult * dt);
    staminaDelayTimer = 1.15;
  } else {
    staminaDelayTimer = Math.max(0, staminaDelayTimer - dt);
    if (staminaDelayTimer <= 0 && stamina < vitals.maxStamina) {
      const regenRate = (isMoving ? 14 : 24) * regenMult;
      stamina = Math.min(vitals.maxStamina, stamina + regenRate * dt);
    }
  }

  regenDelayTimer = Math.max(0, regenDelayTimer - dt);
  if (regenDelayTimer <= 0 && hp > 0 && hp < vitals.maxHp) {
    // Lifelike slow passive recovery when resting out of combat
    hp = Math.min(vitals.maxHp, hp + 2.8 * dt);
  }

  return {
    ...vitals,
    hp,
    stamina,
    regenDelayTimer,
    staminaDelayTimer,
  };
}

export function applyDamage(
  vitals: PlayerVitals,
  rawDamage: number,
  damageTakenMultiplier = 1,
): PlayerVitals {
  const scaledDamage = rawDamage * Math.max(0.25, damageTakenMultiplier);
  if (scaledDamage <= 0) return vitals;
  let remaining = scaledDamage;
  let armor = vitals.armor;
  let hp = vitals.hp;

  if (armor > 0) {
    const absorbed = Math.min(armor, remaining * 0.65);
    armor = Math.max(0, armor - absorbed);
    remaining -= absorbed;
  }
  hp = Math.max(0, hp - remaining);

  return {
    ...vitals,
    hp,
    armor,
    regenDelayTimer: 6.5, // wait 6.5s out of combat before slow natural regen resumes
  };
}

export function useConsumable(
  state: EconomyState,
  itemId: ConsumableId,
): { state: EconomyState; used: boolean; message: string } {
  const count = state.inventory.consumables[itemId] ?? 0;
  if (count <= 0) {
    return { state, used: false, message: 'Out of stock' };
  }
  const def = CONSUMABLES[itemId];
  const v = state.vitals;
  const newHp = Math.min(v.maxHp, v.hp + def.hpRestore);
  const newStamina = Math.min(v.maxStamina, v.stamina + def.staminaRestore);
  const newArmor = Math.min(v.maxArmor, v.armor + def.armorRestore);

  if (newHp === v.hp && newStamina === v.stamina && newArmor === v.armor) {
    return { state, used: false, message: 'Already at full capacity' };
  }

  const nextState: EconomyState = {
    ...state,
    vitals: {
      ...v,
      hp: newHp,
      stamina: newStamina,
      armor: newArmor,
    },
    inventory: {
      ...state.inventory,
      consumables: {
        ...state.inventory.consumables,
        [itemId]: count - 1,
      },
    },
  };

  return {
    state: pushToast(nextState, `Used ${def.name}`, 'neutral'),
    used: true,
    message: `Used ${def.name}`,
  };
}

export function equipWeapon(state: EconomyState, weaponId: WeaponId): EconomyState {
  if (!state.inventory.ownedWeapons.includes(weaponId)) return state;
  return {
    ...state,
    inventory: {
      ...state.inventory,
      equippedWeapon: weaponId,
    },
  };
}

export function buyWeaponOrAmmo(
  state: EconomyState,
  weaponId: WeaponId,
): { state: EconomyState; ok: boolean; message: string } {
  const def = WEAPONS[weaponId];
  const owned = state.inventory.ownedWeapons.includes(weaponId);
  const priceMult = computeCityNewsImpact(state.newsFeed).storePriceMultiplier;
  const weaponPrice = getAdjustedStorePrice(def.price, priceMult);
  const ammoPrice = getAdjustedStorePrice(def.ammoPackPrice, priceMult);

  if (!owned) {
    if (state.cash < weaponPrice) {
      return { state, ok: false, message: 'Insufficient funds' };
    }
    const next: EconomyState = {
      ...state,
      cash: state.cash - weaponPrice,
      inventory: {
        ...state.inventory,
        ownedWeapons: [...state.inventory.ownedWeapons, weaponId],
        equippedWeapon: weaponId,
        ammo: {
          ...state.inventory.ammo,
          [weaponId]: Math.min(def.maxAmmo, (state.inventory.ammo[weaponId] ?? 0) + def.ammoPackAmount),
        },
      },
    };
    return {
      state: pushToast(next, `Purchased ${def.name} (${formatMoney(weaponPrice)})`, 'cash'),
      ok: true,
      message: `Purchased ${def.name}`,
    };
  }

  if (!def.isRanged) {
    return { state, ok: false, message: 'Does not require ammo' };
  }
  const currentAmmo = state.inventory.ammo[weaponId] ?? 0;
  if (currentAmmo >= def.maxAmmo) {
    return { state, ok: false, message: 'Ammo already full' };
  }
  if (state.cash < ammoPrice) {
    return { state, ok: false, message: 'Insufficient funds for ammo' };
  }

  const next: EconomyState = {
    ...state,
    cash: state.cash - ammoPrice,
    inventory: {
      ...state.inventory,
      ammo: {
        ...state.inventory.ammo,
        [weaponId]: Math.min(def.maxAmmo, currentAmmo + def.ammoPackAmount),
      },
    },
  };
  return {
    state: pushToast(next, `+${def.ammoPackAmount} rounds for ${def.name} (${formatMoney(ammoPrice)})`, 'neutral'),
    ok: true,
    message: 'Ammo restocked',
  };
}

export function buyConsumable(
  state: EconomyState,
  itemId: ConsumableId,
): { state: EconomyState; ok: boolean; message: string } {
  const def = CONSUMABLES[itemId];
  const priceMult = computeCityNewsImpact(state.newsFeed).storePriceMultiplier;
  const effectivePrice = getAdjustedStorePrice(def.price, priceMult);
  if (state.cash < effectivePrice) {
    return { state, ok: false, message: 'Insufficient funds' };
  }
  const next: EconomyState = {
    ...state,
    cash: state.cash - effectivePrice,
    inventory: {
      ...state.inventory,
      consumables: {
        ...state.inventory.consumables,
        [itemId]: (state.inventory.consumables[itemId] ?? 0) + 1,
      },
    },
  };
  return {
    state: pushToast(next, `Bought ${def.name} (${formatMoney(effectivePrice)})`, 'neutral'),
    ok: true,
    message: `Bought ${def.name}`,
  };
}

export function switchEmployer(state: EconomyState, companyId: CompanyId): EconomyState {
  const company = TECH_COMPANIES[companyId];
  const next: EconomyState = {
    ...state,
    career: {
      ...state.career,
      employerId: companyId,
    },
  };
  return pushToast(next, `Joined ${company.name} engineering team`, 'neutral');
}

export function awardCareerXp(state: EconomyState, xpGain: number): {
  state: EconomyState;
  promoted: boolean;
} {
  if (xpGain <= 0) return { state, promoted: false };
  const newXp = state.career.xp + Math.round(xpGain);
  let nextTierIndex = state.career.tierIndex;
  while (
    nextTierIndex + 1 < CAREER_TIERS.length &&
    newXp >= CAREER_TIERS[nextTierIndex + 1].xpRequired
  ) {
    nextTierIndex++;
  }
  const promoted = nextTierIndex > state.career.tierIndex;
  let next: EconomyState = {
    ...state,
    career: {
      ...state.career,
      tierIndex: nextTierIndex,
      xp: newXp,
    },
  };
  if (promoted) {
    next = pushToast(next, `Promoted to ${CAREER_TIERS[nextTierIndex].title}!`, 'cash');
  }
  return { state: next, promoted };
}

export function completeWorkShift(
  state: EconomyState,
  companyId: CompanyId,
  performanceMultiplier = 1.0,
): { state: EconomyState; payout: number; promoted: boolean } {
  const company = TECH_COMPANIES[companyId];
  const tier = CAREER_TIERS[state.career.tierIndex];
  const payout = Math.round(company.baseSalary * tier.payMultiplier * performanceMultiplier);
  const newXp = state.career.xp + Math.round(50 * performanceMultiplier);

  let nextTierIndex = state.career.tierIndex;
  while (
    nextTierIndex + 1 < CAREER_TIERS.length &&
    newXp >= CAREER_TIERS[nextTierIndex + 1].xpRequired
  ) {
    nextTierIndex++;
  }
  const promoted = nextTierIndex > state.career.tierIndex;

  let next: EconomyState = {
    ...state,
    cash: state.cash + payout,
    vitals: {
      ...state.vitals,
      stamina: Math.max(15, state.vitals.stamina - 18),
    },
    career: {
      employerId: companyId,
      tierIndex: nextTierIndex,
      xp: newXp,
      shiftsCompleted: state.career.shiftsCompleted + 1,
    },
  };

  next = pushToast(
    next,
    promoted
      ? `Promoted to ${CAREER_TIERS[nextTierIndex].title}! Earned $${payout.toLocaleString()}`
      : `${company.name} shift complete: +$${payout.toLocaleString()}`,
    'cash',
  );
  next = recordMissionAction(next, { type: 'work_shift', companyId });

  return { state: next, payout, promoted };
}

export function stealCorporateSecret(
  state: EconomyState,
  companyId: CompanyId,
  seedIndex?: number,
): { state: EconomyState; secret: StolenSecret } {
  const company = TECH_COMPANIES[companyId];
  const idx =
    seedIndex !== undefined
      ? Math.abs(seedIndex) % company.secretTitles.length
      : state.secretsStolenTotal % company.secretTitles.length;
  const classifications: StolenSecret['classification'][] = [
    'Prototype',
    'Algorithm',
    'Zero-Day',
    'Acquisition',
  ];
  const classification = classifications[(state.secretsStolenTotal + company.securityLevel) % classifications.length];
  const fenceValue = Math.round(company.baseSalary * (2.6 + company.securityLevel * 0.9));
  const stockImpactPct = -(0.12 + company.securityLevel * 0.04); // -16% to -24% crash

  const secret: StolenSecret = {
    id: `sec_${nextSecretId++}`,
    companyId,
    companyName: company.name,
    ticker: company.ticker,
    title: company.secretTitles[idx],
    classification,
    fenceValue,
    stockImpactPct,
    stolenAt: Date.now(),
  };

  const baseWantedRes = applyWantedCrime(
    state.wantedHeat,
    state.wantedLevel,
    'steal_secret',
    company.securityLevel,
  );
  const heatMultiplier = getReconHeistHeatMultiplier(state, companyId);
  const heatAdded = Math.max(0, baseWantedRes.wantedHeat - state.wantedHeat);
  const discountedHeat =
    heatMultiplier < 1
      ? Math.min(100, Math.round((state.wantedHeat + heatAdded * heatMultiplier) * 10) / 10)
      : baseWantedRes.wantedHeat;
  const wantedRes =
    heatMultiplier < 1
      ? {
          ...baseWantedRes,
          wantedHeat: discountedHeat,
          wantedLevel: Math.max(state.wantedLevel, Math.min(5, Math.ceil(discountedHeat / 20))),
        }
      : baseWantedRes;

  const article = createEspionageNewsArticle(
    'steal',
    secret,
    state.dayNumber,
    state.gameTimeMinutes,
    nextNewsId++,
  );

  let next: EconomyState = {
    ...state,
    wantedHeat: wantedRes.wantedHeat,
    wantedLevel: wantedRes.wantedLevel,
    secretsStolenTotal: state.secretsStolenTotal + 1,
    newsFeed: prependNewsArticle(state.newsFeed, article),
    unreadNewsCount: state.unreadNewsCount + 1,
    inventory: {
      ...state.inventory,
      secrets: [...state.inventory.secrets, secret],
    },
  };

  next = awardCareerXp(next, 20 + company.securityLevel * 5).state;
  const reconNote = heatMultiplier < 1 ? ' (Recon -35% Heat)' : '';
  next = pushToast(
    next,
    `Exfiltrated "${secret.title}"${reconNote} — Wanted ★${wantedRes.wantedLevel} (${wantedRes.tier.label})!`,
    'secret',
  );
  next = recordMissionAction(next, { type: 'steal_secret', companyId });
  return { state: next, secret };
}

export function applyCrimeHeat(
  state: EconomyState,
  crime: CrimeEvent,
  securityLevel = 1,
): { state: EconomyState; wantedLevel: number; escalated: boolean } {
  const res = applyWantedCrime(state.wantedHeat, state.wantedLevel, crime, securityLevel);
  let next: EconomyState = {
    ...state,
    wantedHeat: res.wantedHeat,
    wantedLevel: res.wantedLevel,
  };
  if (res.escalated) {
    next = pushToast(
      next,
      `SFPD Dispatch: Wanted ★${res.wantedLevel} — ${res.tier.label} (${res.tier.targetOfficers} officers en route)`,
      'alert',
    );
  }
  return { state: next, wantedLevel: res.wantedLevel, escalated: res.escalated };
}

export function fenceStolenSecret(
  state: EconomyState,
  secretId: string,
): { state: EconomyState; ok: boolean; payout: number } {
  const secret = state.inventory.secrets.find((s) => s.id === secretId);
  if (!secret) return { state, ok: false, payout: 0 };

  const article = createEspionageNewsArticle(
    'fence',
    secret,
    state.dayNumber,
    state.gameTimeMinutes,
    nextNewsId++,
  );

  const next: EconomyState = {
    ...state,
    cash: state.cash + secret.fenceValue,
    newsFeed: prependNewsArticle(state.newsFeed, article),
    unreadNewsCount: state.unreadNewsCount + 1,
    inventory: {
      ...state.inventory,
      secrets: state.inventory.secrets.filter((s) => s.id !== secretId),
    },
  };
  return {
    state: pushToast(
      next,
      `Fenced "${secret.title}" for +$${secret.fenceValue.toLocaleString()}`,
      'cash',
    ),
    ok: true,
    payout: secret.fenceValue,
  };
}

/**
 * Leaks a stolen secret to Bay Area tech press: crashes the target company's stock
 * immediately (great for buying the dip!) and pays a whistleblower bounty.
 */
export function leakStolenSecret(
  state: EconomyState,
  secretId: string,
): { state: EconomyState; ok: boolean } {
  const secret = state.inventory.secrets.find((s) => s.id === secretId);
  if (!secret) return { state, ok: false };

  const bounty = Math.round(secret.fenceValue * 0.45);
  const updatedStocks = state.stocks.map((stock) => {
    if (stock.ticker !== secret.ticker) return stock;
    const crashedPrice = Math.max(12, Number((stock.price * (1 + secret.stockImpactPct)).toFixed(2)));
    return {
      ...stock,
      prevPrice: stock.price,
      price: crashedPrice,
      history: [...stock.history.slice(-19), crashedPrice],
    };
  });

  const article = createEspionageNewsArticle(
    'leak',
    secret,
    state.dayNumber,
    state.gameTimeMinutes,
    nextNewsId++,
  );

  const next: EconomyState = {
    ...state,
    cash: state.cash + bounty,
    stocks: updatedStocks,
    newsFeed: prependNewsArticle(state.newsFeed, article),
    unreadNewsCount: state.unreadNewsCount + 1,
    inventory: {
      ...state.inventory,
      secrets: state.inventory.secrets.filter((s) => s.id !== secretId),
    },
  };

  return {
    state: pushToast(
      next,
      `Leaked ${secret.ticker} files! Stock plunged ${Math.round(Math.abs(secret.stockImpactPct) * 100)}% (+$${bounty.toLocaleString()} tip)`,
      'secret',
    ),
    ok: true,
  };
}

export function tickStockMarket(state: EconomyState, randFn: () => number = Math.random): EconomyState {
  const stocks = state.stocks.map((s) => {
    // Mean-reverting random walk with slight Bay Area tech growth drift
    const drift = 0.002;
    const shock = (randFn() * 2 - 1) * s.volatility;
    const nextPrice = Math.max(15, Number((s.price * (1 + drift + shock)).toFixed(2)));
    return {
      ...s,
      prevPrice: s.price,
      price: nextPrice,
      history: [...s.history.slice(-19), nextPrice],
    };
  });

  const shiftArticle = detectMarketShiftNews(
    state.stocks,
    stocks,
    state.newsFeed,
    state.dayNumber,
    state.gameTimeMinutes,
    nextNewsId++,
  );

  if (shiftArticle) {
    return {
      ...state,
      stocks,
      newsFeed: prependNewsArticle(state.newsFeed, shiftArticle),
      unreadNewsCount: state.unreadNewsCount + 1,
    };
  }

  return { ...state, stocks };
}

export function tradeStock(
  state: EconomyState,
  ticker: string,
  action: 'buy' | 'sell',
  quantity: number,
): { state: EconomyState; ok: boolean; message: string } {
  if (quantity <= 0) return { state, ok: false, message: 'Invalid quantity' };
  const target = state.stocks.find((s) => s.ticker === ticker);
  if (!target) return { state, ok: false, message: 'Unknown ticker' };

  const tradeValue = target.price * quantity;
  const makesHeadline = quantity >= 5 || tradeValue >= 800;

  if (action === 'buy') {
    const cost = Number((target.price * quantity).toFixed(2));
    if (state.cash < cost) {
      return { state, ok: false, message: 'Insufficient funds' };
    }
    const totalShares = target.sharesOwned + quantity;
    const newAvg =
      totalShares > 0
        ? Number(((target.avgCost * target.sharesOwned + cost) / totalShares).toFixed(2))
        : 0;
    let newsFeed = state.newsFeed;
    let unreadNewsCount = state.unreadNewsCount;
    if (makesHeadline) {
      const article = createTradeMoveNewsArticle(
        target,
        'buy',
        quantity,
        state.dayNumber,
        state.gameTimeMinutes,
        nextNewsId++,
      );
      newsFeed = prependNewsArticle(newsFeed, article);
      unreadNewsCount += 1;
    }

    const next: EconomyState = {
      ...state,
      cash: Number((state.cash - cost).toFixed(2)),
      tradesExecutedTotal: state.tradesExecutedTotal + 1,
      newsFeed,
      unreadNewsCount,
      stocks: state.stocks.map((s) =>
        s.ticker === ticker ? { ...s, sharesOwned: totalShares, avgCost: newAvg } : s,
      ),
    };
    let nextWithToast = pushToast(next, `Bought ${quantity} ${ticker} @ $${target.price.toFixed(2)}`, 'neutral');
    nextWithToast = recordMissionAction(nextWithToast, { type: 'stock_trade' });
    return {
      state: nextWithToast,
      ok: true,
      message: 'Order filled',
    };
  }

  if (target.sharesOwned < quantity) {
    return { state, ok: false, message: 'Not enough shares owned' };
  }
  const proceeds = Number((target.price * quantity).toFixed(2));
  const remaining = target.sharesOwned - quantity;
  let newsFeed = state.newsFeed;
  let unreadNewsCount = state.unreadNewsCount;
  if (makesHeadline) {
    const article = createTradeMoveNewsArticle(
      target,
      'sell',
      quantity,
      state.dayNumber,
      state.gameTimeMinutes,
      nextNewsId++,
    );
    newsFeed = prependNewsArticle(newsFeed, article);
    unreadNewsCount += 1;
  }

  const next: EconomyState = {
    ...state,
    cash: Number((state.cash + proceeds).toFixed(2)),
    tradesExecutedTotal: state.tradesExecutedTotal + 1,
    newsFeed,
    unreadNewsCount,
    stocks: state.stocks.map((s) =>
      s.ticker === ticker
        ? { ...s, sharesOwned: remaining, avgCost: remaining === 0 ? 0 : s.avgCost }
        : s,
    ),
  };
  let nextWithToast = pushToast(next, `Sold ${quantity} ${ticker} for +$${proceeds.toLocaleString()}`, 'cash');
  nextWithToast = recordMissionAction(nextWithToast, { type: 'stock_trade' });
  return {
    state: nextWithToast,
    ok: true,
    message: 'Order filled',
  };
}

export function buyProperty(
  state: EconomyState,
  propertyId: string,
): { state: EconomyState; ok: boolean; message: string } {
  const prop = state.properties.find((p) => p.id === propertyId);
  if (!prop) return { state, ok: false, message: 'Property not found' };
  if (prop.owned) return { state, ok: false, message: 'Already owned' };
  if (state.cash < prop.price) return { state, ok: false, message: 'Insufficient funds' };

  const next: EconomyState = {
    ...state,
    cash: state.cash - prop.price,
    properties: state.properties.map((p) => (p.id === propertyId ? { ...p, owned: true } : p)),
  };
  return {
    state: pushToast(next, `Acquired ${prop.name}!`, 'cash'),
    ok: true,
    message: `Acquired ${prop.name}`,
  };
}

export function accrueRentalIncome(state: EconomyState, dtSeconds: number): EconomyState {
  const ratePerMin = state.properties.reduce((sum, p) => (p.owned ? sum + p.rentPerMinute : sum), 0);
  if (ratePerMin <= 0) return state;
  const earned = (ratePerMin / 60) * dtSeconds;
  return {
    ...state,
    unclaimedRent: state.unclaimedRent + earned,
  };
}

export function collectRent(state: EconomyState): { state: EconomyState; collected: number } {
  const collected = Math.floor(state.unclaimedRent);
  if (collected <= 0) return { state, collected: 0 };
  const next: EconomyState = {
    ...state,
    cash: state.cash + collected,
    unclaimedRent: state.unclaimedRent - collected,
  };
  return {
    state: pushToast(next, `Collected +$${collected.toLocaleString()} rental income`, 'cash'),
    collected,
  };
}

export function restAtSafeHouse(state: EconomyState): { state: EconomyState; ok: boolean } {
  const ownsAny = state.properties.some((p) => p.owned);
  if (!ownsAny) return { state, ok: false };
  const next: EconomyState = {
    ...state,
    wantedHeat: 0,
    wantedLevel: 0,
    vitals: {
      ...state.vitals,
      hp: state.vitals.maxHp,
      stamina: state.vitals.maxStamina,
    },
  };
  return {
    state: pushToast(next, 'Rested at safe house: Full Health, Stamina & Heat cleared', 'neutral'),
    ok: true,
  };
}

export function buyOrSelectVehicle(
  state: EconomyState,
  vehicleId: VehicleModelId,
): { state: EconomyState; ok: boolean; message: string } {
  const vehicle = state.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) return { state, ok: false, message: 'Vehicle not found' };

  if (vehicle.owned) {
    const next: EconomyState = { ...state, activeVehicleModel: vehicleId };
    return {
      state: pushToast(next, `Delivered ${vehicle.name} to your street`, 'neutral'),
      ok: true,
      message: 'Delivered to curb',
    };
  }

  const priceMult = computeCityNewsImpact(state.newsFeed).storePriceMultiplier;
  const vehiclePrice = getAdjustedStorePrice(vehicle.price, priceMult);

  if (state.cash < vehiclePrice) {
    return { state, ok: false, message: 'Insufficient funds' };
  }

  const next: EconomyState = {
    ...state,
    cash: state.cash - vehiclePrice,
    activeVehicleModel: vehicleId,
    vehicles: state.vehicles.map((v) => (v.id === vehicleId ? { ...v, owned: true } : v)),
  };
  return {
    state: pushToast(next, `Purchased ${vehicle.name} (${formatMoney(vehiclePrice)}) — delivered nearby!`, 'cash'),
    ok: true,
    message: `Purchased ${vehicle.name}`,
  };
}

export function calculatePortfolioValue(stocks: StockQuote[]): number {
  return stocks.reduce((sum, s) => sum + s.price * s.sharesOwned, 0);
}

export function calculateNetWorth(state: EconomyState): number {
  const stockVal = calculatePortfolioValue(state.stocks);
  const propVal = state.properties.reduce((sum, p) => (p.owned ? sum + p.price : sum), 0);
  const carVal = state.vehicles.reduce((sum, v) => (v.owned ? sum + v.price : sum), 0);
  return Math.round(state.cash + stockVal + propVal + carVal);
}

export function recordMissionAction(
  state: EconomyState,
  event: MissionActionEvent,
): EconomyState {
  const { missions, newlyCompleted } = applyMissionAction(state.dailyMissions, event);
  if (missions === state.dailyMissions) return state;
  let next: EconomyState = { ...state, dailyMissions: missions };
  for (const m of newlyCompleted) {
    next = pushToast(next, `Daily Mission Ready: ${m.title} — Claim in BayPhone`, 'secret');
  }
  return next;
}

export function checkSpatialMissionProgress(
  state: EconomyState,
  playerX: number,
  playerZ: number,
  district: string,
): { state: EconomyState; completedCount: number } {
  const { missions, newlyCompleted } = evaluateSpatialMissions(
    state.dailyMissions,
    playerX,
    playerZ,
    district,
  );
  if (missions === state.dailyMissions) return { state, completedCount: 0 };
  let next: EconomyState = { ...state, dailyMissions: missions };
  for (const m of newlyCompleted) {
    next = pushToast(next, `Daily Mission Ready: ${m.title} — Claim in BayPhone`, 'secret');
  }
  return { state: next, completedCount: newlyCompleted.length };
}

export function trackDailyMission(state: EconomyState, missionId: string): EconomyState {
  const target = state.dailyMissions.find((m) => m.id === missionId);
  if (!target) return state;
  return {
    ...state,
    trackedMissionId: missionId,
  };
}

export function claimDailyMissionReward(
  state: EconomyState,
  missionId: string,
): { state: EconomyState; ok: boolean; cash: number; reputation: number } {
  const target = state.dailyMissions.find((m) => m.id === missionId);
  if (!target || target.status !== 'completed') {
    return { state, ok: false, cash: 0, reputation: 0 };
  }

  const updatedMissions = state.dailyMissions.map((m) =>
    m.id === missionId ? { ...m, status: 'claimed' as const } : m,
  );
  const nextTracked =
    state.trackedMissionId === missionId
      ? updatedMissions.find((m) => m.status === 'active')?.id ?? null
      : state.trackedMissionId;

  let next: EconomyState = {
    ...state,
    cash: state.cash + target.rewardCash,
    reputation: state.reputation + target.rewardReputation,
    dailyMissions: updatedMissions,
    trackedMissionId: nextTracked,
  };

  next = pushToast(
    next,
    `Mission Complete: +$${target.rewardCash.toLocaleString()} & +${target.rewardReputation} Rep`,
    'cash',
  );

  return { state: next, ok: true, cash: target.rewardCash, reputation: target.rewardReputation };
}

export function advanceToNextDayMissions(
  state: EconomyState,
  randFn: () => number = Math.random,
): EconomyState {
  const nextDay = state.dayNumber + 1;
  const freshMissions = generateDailyMissions(
    nextDay,
    randFn,
    state.dailyMissions.map((m) => m.id),
  );
  const next: EconomyState = {
    ...state,
    dayNumber: nextDay,
    gameTimeMinutes: 510, // 8:30 AM fresh San Francisco morning
    dailyMissions: freshMissions,
    trackedMissionId: freshMissions[0]?.id ?? null,
  };
  return pushToast(next, `Day ${nextDay}: 3 new Daily Missions posted on BayPhone`, 'neutral');
}

export function formatMoney(amount: number): string {
  return '$' + Math.round(amount).toLocaleString('en-US');
}
