export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type ActiveOverlay = 'none' | 'inventory' | 'phone' | 'campus' | 'npc_chat' | 'character';

export type PhoneAppTab =
  | 'missions'
  | 'travel'
  | 'news'
  | 'badges'
  | 'careers'
  | 'stocks'
  | 'realty'
  | 'motors'
  | 'armory';

export type WeaponId = 'fists' | 'taser' | 'pistol' | 'carbine' | 'emp';

export type ConsumableId = 'espresso' | 'burrito' | 'medkit' | 'kevlar';

export type VehicleModelId = 'commuter_ev' | 'muscle_gt' | 'hyper_ev' | 'exec_suv';

export type CompanyId = 'aether' | 'quantis' | 'helios' | 'bayline';

export type GuardArchetype = 'enforcer' | 'marksman' | 'juggernaut';

export type WeatherState = 'clear' | 'foggy' | 'rainy';

export type OutfitId =
  | 'commuter_hoodie'
  | 'solar_lightwear'
  | 'fog_thermal'
  | 'storm_shell'
  | 'stealth_trench'
  | 'aether_exec'
  | 'drone_operator'
  | 'ghost_runner'
  | 'pacheights_blazer'
  | 'sfpd_tactical';

export type OutfitUnlockMode = 'starter' | 'purchase' | 'milestone';

export type SkinToneId = 'light' | 'warm' | 'olive' | 'deep';

export type HairColorId = 'obsidian' | 'espresso' | 'platinum' | 'copper';

export type HeadgearId = 'shades' | 'beanie' | 'cap' | 'visor';

export interface PlayerAppearance {
  outfitId: OutfitId;
  skinToneId: SkinToneId;
  hairColorId: HairColorId;
  headgearId: HeadgearId;
}

export type OutfitWeatherRating = 'optimal' | 'mixed' | 'mismatch';

export interface OutfitWeatherEffectLine {
  label: string;
  deltaText: string;
  kind: 'buff' | 'debuff';
}

export interface OutfitWeatherEffect {
  outfitId: OutfitId;
  weather: WeatherState;
  rating: OutfitWeatherRating;
  statusTitle: string;
  summary: string;
  moveSpeedMultiplier: number;
  staminaDrainMultiplier: number;
  staminaRegenMultiplier: number;
  damageTakenMultiplier: number;
  stealthVisibilityMultiplier: number;
  effects: OutfitWeatherEffectLine[];
}

export interface OutfitDef {
  id: OutfitId;
  name: string;
  shortName: string;
  category: string;
  idealWeather: WeatherState | 'all';
  idealLabel: string;
  description: string;
  price: number;
  unlockMode: OutfitUnlockMode;
  unlockTitle: string;
  unlockHint: string;
  jacketHex: number;
  pantsHex: number;
  accentHex: number;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent: string;
  hasCoatHem: boolean;
}

export interface OutfitUnlockProgress {
  outfitId: OutfitId;
  owned: boolean;
  unlockedByMilestone: boolean;
  progress: number;
  goal: number;
  unitLabel: string;
  pct: number;
}

export type MissionKind =
  | 'deliver_district'
  | 'scope_company'
  | 'work_shift'
  | 'steal_secret'
  | 'stock_trade'
  | 'neutralize_guard';

export type MissionCategory =
  | 'Courier'
  | 'Recon'
  | 'Corporate'
  | 'Espionage'
  | 'Market'
  | 'Security';

export type MissionStatus = 'active' | 'completed' | 'claimed';

export interface DailyMission {
  id: string;
  day: number;
  kind: MissionKind;
  category: MissionCategory;
  title: string;
  description: string;
  locationLabel: string;
  targetDistrict?: string;
  targetCompanyId?: CompanyId;
  targetX?: number;
  targetZ?: number;
  progress: number;
  goal: number;
  rewardCash: number;
  rewardReputation: number;
  status: MissionStatus;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  keyBind: string;
  damage: number;
  range: number;
  fireRate: number; // seconds between shots
  staminaCost: number;
  isRanged: boolean;
  price: number;
  ammoPackPrice: number;
  ammoPackAmount: number;
  maxAmmo: number;
  accentColor: string;
}

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  role: string;
  price: number;
  hpRestore: number;
  staminaRestore: number;
  armorRestore: number;
  accentColor: string;
}

export interface StolenSecret {
  id: string;
  companyId: CompanyId;
  companyName: string;
  ticker: string;
  title: string;
  classification: 'Prototype' | 'Algorithm' | 'Zero-Day' | 'Acquisition';
  fenceValue: number;
  stockImpactPct: number; // negative % crash on leak
  stolenAt: number;
}

