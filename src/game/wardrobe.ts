import { computeCityNewsImpact, getAdjustedStorePrice } from './news';
import {
  EconomyState,
  HairColorId,
  HeadgearId,
  OutfitDef,
  OutfitId,
  OutfitUnlockProgress,
  OutfitWeatherEffect,
  OutfitWeatherEffectLine,
  OutfitWeatherRating,
  PlayerAppearance,
  SkinToneId,
  WeatherState,
} from './types';

export interface AppearanceOption<T extends string> {
  id: T;
  label: string;
  hex: number;
  cssColor: string;
}

export const SKIN_TONES: Record<SkinToneId, AppearanceOption<SkinToneId>> = {
  light: { id: 'light', label: 'Porcelain', hex: 0xf1c7a7, cssColor: '#f1c7a7' },
  warm: { id: 'warm', label: 'Golden Tan', hex: 0xdba984, cssColor: '#dba984' },
  olive: { id: 'olive', label: 'Warm Olive', hex: 0xb6825c, cssColor: '#b6825c' },
  deep: { id: 'deep', label: 'Rich Espresso', hex: 0x734931, cssColor: '#734931' },
};

export const HAIR_COLORS: Record<HairColorId, AppearanceOption<HairColorId>> = {
  obsidian: { id: 'obsidian', label: 'Obsidian', hex: 0x1a1c22, cssColor: '#1a1c22' },
  espresso: { id: 'espresso', label: 'Chestnut', hex: 0x4b2e1f, cssColor: '#4b2e1f' },
  platinum: { id: 'platinum', label: 'Silver Ash', hex: 0xd1d5db, cssColor: '#d1d5db' },
  copper: { id: 'copper', label: 'Sunset Copper', hex: 0xb45309, cssColor: '#b45309' },
};

export interface HeadgearDef {
  id: HeadgearId;
  label: string;
  detail: string;
}

export const HEADGEAR_STYLES: Record<HeadgearId, HeadgearDef> = {
  shades: {
    id: 'shades',
    label: 'Street Shades',
    detail: 'Polarized wrap-around frames',
  },
  beanie: {
    id: 'beanie',
    label: 'Knit Beanie',
    detail: 'Marin coastal wool cuff',
  },
  cap: {
    id: 'cap',
    label: 'Founder Cap',
    detail: 'Structured low-crown street cap',
  },
  visor: {
    id: 'visor',
    label: 'Optic Visor',
    detail: 'Tinted recon AR shield',
  },
};

