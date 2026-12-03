import { CAREER_TIERS, TECH_COMPANIES } from './economy';
import { computeCityNewsImpact } from './news';
import {
  getNpcReputationRecord,
  getNpcSecretWillingness,
  getNpcStandingLabel,
  getNpcStandingTier,
} from './npcReputation';
import {
  EconomyState,
  NpcChatMessage,
  NpcChatTarget,
  NpcRole,
  NpcSpeedMode,
  WeatherState,
} from './types';
import { WEATHER_PROFILES } from './weather';

export interface NpcModelSpec {
  model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  label: string;
  shortLabel: string;
  description: string;
}

export interface NpcPersonaContext {
  weather: WeatherState;
  economy: EconomyState;
  justDivulgedSecretTitle?: string;
}

export interface ApiHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

const PERSONA_BIOS: Record<string, string> = {
  'FiDi Analyst':
    'An equity research analyst tracking AetherAI, Quantis, Helios, and Bayline along Montgomery & Market Street. Sharp, caffeine-fueled, obsessed with market catalysts and corporate rumors.',
  'Market St Commuter':
    'A daily San Francisco transit commuter navigating Market Street streetcars, scooter lanes, and downtown office crowds. Practical, observant of street commotion and traffic.',
  'Embarcadero Jogger':
    'An early-evening runner looping the Embarcadero piers and Ferry Building promenade. Energetic, notices coastal fog, bay winds, and SFPD cruiser loops.',
  'Waterfront Local':
    'A long-time Marina & Embarcadero resident who knows the Ferry Building docks, Golden Gate views, and every patrol route near the water.',
  'SoMa Engineer':
    'A systems engineer building robotics and AI infrastructure in the SoMa Tech Corridor. Speaks fluently about prototypes, NDA security sweeps, and startup hustle.',
  'Nob Hill Resident':
    'A hilltop San Francisco resident living near the cable car lines above Financial District. Refined, watchful of sirens climbing the hill and neighborhood safety.',
  'Mission Local':
    'A neighborhood regular from the Mission District who knows the best burrito spots, underground gigs, and how downtown heat spills south.',
  'Bay Area Founder':
    'A serial seed-stage startup founder always networking between pitch meetings in SoMa and FiDi. Ambitious, plugged into valuations and stealth launches.',
  'Market St Barista':
    'A specialty espresso barista serving tech workers, analysts, and undercover couriers on Market Street. Friendly, plugged into every bit of sidewalk gossip.',
  'SoMa Designer':
    'A hardware and industrial product designer working near Bayline Robotics in SoMa. Detail-oriented, notices aesthetics, weather moods, and local vibes.',
};

export interface NpcWeatherReaction {
  weather: WeatherState;
  moodTag: 'golden_hour' | 'marine_layer' | 'storm_front';
  attitudeSummary: string;
  systemDirective: string;
  starterPrompt: string;
}

const PERSONA_WEATHER_NOTES: Record<string, Record<WeatherState, string>> = {
  'FiDi Analyst': {
    clear: 'Energized by bright golden-hour views down Montgomery Street and crisp market energy.',
    foggy: 'Squinting through the damp marine layer—jokes that Transamerica looks as opaque as private tech valuations.',
    rainy: 'Grumbling about soaked wool slacks and Market Street puddles slowing down lunch runs.',
  },
  'Market St Commuter': {
    clear: 'Relieved that streetcars and scooter lanes are dry and running smoothly under clear skies.',
    foggy: 'Annoyed by damp chill waiting at the Market Street stop while visibility drops.',
    rainy: 'Complaining loudly about broken umbrellas, splashback from buses, and jammed downtown traffic.',
  },
  'Embarcadero Jogger': {
    clear: 'Loving the sunny waterfront breeze and unobstructed Golden Gate sightlines along the piers.',
    foggy: 'Pushing through the thick bay chill, noting foghorns echoing off the Embarcadero.',
    rainy: 'Frustrated that slick concrete piers and stinging Pacific rain cut today’s tempo run short.',
  },
  'Waterfront Local': {
    clear: 'Basking in classic San Francisco sunshine along the Ferry Building promenade.',
    foggy: 'Used to Karl the Fog blanketing the Bay, though worried about ships and cruisers creeping through the mist.',
    rainy: 'Grumpy about gusts whipping sideways off the Bay and soaking the seawall.',
  },
  'SoMa Engineer': {
    clear: 'Enjoying rare sunshine outside the lab while taking a walk between sprint reviews.',
    foggy: 'Appreciating the cool overcast cover, joking the fog hides outdoor prototype tests.',
    rainy: 'Complaining about wet bike lanes and short-circuit anxiety during this Pacific downpour.',
  },
  'Market St Barista': {
    clear: 'Upbeat seeing sidewalk crowds lingering outside with iced coffees in the warm sun.',
    foggy: 'Busy pouring hot lattes for shivering commuters coming out of the bay fog.',
    rainy: 'Tired of soggy umbrellas dripping across the café floor, though hot espresso orders are booming.',
  },
};

