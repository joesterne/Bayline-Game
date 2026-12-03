import { getNpcStandingTier } from './npcReputation';
import {
  NpcAttitudeMood,
  NpcDialogueLine,
  NpcDialogueTone,
  NpcReputationRecord,
  NpcRole,
  WeatherState,
} from './types';

export interface DialogueContext {
  npcId: string;
  speaker: string;
  role: NpcRole;
  district: string;
  wantedLevel: number;
  weather: WeatherState;
  newsMood?: NpcAttitudeMood;
  npcReputation?: NpcReputationRecord;
  lastLineText?: string;
}

export interface DialogueCandidate {
  id: string;
  speaker: string;
  role: NpcRole;
  x: number;
  z: number;
  active: boolean;
}

const DISTRICT_CIVILIAN_LINES: Record<string, readonly string[]> = {
  'Financial District': [
    'Word on Market Street is AetherAI has a breakthrough prototype locked upstairs.',
    'Everyone in FiDi is glued to the ticker today—one leak could move the whole board.',
    'Keep your head on a swivel past Transamerica; corporate security is wound tight.',
  ],
  'SoMa Tech Corridor': [
    'Half of SoMa is pitching stealth startups, the other half is dodging NDAs.',
    'Bayline Robotics doubled their sidewalk guards after that firmware breach.',
    'If you are hunting extra cash, check the courier drops down on Howard Street.',
  ],
  'The Embarcadero': [
    'Nothing beats golden hour along the Ferry Building before the bay breeze kicks up.',
    'Watch the waterfront lanes—autonomous EVs and SFPD cruisers share this strip all day.',
    'Quiet views out by the Embarcadero piers, far from the FiDi pressure cooker.',
  ],
  'Mission District': [
    'Grab a Mission burrito before your next shift—best stamina boost in San Francisco.',
    'Mission Lofts are a solid foothold if you want a safe house away from downtown.',
    'Good vibe down here in the Mission, long as you do not bring heat with you.',
  ],
  'Nob Hill': [
    'Hope your ride has real torque—these Nob Hill grades punish commuter sedans.',
    'Painted Ladies looking sharp today, right above the Financial District skyline.',
    'You can hear sirens echoing all the way up Nob Hill when FiDi goes sideways.',
  ],
  'Pacific Heights': [
    'Takes serious equity or a clean heist to hold property up in Pacific Heights.',
    'Folks up here expect quiet streets—SFPD responds fast if trouble climbs the ridge.',
    'Best panoramic view of the Golden Gate from right up this avenue.',
  ],
  'Marina & Waterfront': [
    'Crystal clear shot of the Golden Gate towers from the Marina today.',
    'Marina townhouses pull steady rent if you are building a real estate portfolio.',
    'Careful cutting across Bay Street—patrol cruisers run loops right along the water.',
  ],
};

const WEATHER_CIVILIAN_LINES: Record<WeatherState, readonly string[]> = {
  clear: [
    'Can’t beat these crystal-clear San Francisco skies—perfect golden hour along the Bay.',
    'Warm sun and dry sidewalks all the way down Market Street. Everybody’s out enjoying the clear weather.',
  ],
  foggy: [
    'Classic Karl the Fog—can barely make out the Transamerica spire from here.',
    'Marine layer rolled in fast. At least guards cannot spot you from half a block away.',
  ],
  rainy: [
    'SoMa asphalt gets slick in this Pacific storm—take those corners wide.',
    'Everyone is hurrying under umbrellas today—this Pacific rain is soaking downtown.',
  ],
};

const WEATHER_GUARD_LINES: Record<WeatherState, readonly string[]> = {
  clear: [
    'Clear skies make plaza duty easy—bright sunshine and clean sightlines across the whole block.',
    'Dry pavement and crisp visibility today. Good shift for perimeter watch, just keep moving.',
  ],
  foggy: [
    'Heavy bay fog is killing camera range on this plaza—keep your badge visible and stay back.',
    'Karl the Fog gives intruders too much cover. Stay clear of the sensor perimeter.',
  ],
  rainy: [
    'Standing perimeter watch in soaking Pacific rain is miserable—move along, civilian.',
    'Cold downpour out here and slick steps everywhere. Keep off the campus entrance.',
  ],
};

const WANTED_CIVILIAN_LOW: readonly string[] = [
  'Whoa—are you the suspect SFPD just broadcast across the district?!',
  'Stay back! I hear police sirens closing in down the block!',
  'Somebody tripped a corporate alarm—I am clearing off this sidewalk!',
];