export const OUTFITS: Record<OutfitId, OutfitDef> = {
  commuter_hoodie: {
    id: 'commuter_hoodie',
    name: 'FiDi Tech Hoodie',
    shortName: 'Tech Hoodie',
    category: 'Everyday Layers',
    idealWeather: 'all',
    idealLabel: 'All-Weather Baseline',
    description:
      'Charcoal zip fleece and dark selvedge denim. Comfortable in mild sunshine, mildly damp in coastal fog or downpours.',
    price: 0,
    unlockMode: 'starter',
    unlockTitle: 'Starter Issue',
    unlockHint: 'Available in your starter wardrobe',
    jacketHex: 0x1e293b,
    pantsHex: 0x334155,
    accentHex: 0xf59e0b,
    swatchPrimary: '#1e293b',
    swatchSecondary: '#334155',
    swatchAccent: '#f59e0b',
    hasCoatHem: false,
  },
  solar_lightwear: {
    id: 'solar_lightwear',
    name: 'Mission Light Wear',
    shortName: 'Light Wear',
    category: 'Sun & Warmth',
    idealWeather: 'clear',
    idealLabel: 'Best in Clear Sun',
    description:
      'Breathable linen overshirt and lightweight chinos built for sunny Mission afternoons. Leaves you shivering in SF fog and rain.',
    price: 0,
    unlockMode: 'starter',
    unlockTitle: 'Starter Issue',
    unlockHint: 'Available in your starter wardrobe',
    jacketHex: 0xe7e5e4,
    pantsHex: 0x78716c,
    accentHex: 0xf97316,
    swatchPrimary: '#e7e5e4',
    swatchSecondary: '#78716c',
    swatchAccent: '#f97316',
    hasCoatHem: false,
  },
  fog_thermal: {
    id: 'fog_thermal',
    name: 'Karl Thermal Gear',
    shortName: 'Thermal Gear',
    category: 'Marine Layer Insulation',
    idealWeather: 'foggy',
    idealLabel: 'Best in Coastal Fog',
    description:
      'Quilted thermal parka and fleece-lined cargo trousers tuned for Karl the Fog. Traps excess heat under clear sunshine.',
    price: 0,
    unlockMode: 'starter',
    unlockTitle: 'Starter Issue',
    unlockHint: 'Available in your starter wardrobe',
    jacketHex: 0x334155,
    pantsHex: 0x1e293b,
    accentHex: 0x94a3b8,
    swatchPrimary: '#334155',
    swatchSecondary: '#1e293b',
    swatchAccent: '#94a3b8',
    hasCoatHem: true,
  },
  storm_shell: {
    id: 'storm_shell',
    name: 'Pacific Storm Shell',
    shortName: 'Storm Shell',
    category: 'Waterproof Technical',
    idealWeather: 'rainy',
    idealLabel: 'Best in Pacific Rain',
    description:
      'Seam-sealed cobalt hardshell and hydro-repellent pants for relentless Embarcadero storms. Feels stuffy during dry sunny weather.',
    price: 0,
    unlockMode: 'starter',
    unlockTitle: 'Starter Issue',
    unlockHint: 'Available in your starter wardrobe',
    jacketHex: 0x0f3b5f,
    pantsHex: 0x0f172a,
    accentHex: 0x38bdf8,
    swatchPrimary: '#0f3b5f',
    swatchSecondary: '#0f172a',
    swatchAccent: '#38bdf8',
    hasCoatHem: false,
  },
  stealth_trench: {
    id: 'stealth_trench',
    name: 'Presidio Recon Trench',
    shortName: 'Recon Trench',
    category: 'Covert Storm Coat',
    idealWeather: 'foggy',
    idealLabel: 'Fog & Rain Stealth',
    description:
      'Matte-obsidian storm-weave trench coat engineered to break your silhouette in fog and rain, at the cost of daytime heat.',
    price: 1600,
    unlockMode: 'purchase',
    unlockTitle: 'Boutique Purchase',
    unlockHint: 'Purchase in Character & Wardrobe',
    jacketHex: 0x111827,
    pantsHex: 0x090d16,
    accentHex: 0xef4444,
    swatchPrimary: '#111827',
    swatchSecondary: '#090d16',
    swatchAccent: '#ef4444',
    hasCoatHem: true,
  },
  aether_exec: {
    id: 'aether_exec',
    name: 'Aether Executive Suit',
    shortName: 'Exec Suit',
    category: 'Corporate Tailored',
    idealWeather: 'clear',
    idealLabel: 'Clear & Fog Endurance',
    description:
      'Tailored midnight merino suit earned on SF corporate ladders. Cool in sun and poised in fog, though stiff in heavy rain.',
    price: 0,
    unlockMode: 'milestone',
    unlockTitle: 'Career Rank',
    unlockHint: 'Reach Senior Systems Engineer (100 Career XP)',
    jacketHex: 0x172554,
    pantsHex: 0x1e293b,
    accentHex: 0xdc2626,
    swatchPrimary: '#172554',
    swatchSecondary: '#1e293b',
    swatchAccent: '#dc2626',
    hasCoatHem: false,
  },
  drone_operator: {
    id: 'drone_operator',
    name: 'SkyPulse Recon Parka',
    shortName: 'Recon Parka',
    category: 'UAV Field Kit',
    idealWeather: 'foggy',
    idealLabel: 'Fog & Rain Recon',
    description:
      'Weather-sealed tactical field parka unlocked via SkyPulse drone ops. Cuts guard sightlines and extends field stamina.',
    price: 0,
    unlockMode: 'milestone',
    unlockTitle: 'Drone Recon',
    unlockHint: 'Scout 2 corporate campuses with the Recon Drone',
    jacketHex: 0x273830,
    pantsHex: 0x18181b,
    accentHex: 0x22d3ee,
    swatchPrimary: '#273830',
    swatchSecondary: '#18181b',
    swatchAccent: '#22d3ee',
    hasCoatHem: true,
  },
  ghost_runner: {
    id: 'ghost_runner',
    name: 'Bayline Ghost Runner',
    shortName: 'Ghost Runner',
    category: 'Espionage Stealth',
    idealWeather: 'rainy',
    idealLabel: 'Night & Storm Stealth',
    description:
      'Ultra-light carbon street rig earned by exfiltrating corporate IP. Maximizes sprint speed and masks your profile.',
    price: 0,
    unlockMode: 'milestone',
    unlockTitle: 'Espionage Milestone',
    unlockHint: 'Steal 2 corporate secrets from tech campuses',
    jacketHex: 0x0f172a,
    pantsHex: 0x090d16,
    accentHex: 0xf97316,
    swatchPrimary: '#0f172a',
    swatchSecondary: '#090d16',
    swatchAccent: '#f97316',
    hasCoatHem: false,
  },
  pacheights_blazer: {
    id: 'pacheights_blazer',
    name: 'Pac Heights Cashmere',
    shortName: 'Pac Cashmere',
    category: 'Safe House Luxury',
    idealWeather: 'clear',
    idealLabel: 'Sun & Fog Luxury',
    description:
      'Architectural camel overcoat unlocked by acquiring San Francisco real estate. Balances insulation and rapid recovery.',
    price: 0,
    unlockMode: 'milestone',
    unlockTitle: 'Safe House Deed',
    unlockHint: 'Purchase your first San Francisco safe house',
    jacketHex: 0xa89880,
    pantsHex: 0x292524,
    accentHex: 0xfacc15,
    swatchPrimary: '#a89880',
    swatchSecondary: '#292524',
    swatchAccent: '#facc15',
    hasCoatHem: true,
  },
  sfpd_tactical: {
    id: 'sfpd_tactical',
    name: 'Embarcadero Riot Shell',
    shortName: 'Riot Shell',
    category: 'Ballistic Heavywear',
    idealWeather: 'rainy',
    idealLabel: 'Heavy Storm Armor',
    description:
      'Kevlar-plated storm shell earned in street firefights. Absorbs heavy incoming fire across fog and coastal storms.',
    price: 0,
    unlockMode: 'milestone',
    unlockTitle: 'Street Enforcer',
    unlockHint: 'Neutralize 5 hostile guards or SFPD units',
    jacketHex: 0x1f2937,
    pantsHex: 0x111827,
    accentHex: 0xeab308,
    swatchPrimary: '#1f2937',
    swatchSecondary: '#111827',
    swatchAccent: '#eab308',
    hasCoatHem: false,
  },
};