export interface TechCompanyDef {
  id: CompanyId;
  name: string;
  ticker: string;
  district: string;
  x: number;
  z: number;
  color: string;
  accentHex: number;
  baseSalary: number;
  secretTitles: string[];
  securityLevel: number; // 1-3
}

export interface CareerState {
  employerId: CompanyId | null;
  tierIndex: number; // 0: Junior, 1: Senior, 2: Staff, 3: Principal, 4: VP Eng
  xp: number;
  shiftsCompleted: number;
}

export interface StockQuote {
  ticker: string;
  name: string;
  companyId: CompanyId | null;
  price: number;
  prevPrice: number;
  volatility: number;
  history: number[];
  sharesOwned: number;
  avgCost: number;
}

export interface PropertyDef {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  price: number;
  rentPerMinute: number;
  description: string;
  owned: boolean;
}

export interface VehicleDef {
  id: VehicleModelId;
  name: string;
  category: string;
  price: number;
  topSpeed: number;
  acceleration: number;
  handling: number;
  bodyHex: number;
  accentHex: number;
  owned: boolean;
}

export interface PlayerVitals {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  armor: number;
  maxArmor: number;
  regenDelayTimer: number;
  staminaDelayTimer: number;
}

export interface InventoryState {
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  ammo: Record<WeaponId, number>;
  consumables: Record<ConsumableId, number>;
  secrets: StolenSecret[];
}

export type NewsCategory = 'espionage' | 'market' | 'city';

export type NpcAttitudeMood = 'calm' | 'uneasy' | 'paranoid' | 'euphoric' | 'bearish';

export interface NewsArticle {
  id: string;
  outlet: string;
  category: NewsCategory;
  headline: string;
  summary: string;
  dayNumber: number;
  timestampMinutes: number;
  companyId?: CompanyId;
  ticker?: string;
  npcMood: NpcAttitudeMood;
  priceModifierDelta: number; // e.g. +0.14 = +14% store surge, -0.10 = -10% discount
  attitudeEffectLabel: string;
  priceEffectLabel: string;
}

export interface CityNewsImpact {
  storePriceMultiplier: number; // clamped 0.80 .. 1.40
  priceDeltaPct: number; // integer percentage vs 1.00 baseline
  npcMood: NpcAttitudeMood;
  moodLabel: string;
  moodDescription: string;
  guardSuspicionMultiplier: number; // 0.94 .. 1.24
  leadHeadline: string | null;
}

export interface EconomyState {
  cash: number;
  reputation: number;
  dayNumber: number;
  dailyMissions: DailyMission[];
  trackedMissionId: string | null;
  unclaimedRent: number;
  wantedLevel: number; // 0 to 5
  wantedHeat: number; // 0 to 100
  vitals: PlayerVitals;
  inventory: InventoryState;
  career: CareerState;
  stocks: StockQuote[];
  properties: PropertyDef[];
  vehicles: VehicleDef[];
  activeVehicleModel: VehicleModelId;
  secretsStolenTotal: number;
  guardsNeutralized: number;
  hospitalVisits: number;
  tradesExecutedTotal: number;
  driftSecondsTotal: number;
  unlockedAchievements: string[];
  gameTimeMinutes: number; // 0..1440 (starts at 16:30 golden hour = 990)
  newsFeed: NewsArticle[];
  unreadNewsCount: number;
  appearance: PlayerAppearance;
  ownedOutfits: OutfitId[];
  npcReputations: Record<string, NpcReputationRecord>;
  recon: ReconState;
  notifications: ToastMessage[];
}

export interface SpottedGuardInfo {
  id: string;
  companyId: CompanyId;
  archetype: GuardArchetype;
  label: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alerted: boolean;
  spottedAtDay: number;
  spottedAtMinutes: number;
}

export interface CampusReconSummary {
  companyId: CompanyId;
  scouted: boolean;
  guardIds: string[];
  lastScoutedDay: number;
  lastScoutedMinutes: number;
}

export interface ReconState {
  owned: boolean;
  upgradedOptics: boolean;
  battery: number; // 0..100
  batteryPacks: number;
  spottedGuards: Record<string, SpottedGuardInfo>;
  scoutedCampuses: Partial<Record<CompanyId, CampusReconSummary>>;
  totalScans: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'cash' | 'alert' | 'secret';
  createdAt: number;
}

export type NpcRole = 'civilian' | 'guard' | 'police';

export type NpcStandingTier = 'hostile' | 'wary' | 'neutral' | 'friendly' | 'trusted';

export type NpcSecretWillingness = 'refuses' | 'reluctant' | 'open' | 'willing' | 'divulged';