const WANTED_CIVILIAN_HIGH: readonly string[] = [
  'Tactical units are swarming the avenue—get out of here!',
  'That is the fugitive from the citywide APB! Everybody clear the street!',
  'SFPD lockdown in effect—I am not getting caught in crossfire!',
];

const GUARD_CALM_LINES: readonly string[] = [
  'Keep moving, civilian. Authorized engineering badges only past this perimeter.',
  'Corporate security sweep in progress—keep clear of the campus entrance.',
  'Long shift on Market Blvd. Do not give me a reason to call dispatch.',
];

const GUARD_WANTED_LOW: readonly string[] = [
  'Security alert confirmed—hold right there and step away from the building!',
  'Eyes on the wanted suspect! Relaying your coordinates to SFPD now!',
];

const GUARD_WANTED_HIGH: readonly string[] = [
  'High-priority threat at the perimeter! All campus units lock it down!',
  'Suspect is armed and wanted citywide—neutralize on sight!',
];

const POLICE_PURSUIT_LOW: readonly string[] = [
  'SFPD! Stop right there and put your hands where I can see them!',
  'Dispatch, visual on the suspect—moving in to intercept!',
  'Drop the weapon and step away from the street! SFPD!',
];

const POLICE_PURSUIT_TACTICAL: readonly string[] = [
  'SFPD Tactical on scene! Suspect is armed—box them in!',
  'Code 3 pursuit! You have nowhere to run—surrender immediately!',
  'All units tighten the perimeter on this block—keep visual contact!',
];

const POLICE_PURSUIT_LOCKDOWN: readonly string[] = [
  'Citywide Lockdown authorized! Every SFPD unit converge on target!',
  'Level 5 priority suspect sighted—full tactical response engaged!',
];

const NEWS_CIVILIAN_LINES: Record<Exclude<NpcAttitudeMood, 'calm'>, readonly string[]> = {
  paranoid: [
    'Did you read the BayPhone News Feed? Corporate breaches everywhere—stores just hiked prices!',
    'Security is eyeing everyone in San Francisco after that trade-secret theft headline.',
    'Folks are spooked by the corporate espionage wire—half the shops raised their markups.',
  ],
  uneasy: [
    'Heard stolen Bay Area IP is moving on the shadow market—everybody on this block is on edge.',
    'Merchants are nervous after the underground leak report—prices are creeping up.',
  ],
  euphoric: [
    'BayMarket is on fire today! Tech money is pouring into SoMa and shop prices are climbing fast.',
    'Did you see that stock rally on the News Feed? Everybody in FiDi is celebrating!',
  ],
  bearish: [
    'Rough selloff on the BayMarket wire—at least local vendors are slashing store prices!',
    'Everyone is watching their portfolio after that market drop. Good day to hunt bargains in SF.',
  ],
};

const NEWS_GUARD_LINES: Record<'paranoid' | 'uneasy', readonly string[]> = {
  paranoid: [
    'Campus security is on red alert after the latest corporate breach headline—keep walking!',
    'Following the espionage news wire, all unauthorized pedestrians are being logged. Move along.',
  ],
  uneasy: [
    'Shadow-market intel leaks have us running extra perimeter sweeps today. Keep clear.',
    'Stay off the plaza—management tightened security after the latest BayPhone wire.',
  ],
};

const PERSONAL_HOSTILE_LINES: readonly string[] = [
  'Stay back! I have not forgotten what you pulled earlier!',
  'Keep your hands where I can see them—do not come near me again!',
];

const PERSONAL_GUARD_HOSTILE_LINES: readonly string[] = [
  'You again—step one foot onto this plaza and we lock the block down!',
  'Security remembers your face from earlier. Back off immediately!',
];

const PERSONAL_TRUSTED_LINES: readonly string[] = [
  'Good seeing a trusted friend on this block—watch for patrols down Market.',
  'Glad you stopped by—always looking out for you around the city.',
];

function pickNonRepeating(
  pool: readonly string[],
  lastLineText: string | undefined,
  rng: () => number,
): string {
  if (pool.length === 0) return '';
  if (pool.length === 1) return pool[0];
  const filtered = lastLineText ? pool.filter((l) => l !== lastLineText) : pool;
  const source = filtered.length > 0 ? filtered : pool;
  return source[Math.floor(rng() * source.length) % source.length];
}

/**
 * Selects context-aware NPC dialogue responding to the player's current Wanted Level,
 * San Francisco district, NPC role (civilian, corporate security, SFPD), personal reputation, and weather.
 */