export const OUTFIT_ORDER: OutfitId[] = [
  'commuter_hoodie',
  'solar_lightwear',
  'fog_thermal',
  'storm_shell',
  'stealth_trench',
  'aether_exec',
  'drone_operator',
  'ghost_runner',
  'pacheights_blazer',
  'sfpd_tactical',
];

export const STARTER_OWNED_OUTFITS: OutfitId[] = [
  'commuter_hoodie',
  'solar_lightwear',
  'fog_thermal',
  'storm_shell',
];

export function createInitialAppearance(): PlayerAppearance {
  return {
    outfitId: 'commuter_hoodie',
    skinToneId: 'warm',
    hairColorId: 'obsidian',
    headgearId: 'shades',
  };
}

interface RawWeatherProfileSpec {
  rating: OutfitWeatherRating;
  statusTitle: string;
  summary: string;
  moveSpeedMultiplier: number;
  staminaDrainMultiplier: number;
  staminaRegenMultiplier: number;
  damageTakenMultiplier: number;
  stealthVisibilityMultiplier: number;
}

const OUTFIT_WEATHER_MATRIX: Record<OutfitId, Record<WeatherState, RawWeatherProfileSpec>> = {
  commuter_hoodie: {
    clear: {
      rating: 'optimal',
      statusTitle: 'Golden Hour Comfort',
      summary: 'Crisp cotton fleece breathes well in mild afternoon sunshine.',
      moveSpeedMultiplier: 1.0,
      staminaDrainMultiplier: 0.95,
      staminaRegenMultiplier: 1.06,
      damageTakenMultiplier: 1.0,
      stealthVisibilityMultiplier: 1.0,
    },
    foggy: {
      rating: 'mixed',
      statusTitle: 'Chilled Cotton',
      summary: 'Thin hoodie cuffs let coastal dampness slow your stamina recovery.',
      moveSpeedMultiplier: 0.98,
      staminaDrainMultiplier: 1.06,
      staminaRegenMultiplier: 0.92,
      damageTakenMultiplier: 1.0,
      stealthVisibilityMultiplier: 1.0,
    },
    rainy: {
      rating: 'mismatch',
      statusTitle: 'Soaked Denim',
      summary: 'Waterlogged fleece weighs down sprints and hampers recovery.',
      moveSpeedMultiplier: 0.92,
      staminaDrainMultiplier: 1.14,
      staminaRegenMultiplier: 0.88,
      damageTakenMultiplier: 1.06,
      stealthVisibilityMultiplier: 1.0,
    },
  },
  solar_lightwear: {
    clear: {
      rating: 'optimal',
      statusTitle: 'Sun-Ready Flow',
      summary: 'Featherweight linen keeps you agile and tireless under clear SF skies.',
      moveSpeedMultiplier: 1.14,
      staminaDrainMultiplier: 0.75,
      staminaRegenMultiplier: 1.22,
      damageTakenMultiplier: 1.04,
      stealthVisibilityMultiplier: 1.05,
    },
    foggy: {
      rating: 'mismatch',
      statusTitle: 'Freezing Marine Layer',
      summary: 'Zero wind insulation drains endurance fast and leaves you exposed.',
      moveSpeedMultiplier: 0.95,
      staminaDrainMultiplier: 1.28,
      staminaRegenMultiplier: 0.8,
      damageTakenMultiplier: 1.12,
      stealthVisibilityMultiplier: 1.08,
    },
    rainy: {
      rating: 'mismatch',
      statusTitle: 'Drenched & Exposed',
      summary: 'Saturated light fabric slows movement and weakens impact resistance.',
      moveSpeedMultiplier: 0.88,
      staminaDrainMultiplier: 1.32,
      staminaRegenMultiplier: 0.78,
      damageTakenMultiplier: 1.18,
      stealthVisibilityMultiplier: 1.06,
    },
  },
  fog_thermal: {
    clear: {
      rating: 'mismatch',
      statusTitle: 'Overheating in Sun',
      summary: 'Heavy thermal lining traps heat in direct sun, sapping sprint stamina.',
      moveSpeedMultiplier: 0.92,
      staminaDrainMultiplier: 1.26,
      staminaRegenMultiplier: 0.82,
      damageTakenMultiplier: 0.95,
      stealthVisibilityMultiplier: 1.0,
    },
    foggy: {
      rating: 'optimal',
      statusTitle: 'Marine Layer Insulation',
      summary: 'Slate thermal weave locks in warmth, cushions blows, and blends into fog.',
      moveSpeedMultiplier: 1.04,
      staminaDrainMultiplier: 0.76,
      staminaRegenMultiplier: 1.22,
      damageTakenMultiplier: 0.82,
      stealthVisibilityMultiplier: 0.82,
    },
    rainy: {
      rating: 'mixed',
      statusTitle: 'Damp Parka Padding',
      summary: 'Thick quilting absorbs hits, though soaked outer fleece feels heavier.',
      moveSpeedMultiplier: 0.94,
      staminaDrainMultiplier: 1.08,
      staminaRegenMultiplier: 0.9,
      damageTakenMultiplier: 0.9,
      stealthVisibilityMultiplier: 0.94,
    },
  },
  storm_shell: {
    clear: {
      rating: 'mismatch',
      statusTitle: 'Sauna Shell Effect',
      summary: 'Sealed waterproof membrane traps heat and glints in bright sunlight.',
      moveSpeedMultiplier: 0.96,
      staminaDrainMultiplier: 1.22,
      staminaRegenMultiplier: 0.85,
      damageTakenMultiplier: 0.98,
      stealthVisibilityMultiplier: 1.1,
    },
    foggy: {
      rating: 'mixed',
      statusTitle: 'Windproof Barrier',
      summary: 'Blocks damp gusts effectively, though crisp shell fabric rustles slightly.',
      moveSpeedMultiplier: 1.0,
      staminaDrainMultiplier: 0.94,
      staminaRegenMultiplier: 1.08,
      damageTakenMultiplier: 0.92,
      stealthVisibilityMultiplier: 1.06,
    },
    rainy: {
      rating: 'optimal',
      statusTitle: 'Hydro-Sealed Traction',
      summary: 'Sheds driving rain effortlessly for faster sprints, rapid recovery, and storm armor.',
      moveSpeedMultiplier: 1.12,
      staminaDrainMultiplier: 0.78,
      staminaRegenMultiplier: 1.18,
      damageTakenMultiplier: 0.85,
      stealthVisibilityMultiplier: 0.92,
    },
  },
  stealth_trench: {
    clear: {
      rating: 'mismatch',
      statusTitle: 'Heavy Coat Heat',
      summary: 'Long obsidian wool-weave runs warm in daylight, slowing sprints.',
      moveSpeedMultiplier: 0.94,
      staminaDrainMultiplier: 1.18,
      staminaRegenMultiplier: 0.88,
      damageTakenMultiplier: 0.92,
      stealthVisibilityMultiplier: 0.96,
    },
    foggy: {
      rating: 'optimal',
      statusTitle: 'Ghost in the Mist',
      summary: 'Matte low-profile coat masks your silhouette against guards and patrol cruisers.',
      moveSpeedMultiplier: 1.02,
      staminaDrainMultiplier: 0.86,
      staminaRegenMultiplier: 1.1,
      damageTakenMultiplier: 0.86,
      stealthVisibilityMultiplier: 0.74,
    },
    rainy: {
      rating: 'optimal',
      statusTitle: 'Nightfall Operative',
      summary: 'Storm-treated trench sheds rain while cutting enemy sightlines in downpours.',
      moveSpeedMultiplier: 1.08,
      staminaDrainMultiplier: 0.88,
      staminaRegenMultiplier: 1.12,
      damageTakenMultiplier: 0.86,
      stealthVisibilityMultiplier: 0.8,
    },
  },
  aether_exec: {
    clear: {
      rating: 'optimal',
      statusTitle: 'Boardroom Precision',
      summary: 'Lightweight merino suiting keeps stride crisp and stamina balanced across sunny FiDi blocks.',
      moveSpeedMultiplier: 1.08,
      staminaDrainMultiplier: 0.84,
      staminaRegenMultiplier: 1.18,
      damageTakenMultiplier: 0.94,
      stealthVisibilityMultiplier: 0.9,
    },
    foggy: {
      rating: 'optimal',
      statusTitle: 'Tailored Windbreak',
      summary: 'Structured double-weave wool blocks bay breeze while keeping corporate low-profile poise.',
      moveSpeedMultiplier: 1.03,
      staminaDrainMultiplier: 0.9,
      staminaRegenMultiplier: 1.12,
      damageTakenMultiplier: 0.92,
      stealthVisibilityMultiplier: 0.86,
    },
    rainy: {
      rating: 'mixed',
      statusTitle: 'Damp Wool Suit',
      summary: 'Fine tailoring soaks up heavy rain faster, slightly weighing sprints while keeping poise.',
      moveSpeedMultiplier: 0.95,
      staminaDrainMultiplier: 1.12,
      staminaRegenMultiplier: 0.92,
      damageTakenMultiplier: 0.96,
      stealthVisibilityMultiplier: 0.92,
    },
  },
  drone_operator: {
    clear: {
      rating: 'mixed',
      statusTitle: 'Warm Sensor Parka',
      summary: 'Technical ripstop feels warm in full sun, though low-glare fabric still hides your profile.',
      moveSpeedMultiplier: 0.98,
      staminaDrainMultiplier: 1.08,
      staminaRegenMultiplier: 0.95,
      damageTakenMultiplier: 0.9,
      stealthVisibilityMultiplier: 0.86,
    },
    foggy: {
      rating: 'optimal',
      statusTitle: 'UAV Field Telemetry',
      summary: 'Thermal-lined operator shell keeps stamina crisp and conceals you inside Karl the Fog.',
      moveSpeedMultiplier: 1.08,
      staminaDrainMultiplier: 0.78,
      staminaRegenMultiplier: 1.2,
      damageTakenMultiplier: 0.84,
      stealthVisibilityMultiplier: 0.72,
    },
    rainy: {
      rating: 'optimal',
      statusTitle: 'All-Weather Recon Kit',
      summary: 'Storm hood seals out downpours while maintaining fast field pacing and low visibility.',
      moveSpeedMultiplier: 1.06,
      staminaDrainMultiplier: 0.82,
      staminaRegenMultiplier: 1.16,
      damageTakenMultiplier: 0.84,
      stealthVisibilityMultiplier: 0.76,
    },
  },
  ghost_runner: {
    clear: {
      rating: 'mixed',
      statusTitle: 'Daylight Runner',
      summary: 'Carbon stretch mesh delivers peak sprint speed, though matte dark weave attracts sun heat.',
      moveSpeedMultiplier: 1.12,
      staminaDrainMultiplier: 1.06,
      staminaRegenMultiplier: 1.04,
      damageTakenMultiplier: 0.96,
      stealthVisibilityMultiplier: 0.82,
    },
    foggy: {
      rating: 'optimal',
      statusTitle: 'Phantom in the Fog',
      summary: 'Low-signature weave pairs blistering sprint speed with extreme concealment.',
      moveSpeedMultiplier: 1.14,
      staminaDrainMultiplier: 0.74,
      staminaRegenMultiplier: 1.22,
      damageTakenMultiplier: 0.88,
      stealthVisibilityMultiplier: 0.68,
    },
    rainy: {
      rating: 'optimal',
      statusTitle: 'Storm Exfiltration',
      summary: 'Hydrophobic stealth weave cuts through Pacific storms without breaking stride.',
      moveSpeedMultiplier: 1.16,
      staminaDrainMultiplier: 0.76,
      staminaRegenMultiplier: 1.18,
      damageTakenMultiplier: 0.88,
      stealthVisibilityMultiplier: 0.72,
    },
  },
  pacheights_blazer: {
    clear: {
      rating: 'optimal',
      statusTitle: 'Pacific Heights Ease',
      summary: 'Breathable cashmere-silk blend maximizes stamina recovery and effortless hillside speed.',
      moveSpeedMultiplier: 1.1,
      staminaDrainMultiplier: 0.78,
      staminaRegenMultiplier: 1.28,
      damageTakenMultiplier: 0.9,
      stealthVisibilityMultiplier: 0.94,
    },
    foggy: {
      rating: 'optimal',
      statusTitle: 'Presidio Evening Coat',
      summary: 'Warm cashmere hem locks out the chill while preserving nimble stamina regen.',
      moveSpeedMultiplier: 1.06,
      staminaDrainMultiplier: 0.82,
      staminaRegenMultiplier: 1.24,
      damageTakenMultiplier: 0.85,
      stealthVisibilityMultiplier: 0.88,
    },
    rainy: {
      rating: 'mismatch',
      statusTitle: 'Waterlogged Cashmere',
      summary: 'Delicate luxury wool absorbs driving rain, making sprints sluggish until skies clear.',
      moveSpeedMultiplier: 0.91,
      staminaDrainMultiplier: 1.18,
      staminaRegenMultiplier: 0.86,
      damageTakenMultiplier: 0.98,
      stealthVisibilityMultiplier: 1.02,
    },
  },
  sfpd_tactical: {
    clear: {
      rating: 'mixed',
      statusTitle: 'Heavy Ballistic Heat',
      summary: 'Ceramic-reinforced vest blunts incoming rounds even in clear heat at extra sprint cost.',
      moveSpeedMultiplier: 0.93,
      staminaDrainMultiplier: 1.22,
      staminaRegenMultiplier: 0.88,
      damageTakenMultiplier: 0.76,
      stealthVisibilityMultiplier: 1.08,
    },
    foggy: {
      rating: 'optimal',
      statusTitle: 'Tactical Perimeter Armor',
      summary: 'Cool fog keeps heavy Kevlar plates comfortable for top-tier ballistic protection.',
      moveSpeedMultiplier: 1.02,
      staminaDrainMultiplier: 0.88,
      staminaRegenMultiplier: 1.1,
      damageTakenMultiplier: 0.72,
      stealthVisibilityMultiplier: 0.9,
    },
    rainy: {
      rating: 'optimal',
      statusTitle: 'Storm-Sealed Riot Plate',
      summary: 'Waterproof ballistic laminate turns downpours into an armored urban fortress.',
      moveSpeedMultiplier: 1.04,
      staminaDrainMultiplier: 0.86,
      staminaRegenMultiplier: 1.12,
      damageTakenMultiplier: 0.72,
      stealthVisibilityMultiplier: 0.92,
    },
  },
};

