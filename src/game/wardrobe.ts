import { computeCityNewsImpact, getAdjustedStorePrice } from './news';
import {
  EconomyState,
  HairColorId,
  HeadgearId,
  OutfitDef,
  OutfitId,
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
    jacketHex: 0x111827,
    pantsHex: 0x090d16,
    accentHex: 0xef4444,
    swatchPrimary: '#111827',
    swatchSecondary: '#090d16',
    swatchAccent: '#ef4444',
    hasCoatHem: true,
  },
};

export const OUTFIT_ORDER: OutfitId[] = [
  'commuter_hoodie',
  'solar_lightwear',
  'fog_thermal',
  'storm_shell',
  'stealth_trench',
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

export function buyOrEquipOutfit(
  state: EconomyState,
  outfitId: OutfitId,
  currentWeather: WeatherState,
): { state: EconomyState; ok: boolean; message: string } {
  const def = OUTFITS[outfitId];
  if (!def) {
    return { state, ok: false, message: 'Outfit not found' };
  }

  const owned = state.ownedOutfits.includes(outfitId);
  const fx = computeOutfitWeatherEffects(outfitId, currentWeather);
  const ratingTag =
    fx.rating === 'optimal'
      ? `BUFF: ${fx.statusTitle}`
      : fx.rating === 'mismatch'
        ? `DEBUFF: ${fx.statusTitle}`
        : `MIXED: ${fx.statusTitle}`;

  if (owned) {
    if (state.appearance.outfitId === outfitId) {
      return { state, ok: true, message: `${def.name} already equipped` };
    }
    const next: EconomyState = {
      ...state,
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

  const priceMult = computeCityNewsImpact(state.newsFeed).storePriceMultiplier;
  const effectivePrice = getAdjustedStorePrice(def.price, priceMult);
  if (state.cash < effectivePrice) {
    return { state, ok: false, message: 'Insufficient funds' };
  }

  const next: EconomyState = {
    ...state,
    cash: state.cash - effectivePrice,
    ownedOutfits: [...state.ownedOutfits, outfitId],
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