export type NpcDialogueChoiceTone =
  | 'rapport'
  | 'inquiry'
  | 'apology'
  | 'bribe'
  | 'intimidate'
  | 'secret';

export interface NpcReputationRecord {
  npcId: string;
  speaker: string;
  role: NpcRole;
  score: number; // -100 .. +100
  dialogueTurns: number;
  combatHitsReceived: number;
  knockdownsReceived: number;
  lastInteractionKind: 'none' | 'dialogue' | 'combat_hit' | 'combat_ko' | 'secret_shared';
  secretDivulged: boolean;
  divulgedSecretTitle?: string;
}

export interface NpcDialogueChoice {
  id: string;
  label: string;
  promptText: string;
  tone: NpcDialogueChoiceTone;
  reputationDelta: number;
  cashCost: number;
  locked: boolean;
  lockReason?: string;
  grantsSecret?: boolean;
  minScore?: number;
  badgeLabel: string;
}

export type NpcDialogueTone = 'ambient' | 'warning' | 'wanted' | 'police';

export interface NpcDialogueLine {
  id: string;
  speaker: string;
  role: NpcRole;
  district: string;
  text: string;
  tone: NpcDialogueTone;
}

export interface InteractPrompt {
  type: 'campus' | 'vehicle' | 'property' | 'npc';
  id: string;
  label: string;
  sublabel: string;
  key: 'E' | 'F' | 'T';
}

export interface MinimapActor {
  x: number;
  z: number;
  kind: 'guard' | 'police' | 'car' | 'campus' | 'property' | 'mission';
  color: string;
  alerted?: boolean;
  spotted?: boolean;
}

export type HitMarkerKind = 'hit' | 'knockdown' | 'kill';

export interface HitMarkerState {
  id: number;
  kind: HitMarkerKind;
  damage: number;
  weaponId: WeaponId;
  intensity: number; // 0..1 remaining flash intensity
}

export type NpcSpeedMode = 'standard' | 'fast';

export interface NpcChatTarget {
  id: string;
  speaker: string;
  role: NpcRole;
  district: string;
  distance: number;
}

export interface NpcChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  model?: string;
  choiceTone?: NpcDialogueChoiceTone;
  reputationDelta?: number;
  divulgedSecretTitle?: string;
  createdAt: number;
}

export interface FloatingDamageNumber {
  id: number;
  amount: number;
  screenX: number; // viewport % 0..100
  screenY: number; // viewport % 0..100
  life: number;
  maxLife: number;
  kind: HitMarkerKind;
  isCrit: boolean;
}

export type PhotoFilterPreset = 'clean' | 'noir' | 'chrome' | 'cinema';

export interface PhotoModeSettings {
  active: boolean;
  fov: number;
  rollDeg: number;
  filter: PhotoFilterPreset;
  hideHud: boolean;
}

export interface DroneGuardMarker {
  id: string;
  companyId: CompanyId;
  archetype: GuardArchetype;
  label: string;
  screenX: number; // 0..100 %
  screenY: number; // 0..100 %
  hpPct: number; // 0..100
  distanceMeters: number;
  alerted: boolean;
  spotted: boolean;
  occluded?: boolean;
  hidden?: boolean;
}

export interface DroneLaserGridMarker {
  id: string;
  companyId: CompanyId;
  label: string;
  beamCount: number;
  screenX: number; // 0..100 %
  screenY: number; // 0..100 %
  distanceMeters: number;
  occluded: boolean;
}

export interface DroneModeHudState {
  active: boolean;
  thermalMode: boolean;
  battery: number; // 0..100
  batteryPacks: number;
  upgradedOptics: boolean;
  altitudeMeters: number;
  scanRadiusMeters: number;
  distanceFromPlayerMeters: number;
  maxRangeMeters: number;
  droneX: number;
  droneZ: number;
  pulseActive: boolean;
  laserGridsDetected: number;
  nearestCampusId: CompanyId | null;
  nearestCampusName: string | null;
  nearestCampusDistance: number | null;
}

export interface HudSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  district: string;
  weather: WeatherState;
  inVehicle: boolean;
  vehicleName: string;
  speedMph: number;
  isSprinting: boolean;
  isDrifting: boolean;
  speedLinesIntensity: number;
  activePoliceCount: number;
  prompt: InteractPrompt | null;
  activeDialogue: NpcDialogueLine | null;
  hitMarker: HitMarkerState | null;
  damageNumbers: FloatingDamageNumber[];
  photoMode: PhotoModeSettings;
  droneMode: DroneModeHudState;
  droneGuardMarkers: DroneGuardMarker[];
  droneLaserMarkers: DroneLaserGridMarker[];
  minimapActors: MinimapActor[];
  nearbyNpcs: NpcChatTarget[];
}