export function getNpcWeatherReaction(
  weather: WeatherState,
  role: NpcRole,
  speaker = '',
): NpcWeatherReaction {
  const personaSpecific = PERSONA_WEATHER_NOTES[speaker]?.[weather];

  if (weather === 'rainy') {
    if (role === 'police') {
      return {
        weather,
        moodTag: 'storm_front',
        attitudeSummary: 'Frustrated by slick patrol asphalt, poor visibility, and relentless Pacific rain.',
        systemDirective:
          'Rainy Storm Reaction: Complain briefly or show irritation about the heavy Pacific downpour, slick roads, and wet patrol gear; remind the player that visibility is poor and tires skid easily in this storm.',
        starterPrompt: 'Rough downpour for patrol duty tonight—how are the roads holding up?',
      };
    }
    if (role === 'guard') {
      return {
        weather,
        moodTag: 'storm_front',
        attitudeSummary: 'Irritable standing perimeter watch in cold driving rain and puddles.',
        systemDirective:
          'Rainy Storm Reaction: Grumble about standing outdoor security watch in cold rain with soaked gear, while staying alert to anyone sneaking around in the storm.',
        starterPrompt: 'Miserable rain for outdoor perimeter duty, huh?',
      };
    }
    return {
      weather,
      moodTag: 'storm_front',
      attitudeSummary:
        personaSpecific ??
        'Complaining about the Pacific downpour, umbrellas, wet sidewalks, and slick downtown streets.',
      systemDirective:
        'Rainy Storm Reaction: Actively complain about or react negatively to the heavy rain (wet shoes, wind, puddles, umbrellas, slow traffic, or wanting to get indoors out of the storm).',
      starterPrompt: 'How are you holding up in this Pacific downpour?',
    };
  }

  if (weather === 'foggy') {
    if (role === 'police') {
      return {
        weather,
        moodTag: 'marine_layer',
        attitudeSummary: 'Cautious on patrol as dense coastal fog cuts street sightlines.',
        systemDirective:
          'Coastal Fog Reaction: Remark on the thick San Francisco marine layer ("Karl the Fog") cutting street visibility and forcing cruisers to slow down.',
        starterPrompt: 'Hard to keep eyes down the block in this thick bay fog, isn’t it?',
      };
    }
    if (role === 'guard') {
      return {
        weather,
        moodTag: 'marine_layer',
        attitudeSummary: 'Wary of blind spots around the campus perimeter in heavy bay fog.',
        systemDirective:
          'Coastal Fog Reaction: Note uneasily that heavy bay fog hurts camera and line-of-sight range around the campus, making security extra twitchy.',
        starterPrompt: 'Must be tough watching the perimeter with Karl the Fog this thick.',
      };
    }
    return {
      weather,
      moodTag: 'marine_layer',
      attitudeSummary:
        personaSpecific ??
        'Bracing against Karl the Fog—noting the chill damp mist, foghorns, and vanished skyline.',
      systemDirective:
        'Coastal Fog Reaction: React to San Francisco’s dense coastal fog ("Karl the Fog")—mention the damp chill, obscured skyscrapers or Golden Gate towers, foghorns, or needing a jacket.',
      starterPrompt: 'Think this Karl the Fog marine layer is going to burn off anytime soon?',
    };
  }

  // Clear San Francisco Golden Hour
  if (role === 'police') {
    return {
      weather,
      moodTag: 'golden_hour',
      attitudeSummary: 'Appreciating clear visibility and dry streets across the patrol sector.',
      systemDirective:
        'Clear Skies Reaction: Note the crisp golden-hour visibility and dry pavement making citywide patrols and sightlines wide open.',
      starterPrompt: 'Clear skies and dry streets today—pretty smooth shift?',
    };
  }
  if (role === 'guard') {
    return {
      weather,
      moodTag: 'golden_hour',
      attitudeSummary: 'Glad for warm sunshine and unobstructed perimeter sightlines.',
      systemDirective:
        'Clear Skies Reaction: Mention enjoying the sunny golden-hour shift while noting that clear skies leave zero blind spots on the campus plaza.',
      starterPrompt: 'Nice sunny weather for plaza duty today, right?',
    };
  }
  return {
    weather,
    moodTag: 'golden_hour',
    attitudeSummary:
      personaSpecific ??
      'Enjoying the crisp clear skies, warm California golden hour sun, and wide Golden Gate views.',
    systemDirective:
      'Clear Skies Reaction: Express genuine enjoyment of the clear golden-hour sunshine, warm bay air, dry streets, or sharp views of the skyline and Golden Gate Bridge.',
    starterPrompt: 'Pretty clear golden-hour skies over the Bay today—good day out?',
  };
}