function formatSignedPct(delta: number): string {
  const pct = Math.round(delta * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

export function computeOutfitWeatherEffects(
  outfitId: OutfitId,
  weather: WeatherState,
): OutfitWeatherEffect {
  const spec =
    OUTFIT_WEATHER_MATRIX[outfitId]?.[weather] ??
    OUTFIT_WEATHER_MATRIX.commuter_hoodie.clear;

  const effects: OutfitWeatherEffectLine[] = [];

  const speedDelta = spec.moveSpeedMultiplier - 1;
  if (Math.abs(speedDelta) >= 0.015) {
    effects.push({
      label: 'Run Speed',
      deltaText: `${formatSignedPct(speedDelta)} Speed`,
      kind: speedDelta > 0 ? 'buff' : 'debuff',
    });
  }

  // Lower stamina drain multiplier = buff; higher = debuff
  const drainDelta = spec.staminaDrainMultiplier - 1;
  if (Math.abs(drainDelta) >= 0.015) {
    effects.push({
      label: 'Sprint Cost',
      deltaText: `${formatSignedPct(drainDelta)} Stamina Drain`,
      kind: drainDelta < 0 ? 'buff' : 'debuff',
    });
  }

  const regenDelta = spec.staminaRegenMultiplier - 1;
  if (Math.abs(regenDelta) >= 0.015) {
    effects.push({
      label: 'Recovery',
      deltaText: `${formatSignedPct(regenDelta)} Stamina Regen`,
      kind: regenDelta > 0 ? 'buff' : 'debuff',
    });
  }

  // Lower incoming damage multiplier = buff; higher = debuff
  const dmgDelta = spec.damageTakenMultiplier - 1;
  if (Math.abs(dmgDelta) >= 0.015) {
    effects.push({
      label: 'Protection',
      deltaText: `${formatSignedPct(dmgDelta)} Damage Taken`,
      kind: dmgDelta < 0 ? 'buff' : 'debuff',
    });
  }

  // Lower enemy detection multiplier = buff; higher = debuff
  const stealthDelta = spec.stealthVisibilityMultiplier - 1;
  if (Math.abs(stealthDelta) >= 0.015) {
    effects.push({
      label: 'Stealth',
      deltaText: `${formatSignedPct(stealthDelta)} Detection`,
      kind: stealthDelta < 0 ? 'buff' : 'debuff',
    });
  }

  return {
    outfitId,
    weather,
    rating: spec.rating,
    statusTitle: spec.statusTitle,
    summary: spec.summary,
    moveSpeedMultiplier: spec.moveSpeedMultiplier,
    staminaDrainMultiplier: spec.staminaDrainMultiplier,
    staminaRegenMultiplier: spec.staminaRegenMultiplier,
    damageTakenMultiplier: spec.damageTakenMultiplier,
    stealthVisibilityMultiplier: spec.stealthVisibilityMultiplier,
    effects,
  };
}

let wardrobeToastSeq = 90000;

function appendWardrobeToast(
  state: EconomyState,
  text: string,
  tone: 'neutral' | 'cash' | 'alert' | 'secret' = 'neutral',
): EconomyState {
  return {
    ...state,
    notifications: [
      ...state.notifications.slice(-3),
      { id: wardrobeToastSeq++, text, tone, createdAt: Date.now() },
    ],
  };
}

export function setPlayerSkinTone(
  state: EconomyState,
  skinToneId: SkinToneId,
): EconomyState {
  if (!SKIN_TONES[skinToneId] || state.appearance.skinToneId === skinToneId) return state;
  return {
    ...state,
    appearance: {
      ...state.appearance,
      skinToneId,
    },
  };
}

export function setPlayerHairColor(
  state: EconomyState,
  hairColorId: HairColorId,
): EconomyState {
  if (!HAIR_COLORS[hairColorId] || state.appearance.hairColorId === hairColorId) return state;
  return {
    ...state,
    appearance: {
      ...state.appearance,
      hairColorId,
    },
  };
}

export function setPlayerHeadgear(
  state: EconomyState,
  headgearId: HeadgearId,
): EconomyState {
  if (!HEADGEAR_STYLES[headgearId] || state.appearance.headgearId === headgearId) return state;
  return {
    ...state,
    appearance: {
      ...state.appearance,
      headgearId,
    },
  };
}

interface OutfitMilestoneSpec {
  goal: number;
  unitLabel: string;
  getProgress: (state: EconomyState) => number;
}

const OUTFIT_MILESTONES: Partial<Record<OutfitId, OutfitMilestoneSpec>> = {
  aether_exec: {
    goal: 100,
    unitLabel: 'XP',
    getProgress: (s) => (s.career.tierIndex >= 1 ? 100 : s.career.xp),
  },
  drone_operator: {
    goal: 2,
    unitLabel: 'campuses',
    getProgress: (s) => Object.values(s.recon.scoutedCampuses).filter((c) => c?.scouted).length,
  },
  ghost_runner: {
    goal: 2,
    unitLabel: 'secrets',
    getProgress: (s) => s.secretsStolenTotal,
  },
  pacheights_blazer: {
    goal: 1,
    unitLabel: 'safehouse',
    getProgress: (s) => s.properties.filter((p) => p.owned).length,
  },
  sfpd_tactical: {
    goal: 5,
    unitLabel: 'neutralized',
    getProgress: (s) => s.guardsNeutralized,
  },
};

export function evaluateOutfitUnlockProgress(
  state: EconomyState,
): Record<OutfitId, OutfitUnlockProgress> {
  const ownedSet = new Set(state.ownedOutfits);
  const result = {} as Record<OutfitId, OutfitUnlockProgress>;

  for (const id of OUTFIT_ORDER) {
    const def = OUTFITS[id];
    const spec = OUTFIT_MILESTONES[id];
    if (spec) {
      const raw = Math.max(0, spec.getProgress(state));
      const unlockedByMilestone = ownedSet.has(id) || raw >= spec.goal;
      const progress = unlockedByMilestone ? spec.goal : Math.min(spec.goal, raw);
      const pct = Math.max(0, Math.min(100, Math.round((progress / Math.max(1, spec.goal)) * 100)));
      result[id] = {
        outfitId: id,
        owned: unlockedByMilestone,
        unlockedByMilestone,
        progress,
        goal: spec.goal,
        unitLabel: spec.unitLabel,
        pct,
      };
    } else {
      const owned = ownedSet.has(id) || def.unlockMode === 'starter';
      result[id] = {
        outfitId: id,
        owned,
        unlockedByMilestone: false,
        progress: owned ? 1 : 0,
        goal: 1,
        unitLabel: 'unlock',
        pct: owned ? 100 : 0,
      };
    }
  }

  return result;
}

export function applyOutfitUnlocks(state: EconomyState): {
  state: EconomyState;
  newlyUnlocked: OutfitDef[];
} {
  const ownedSet = new Set(state.ownedOutfits);
  const newlyUnlocked: OutfitDef[] = [];

  for (const id of OUTFIT_ORDER) {
    if (ownedSet.has(id)) continue;
    const spec = OUTFIT_MILESTONES[id];
    if (!spec) continue;
    if (spec.getProgress(state) >= spec.goal) {
      ownedSet.add(id);
      newlyUnlocked.push(OUTFITS[id]);
    }
  }

  if (newlyUnlocked.length === 0) {
    return { state, newlyUnlocked };
  }

  let next: EconomyState = {
    ...state,
    ownedOutfits: Array.from(ownedSet),
  };

  for (const outfit of newlyUnlocked) {
    next = appendWardrobeToast(
      next,
      `Outfit Unlocked: ${outfit.name} (${outfit.unlockTitle}) — Equip in Wardrobe [C]`,
      'secret',
    );
  }

  return { state: next, newlyUnlocked };
}

export function buyOrEquipOutfit(
  state: EconomyState,
  outfitId: OutfitId,
  currentWeather: WeatherState,
): { state: EconomyState; ok: boolean; message: string } {
  const def = OUTFITS[outfitId];
  if (!def) {
    return { state, ok: false, message: 'Outfit not found' };
  }

  const milestoneSpec = OUTFIT_MILESTONES[outfitId];
  const unlockedByMilestone = Boolean(milestoneSpec && milestoneSpec.getProgress(state) >= milestoneSpec.goal);
  const owned = state.ownedOutfits.includes(outfitId) || unlockedByMilestone;
  const nextOwnedOutfits =
    unlockedByMilestone && !state.ownedOutfits.includes(outfitId)
      ? [...state.ownedOutfits, outfitId]
      : state.ownedOutfits;

  const fx = computeOutfitWeatherEffects(outfitId, currentWeather);
  const ratingTag =
    fx.rating === 'optimal'
      ? `BUFF: ${fx.statusTitle}`
      : fx.rating === 'mismatch'
        ? `DEBUFF: ${fx.statusTitle}`
        : `MIXED: ${fx.statusTitle}`;

  if (owned) {
    if (state.appearance.outfitId === outfitId) {
      return {
        state:
          nextOwnedOutfits === state.ownedOutfits
            ? state
            : { ...state, ownedOutfits: nextOwnedOutfits },
        ok: true,
        message: `${def.name} already equipped`,
      };
    }
    const next: EconomyState = {
      ...state,
      ownedOutfits: nextOwnedOutfits,
      appearance: {
        ...state.appearance,
        outfitId,
      },
    };
    return {
      state: appendWardrobeToast(
        next,
        `Equipped ${def.name} (${ratingTag})`,
        fx.rating === 'mismatch' ? 'alert' : 'neutral',
      ),
      ok: true,
      message: `Equipped ${def.name}`,
    };
  }

  if (def.unlockMode === 'milestone') {
    return { state, ok: false, message: def.unlockHint };
  }

  const priceMult = computeCityNewsImpact(state.newsFeed).storePriceMultiplier;
  const effectivePrice = getAdjustedStorePrice(def.price, priceMult);
  if (state.cash < effectivePrice) {
    return { state, ok: false, message: 'Insufficient funds' };
  }

  const next: EconomyState = {
    ...state,
    cash: state.cash - effectivePrice,
    ownedOutfits: [...nextOwnedOutfits, outfitId],
    appearance: {
      ...state.appearance,
      outfitId,
    },
  };
  return {
    state: appendWardrobeToast(
      next,
      `Purchased & equipped ${def.name} ($${effectivePrice.toLocaleString('en-US')}) — ${ratingTag}`,
      'cash',
    ),
    ok: true,
    message: `Purchased ${def.name}`,
  };
}