export function selectContextualNpcDialogue(
  ctx: DialogueContext,
  rng: () => number = Math.random,
): NpcDialogueLine {
  const level = Math.max(0, Math.min(5, Math.floor(ctx.wantedLevel)));
  const repTier = ctx.npcReputation ? getNpcStandingTier(ctx.npcReputation.score) : 'neutral';
  let pool: readonly string[];
  let tone: NpcDialogueTone;

  if (ctx.role === 'police') {
    tone = 'police';
    if (level >= 5) {
      pool = POLICE_PURSUIT_LOCKDOWN;
    } else if (level >= 3) {
      pool = POLICE_PURSUIT_TACTICAL;
    } else {
      pool = POLICE_PURSUIT_LOW;
    }
  } else if (ctx.role === 'guard') {
    if (level >= 3) {
      tone = 'wanted';
      pool = GUARD_WANTED_HIGH;
    } else if (level >= 1) {
      tone = 'wanted';
      pool = GUARD_WANTED_LOW;
    } else if (repTier === 'hostile' || (repTier === 'wary' && (ctx.npcReputation?.combatHitsReceived ?? 0) > 0)) {
      tone = 'warning';
      pool = PERSONAL_GUARD_HOSTILE_LINES;
    } else if (ctx.newsMood === 'paranoid' || ctx.newsMood === 'uneasy') {
      tone = 'warning';
      pool = NEWS_GUARD_LINES[ctx.newsMood];
    } else {
      tone = 'warning';
      const guardWeatherTrigger = ctx.weather !== 'clear' ? rng() < 0.45 : rng() >= 0.7;
      pool = guardWeatherTrigger ? WEATHER_GUARD_LINES[ctx.weather] : GUARD_CALM_LINES;
    }
  } else {
    // Civilian pedestrian
    if (level >= 3) {
      tone = 'wanted';
      pool = WANTED_CIVILIAN_HIGH;
    } else if (level >= 1) {
      tone = 'wanted';
      pool = WANTED_CIVILIAN_LOW;
    } else if (repTier === 'hostile' || (repTier === 'wary' && (ctx.npcReputation?.combatHitsReceived ?? 0) > 0)) {
      tone = 'warning';
      pool = PERSONAL_HOSTILE_LINES;
    } else if (repTier === 'trusted' && rng() < 0.55) {
      tone = 'ambient';
      pool = PERSONAL_TRUSTED_LINES;
    } else if (ctx.newsMood && ctx.newsMood !== 'calm' && rng() < 0.72) {
      tone = ctx.newsMood === 'paranoid' || ctx.newsMood === 'uneasy' ? 'warning' : 'ambient';
      pool = NEWS_CIVILIAN_LINES[ctx.newsMood];
    } else {
      tone = 'ambient';
      const districtPool =
        DISTRICT_CIVILIAN_LINES[ctx.district] ?? DISTRICT_CIVILIAN_LINES['Financial District'];
      const civilianWeatherTrigger = ctx.weather !== 'clear' ? rng() < 0.48 : rng() >= 0.72;
      if (civilianWeatherTrigger) {
        pool = WEATHER_CIVILIAN_LINES[ctx.weather];
      } else {
        pool = districtPool;
      }
    }
  }

  const text = pickNonRepeating(pool, ctx.lastLineText, rng);
  return {
    id: `${ctx.npcId}_${level}_${text.length}`,
    speaker: ctx.speaker,
    role: ctx.role,
    district: ctx.district,
    text,
    tone,
  };
}

/**
 * Finds the closest active NPC within proximity trigger range.
 * During active chases (wantedLevel > 0), expands hearing range slightly for SFPD/guards.
 */
export function findNearestDialogueNpc(
  playerX: number,
  playerZ: number,
  candidates: readonly DialogueCandidate[],
  wantedLevel: number,
): (DialogueCandidate & { distance: number }) | null {
  let best: (DialogueCandidate & { distance: number }) | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c.active) continue;
    const dist = Math.hypot(c.x - playerX, c.z - playerZ);
    const maxRange =
      wantedLevel > 0
        ? c.role === 'police'
          ? 24
          : c.role === 'guard'
            ? 18
            : 16
        : c.role === 'civilian'
          ? 14.5
          : c.role === 'guard'
            ? 12.5
            : 0;
    if (maxRange <= 0 || dist > maxRange) continue;

    // Favor SFPD callouts during active pursuits over slightly closer bystanders
    const roleBias = wantedLevel > 0 && c.role === 'police' ? 0.62 : 1.0;
    const score = dist * roleBias;
    if (score < bestScore) {
      bestScore = score;
      best = { ...c, distance: dist };
    }
  }

  return best;
}