export function selectNpcChatModel(speedMode: NpcSpeedMode): NpcModelSpec {
  if (speedMode === 'fast') {
    return {
      model: 'gemini-3.1-flash-lite',
      label: 'Fast Local · gemini-3.1-flash-lite',
      shortLabel: 'Fast (Flash Lite)',
      description: 'Low-latency street banter & quick local tips',
    };
  }
  return {
    model: 'gemini-4-hydrogen',
    label: 'Standard · gemini-4-hydrogen',
    shortLabel: 'Standard (Hydrogen)',
    description: 'Rich in-character San Francisco conversation',
  };
}

export function getNpcPersonaBio(speaker: string, role: NpcRole): string {
  if (PERSONA_BIOS[speaker]) {
    return PERSONA_BIOS[speaker];
  }
  if (role === 'police') {
    return 'An active San Francisco Police Department officer monitoring district patrols, emergency dispatches, and citywide security alerts.';
  }
  if (role === 'guard') {
    return 'A private corporate campus security specialist guarding San Francisco tech headquarters against unauthorized entry and IP theft.';
  }
  return 'A San Francisco local going about their day across the city districts, alert to street rumors, weather shifts, and tech headlines.';
}

export function buildNpcSystemInstruction(
  target: NpcChatTarget,
  context: NpcPersonaContext,
): string {
  const { economy, weather, justDivulgedSecretTitle } = context;
  const newsImpact = computeCityNewsImpact(economy.newsFeed);
  const weatherLabel = WEATHER_PROFILES[weather]?.label ?? weather;
  const weatherReaction = getNpcWeatherReaction(weather, target.role, target.speaker);
  const bio = getNpcPersonaBio(target.speaker, target.role);

  const npcRep = getNpcReputationRecord(economy, target.id, target.speaker, target.role);
  const repTier = getNpcStandingTier(npcRep.score);
  const repLabel = getNpcStandingLabel(repTier);
  const willingness = getNpcSecretWillingness(npcRep);

  const employerName = economy.career.employerId
    ? TECH_COMPANIES[economy.career.employerId].name
    : 'Independent Freelancer';
  const careerTitle = CAREER_TIERS[economy.career.tierIndex]?.title ?? 'Junior Engineer';

  const topMover = economy.stocks
    .slice()
    .sort((a, b) => {
      const pctA = Math.abs((a.price - a.prevPrice) / Math.max(1, a.prevPrice));
      const pctB = Math.abs((b.price - b.prevPrice) / Math.max(1, b.prevPrice));
      return pctB - pctA;
    })[0];

  const stockSummary = topMover
    ? `${topMover.ticker} at $${topMover.price.toFixed(2)} (${
        topMover.price >= topMover.prevPrice ? '+' : ''
      }${(((topMover.price - topMover.prevPrice) / Math.max(1, topMover.prevPrice)) * 100).toFixed(1)}%)`
    : 'Markets steady';

  const wantedDesc =
    economy.wantedLevel === 0
      ? '0 stars (streets are calm)'
      : `${economy.wantedLevel}/5 stars (SFPD pursuit active; heat ${Math.round(economy.wantedHeat)}/100)`;

  const combatMemory =
    npcRep.combatHitsReceived > 0
      ? `Combat History With Player: Player attacked you ${npcRep.combatHitsReceived} time(s) (${npcRep.knockdownsReceived} knockdown/KO). Remember that encounter—act guarded, angry, or shaken unless they genuinely make amends.`
      : 'Combat History With Player: No physical hostility toward you.';

  let secretDirective: string;
  if (justDivulgedSecretTitle) {
    secretDirective = `Secret Divulgence Triggered: You trust the player enough to divulge "${justDivulgedSecretTitle}". Reveal this specific corporate/street secret clearly in character right now.`;
  } else if (willingness.status === 'willing') {
    secretDirective = `Secret Willingness: WILLING (${npcRep.score}/${willingness.threshold}). If the player presses for confidential intel or secrets, share high-value San Francisco insider details.`;
  } else if (willingness.status === 'divulged') {
    secretDirective = `Secret Willingness: ALREADY SHARED ("${npcRep.divulgedSecretTitle ?? 'San Francisco intel'}"). Reference your shared confidence naturally.`;
  } else {
    secretDirective = `Secret Willingness: ${willingness.label.toUpperCase()} (${npcRep.score}/${willingness.threshold}). Do NOT divulge classified prototypes, security bypasses, or corporate secrets yet—tell them trust isn't there yet.`;
  }

  return [
    `You are "${target.speaker}", a local ${target.role} NPC in San Francisco inside the open-world game "Bayline: San Francisco".`,
    `Persona: ${bio}`,
    `Live City Context:`,
    `- Current District: ${target.district}`,
    `- Weather: ${weatherLabel} — ${weatherReaction.attitudeSummary}`,
    `- Weather Reaction Directive: ${weatherReaction.systemDirective}`,
    `- Player Wanted Level: ${wantedDesc}`,
    `- City News Mood: ${newsImpact.moodLabel} (${newsImpact.moodDescription})`,
    `- Store Price Pressure: ${newsImpact.priceDeltaPct >= 0 ? '+' : ''}${newsImpact.priceDeltaPct}% vs baseline`,
    `- Lead BayPhone Headline: ${newsImpact.leadHeadline ?? 'No breaking headlines yet.'}`,
    `- BayMarket Top Mover: ${stockSummary}`,
    `- Citywide Rep: ${economy.reputation} rep | Role: ${careerTitle} at ${employerName}`,
    `Personal Relationship With Player:`,
    `- Individual NPC Standing: ${repLabel} (${npcRep.score}/100 across ${npcRep.dialogueTurns} chat turns)`,
    `- ${combatMemory}`,
    `- ${secretDirective}`,
    `Conversation Rules:`,
    `- Stay strictly in character as a grounded San Francisco local reacting naturally to your personal standing with the player, combat memory, weather, and district.`,
    `- Reflect the current ${weatherLabel.toLowerCase()} weather naturally in your tone when greeting or chatting.`,
    `- Keep every reply crisp and conversational: 2 to 4 short sentences max. Never use bullet points or break character to mention prompts, AI models, or game code.`,
    `- If Individual NPC Standing is Hostile or Wary, speak curtly or defensively; if Friendly or Trusted, speak warmly as a confidant.`,
  ].join('\n');
}

export function getNpcStarterPrompts(
  target: NpcChatTarget,
  economy: EconomyState,
  weather: WeatherState = 'clear',
): string[] {
  if (economy.wantedLevel >= 1) {
    return [
      'Which side street has less SFPD coverage right now?',
      'Did you see which way the patrol cruisers headed?',
      'Any quiet place around here to cool off?',
    ];
  }

  const weatherReaction = getNpcWeatherReaction(weather, target.role, target.speaker);
  const prompts: string[] = [
    `What's the word around ${target.district} today?`,
    weatherReaction.starterPrompt,
  ];

  if (target.role === 'guard') {
    prompts.push('How tight is campus security on this block today?');
  } else if (target.speaker.includes('Analyst') || target.speaker.includes('Founder')) {
    prompts.push('Which tech company looks strongest this week?');
  } else if (target.speaker.includes('Barista')) {
    prompts.push('What are downtown workers gossiping about over espresso?');
  } else {
    prompts.push('Any rumors about BayMarket stocks or corporate prototypes?');
  }

  return prompts;
}

export function appendNpcMessage(
  threads: Record<string, NpcChatMessage[]>,
  npcId: string,
  message: NpcChatMessage,
): Record<string, NpcChatMessage[]> {
  const existing = threads[npcId] ?? [];
  return {
    ...threads,
    [npcId]: [...existing, message].slice(-40),
  };
}

export function clearNpcHistory(
  threads: Record<string, NpcChatMessage[]>,
  npcId: string,
): Record<string, NpcChatMessage[]> {
  if (!(npcId in threads)) return threads;
  const next = { ...threads };
  delete next[npcId];
  return next;
}

/**
 * Normalizes stored thread history into alternating user/model turns starting with 'user'
 * and capped at maxTurns for the Gemini Chat API.
 */
export function trimChatHistoryForApi(
  messages: readonly NpcChatMessage[],
  maxTurns = 18,
): ApiHistoryTurn[] {
  const sliced = messages.slice(-maxTurns);
  const out: ApiHistoryTurn[] = [];

  for (const msg of sliced) {
    const cleanText = msg.text.trim();
    if (!cleanText) continue;

    // Gemini chats.create history must begin with a 'user' turn
    if (out.length === 0 && msg.role !== 'user') {
      continue;
    }

    const prev = out[out.length - 1];
    if (prev && prev.role === msg.role) {
      prev.text = `${prev.text}\n${cleanText}`;
    } else {
      out.push({ role: msg.role, text: cleanText });
    }
  }

  // History passed before sendMessage should end on a 'model' turn so next sendMessage('user') alternates
  if (out.length > 0 && out[out.length - 1].role === 'user') {
    out.pop();
  }

  return out;
}

/**
 * Generates an in-character local fallback reply from the embedded systemInstruction
 * whenever the upstream Gemini API experiences transient capacity spikes (e.g., 503).
 */
export function generateLocalFallbackNpcReply(
  npcName: string,
  systemInstruction: string,
  userMessage: string,
): string {
  const districtMatch = systemInstruction.match(/Current District:\s*([^\n]+)/i);
  const district = districtMatch?.[1]?.trim() ?? 'San Francisco';
  const weatherMatch = systemInstruction.match(/Weather:\s*([A-Za-z ]+?)\s*—/i);
  const weatherLabel = (weatherMatch?.[1] ?? 'clear').toLowerCase();
  const standingMatch = systemInstruction.match(/Individual NPC Standing:\s*([A-Za-z]+)/i);
  const standing = (standingMatch?.[1] ?? 'Neutral').toLowerCase();
  const hasCombatHistory = /Player attacked you\s+[1-9]/i.test(systemInstruction);
  const divulgedMatch = systemInstruction.match(/Secret Divulgence Triggered:[^"]*"([^"]+)"/i);
  const secretAllowed = /Secret Willingness:\s*WILLING/i.test(systemInstruction);

  if (divulgedMatch?.[1]) {
    return `Keep your voice down—since I trust you, here is the real intel: ${divulgedMatch[1]} is quietly moving through ${district} right now. Stash those files safely before corporate security notices.`;
  }

  const weatherClause = weatherLabel.includes('rain')
    ? 'This Pacific rain has half the sidewalks slick and miserable,'
    : weatherLabel.includes('fog')
      ? 'Karl the Fog is thick enough to hide half the block,'
      : 'Clear golden-hour sun makes every block out here easy to read,';

  if (standing === 'hostile') {
    if (/sorry|truce|mistake|restitution|cover \$150|holstered/i.test(userMessage)) {
      return `Alright, keep your hands where I can see them. ${hasCombatHistory ? 'I still remember that hit from earlier, ' : ''}but if you actually stay cool around ${district}, maybe we can move past it.`;
    }
    return `Back off and keep moving. ${hasCombatHistory ? 'After what you pulled in combat earlier, ' : ''}you are not getting a shred of street intel out of me.`;
  }

  if (standing === 'wary') {
    if (/sorry|no hard feelings|espresso/i.test(userMessage)) {
      return `Fine—${weatherClause} I appreciate you cooling things down. Just keep things steady around ${district} and we won’t have a problem.`;
    }
    return `Keep it brief. ${weatherClause} and after recent trouble I am not opening up to strangers yet.`;
  }

  if (/secret|classified|confidential|prototype|intel/i.test(userMessage)) {
    if (secretAllowed) {
      return `Between contacts who look out for each other in ${district}, security sweeps are rotating off-schedule tonight—use the Secret prompt to pull the full dossier.`;
    }
    return `Easy there—${npcName} doesn’t hand out classified ${district} intel until we have built real trust first.`;
  }

  if (/dinner|coffee|espresso|take \$|appreciate/i.test(userMessage)) {
    return `Hey, much appreciated—${weatherClause} that kind of goodwill goes a long way in ${district}. Anything else you need on the block, just ask.`;
  }

  if (/market|baymarket|hardware|rumor|stock/i.test(userMessage)) {
    return `Word down Montgomery Street is BayMarket traders are jittery around AetherAI and Helios today. ${weatherClause} keep an ear out near the corporate plazas.`;
  }

  if (standing === 'trusted' || standing === 'friendly') {
    return `${weatherClause} and it’s always good checking in with a reliable contact in ${district}. Keep an eye on BayMarket movers and watch the corporate plazas today.`;
  }

  return `${weatherClause} and ${district} has plenty of chatter along the block today. Stay sharp out there—Bayline and AetherAI security have been busy all afternoon.`;
}
