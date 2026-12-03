import { TECH_COMPANIES } from './economy';
import {
  CompanyId,
  EconomyState,
  NpcChatTarget,
  NpcDialogueChoice,
  NpcReputationRecord,
  NpcRole,
  NpcSecretWillingness,
  NpcStandingTier,
  StolenSecret,
  ToastMessage,
  WeatherState,
} from './types';

export type NpcCombatEncounterKind = 'witness_gunfire' | 'hit' | 'knockdown' | 'ko';

export interface NpcSecretWillingnessInfo {
  status: NpcSecretWillingness;
  label: string;
  threshold: number;
  detail: string;
}

export interface NpcDialogueChoiceOutcome {
  state: EconomyState;
  ok: boolean;
  record: NpcReputationRecord;
  appliedDelta: number;
  divulgedSecret: StolenSecret | null;
  error?: string;
}

let nextNpcSecretId = 1;
let nextRepToastId = 90000;

export function clampNpcScore(score: number): number {
  return Math.max(-100, Math.min(100, Math.round(score)));
}

export function getNpcSecretThreshold(role: NpcRole): number {
  if (role === 'police') return 60;
  if (role === 'guard') return 55;
  return 40;
}

export function getNpcStandingTier(score: number): NpcStandingTier {
  if (score <= -35) return 'hostile';
  if (score <= -10) return 'wary';
  if (score < 20) return 'neutral';
  if (score < 40) return 'friendly';
  return 'trusted';
}

export function getNpcStandingLabel(tier: NpcStandingTier): string {
  switch (tier) {
    case 'hostile':
      return 'Hostile';
    case 'wary':
      return 'Wary';
    case 'neutral':
      return 'Neutral';
    case 'friendly':
      return 'Friendly';
    case 'trusted':
      return 'Trusted';
  }
}

export function getNpcReputationRecord(
  economy: Pick<EconomyState, 'npcReputations'>,
  npcId: string,
  speaker: string,
  role: NpcRole,
): NpcReputationRecord {
  const existing = economy.npcReputations?.[npcId];
  if (existing) return existing;
  return {
    npcId,
    speaker,
    role,
    score: 0,
    dialogueTurns: 0,
    combatHitsReceived: 0,
    knockdownsReceived: 0,
    lastInteractionKind: 'none',
    secretDivulged: false,
  };
}

export function getNpcSecretWillingness(
  record: NpcReputationRecord,
): NpcSecretWillingnessInfo {
  const threshold = getNpcSecretThreshold(record.role);

  if (record.secretDivulged) {
    return {
      status: 'divulged',
      label: 'Intel Shared',
      threshold,
      detail: record.divulgedSecretTitle
        ? `Divulged "${record.divulgedSecretTitle}" to you.`
        : 'Already shared classified intel with you.',
    };
  }

  if (record.score <= -35) {
    return {
      status: 'refuses',
      label: 'Refuses',
      threshold,
      detail:
        record.combatHitsReceived > 0
          ? `Hostile after ${record.combatHitsReceived} combat hit${record.combatHitsReceived > 1 ? 's' : ''}. De-escalate first.`
          : 'Too hostile to share anything confidential.',
    };
  }

  if (record.score < 10) {
    return {
      status: 'reluctant',
      label: 'Tight-Lipped',
      threshold,
      detail: `Needs +${threshold} Rep (${threshold - record.score} more) before trusting you with secrets.`,
    };
  }

  if (record.score < threshold) {
    return {
      status: 'open',
      label: 'Warming Up',
      threshold,
      detail: `Guarded interest — ${threshold - record.score} more Rep needed to unlock secret intel.`,
    };
  }

  return {
    status: 'willing',
    label: 'Willing to Divulge',
    threshold,
    detail: `High trust (+${record.score}/${threshold}) — willing to divulge classified SF intel.`,
  };
}

function pushRepToast(
  state: EconomyState,
  text: string,
  tone: ToastMessage['tone'],
): EconomyState {
  const toast: ToastMessage = {
    id: nextRepToastId++,
    text,
    tone,
    createdAt: Date.now(),
  };
  return {
    ...state,
    notifications: [...state.notifications.slice(-3), toast],
  };
}

/**
 * Updates individual NPC reputation after a physical combat encounter or nearby gunfire.
 */
export function recordNpcCombatEncounter(
  state: EconomyState,
  params: {
    npcId: string;
    speaker: string;
    role: NpcRole;
    kind: NpcCombatEncounterKind;
  },
): { state: EconomyState; record: NpcReputationRecord; delta: number } {
  const prevRecord = getNpcReputationRecord(state, params.npcId, params.speaker, params.role);
  const prevTier = getNpcStandingTier(prevRecord.score);

  let rawDelta = 0;
  if (params.kind === 'witness_gunfire') {
    // Witnessing nearby gunfire only drops reputation down to -25 max on its own
    if (prevRecord.score <= -25) {
      return { state, record: prevRecord, delta: 0 };
    }
    rawDelta = -8;
  } else if (params.kind === 'hit') {
    rawDelta = -28;
  } else if (params.kind === 'knockdown') {
    rawDelta = -42;
  } else if (params.kind === 'ko') {
    rawDelta = -58;
  }

  const nextScore =
    params.kind === 'witness_gunfire'
      ? Math.max(-25, clampNpcScore(prevRecord.score + rawDelta))
      : clampNpcScore(prevRecord.score + rawDelta);
  const appliedDelta = nextScore - prevRecord.score;

  const isDirectAttack = params.kind !== 'witness_gunfire';
  const isKnockdown = params.kind === 'knockdown' || params.kind === 'ko';

  const nextRecord: NpcReputationRecord = {
    ...prevRecord,
    speaker: params.speaker,
    role: params.role,
    score: nextScore,
    combatHitsReceived: prevRecord.combatHitsReceived + (isDirectAttack ? 1 : 0),
    knockdownsReceived: prevRecord.knockdownsReceived + (isKnockdown ? 1 : 0),
    lastInteractionKind:
      params.kind === 'ko'
        ? 'combat_ko'
        : isDirectAttack
          ? 'combat_hit'
          : prevRecord.lastInteractionKind,
  };

  let nextState: EconomyState = {
    ...state,
    npcReputations: {
      ...state.npcReputations,
      [params.npcId]: nextRecord,
    },
  };

  const nextTier = getNpcStandingTier(nextScore);
  if (isDirectAttack || nextTier !== prevTier) {
    const label = getNpcStandingLabel(nextTier);
    nextState = pushRepToast(
      nextState,
      `${params.speaker} standing: ${label} (${nextScore > 0 ? '+' : ''}${nextScore} Rep)`,
      'alert',
    );
  }

  return { state: nextState, record: nextRecord, delta: appliedDelta };
}

function resolveCompanyForNpc(
  npcId: string,
  speaker: string,
  district: string,
): CompanyId {
  if (npcId.includes('aether') || speaker.includes('Aether')) return 'aether';
  if (npcId.includes('quantis') || speaker.includes('Quantis')) return 'quantis';
  if (npcId.includes('helios') || speaker.includes('Helios')) return 'helios';
  if (npcId.includes('bayline') || speaker.includes('Bayline')) return 'bayline';
  if (district.includes('Financial')) return 'aether';
  if (district.includes('Embarcadero')) return 'quantis';
  if (district.includes('Waterfront')) return 'helios';
  return 'bayline';
}

function buildDivulgedSecret(
  target: Pick<NpcChatTarget, 'id' | 'speaker' | 'role' | 'district'>,
  record: NpcReputationRecord,
): StolenSecret {
  const companyId = resolveCompanyForNpc(target.id, target.speaker, target.district);
  const company = TECH_COMPANIES[companyId];
  const titles = company.secretTitles;
  const idx = (record.dialogueTurns + target.speaker.length) % titles.length;
  const baseTitle = titles[idx] ?? 'Confidential Architecture Memo';
  const classifications: StolenSecret['classification'][] = [
    'Prototype',
    'Algorithm',
    'Zero-Day',
    'Acquisition',
  ];
  const classification =
    classifications[(target.id.length + record.dialogueTurns) % classifications.length];
  const fenceValue =
    target.role === 'guard'
      ? 1450 + company.securityLevel * 380
      : target.role === 'police'
        ? 1600
        : 1180 + company.securityLevel * 260;

  return {
    id: `npc_sec_${Date.now()}_${nextNpcSecretId++}`,
    companyId,
    companyName: company.name,
    ticker: company.ticker,
    title: `${baseTitle} (Insider Tip)`,
    classification,
    fenceValue,
    stockImpactPct: -(0.1 + company.securityLevel * 0.04),
    stolenAt: Date.now(),
  };
}

function getWeatherRapportPrompt(weather: WeatherState, district: string): string {
  if (weather === 'rainy') {
    return `Brutal Pacific rain out here—how are you holding up in ${district}?`;
  }
  if (weather === 'foggy') {
    return `Karl the Fog is thick across ${district} today—rough visibility out here, huh?`;
  }
  return `Clear golden hour over ${district}—how is your day treating you?`;
}

/**
 * Builds context-aware dialogue choices whose availability, tone, and secret divulgence
 * options adapt dynamically to the player's standing with this specific NPC.
 */
export function getNpcDialogueChoices(
  target: Pick<NpcChatTarget, 'id' | 'speaker' | 'role' | 'district'>,
  economy: EconomyState,
  weather: WeatherState,
): NpcDialogueChoice[] {
  const record = getNpcReputationRecord(economy, target.id, target.speaker, target.role);
  const tier = getNpcStandingTier(record.score);
  const willingness = getNpcSecretWillingness(record);
  const threshold = willingness.threshold;
  const choices: NpcDialogueChoice[] = [];

  if (tier === 'hostile') {
    choices.push({
      id: 'deescalate',
      label: 'De-escalate & Apologize',
      promptText:
        record.combatHitsReceived > 0
          ? 'Look, I crossed a line earlier when things got physical. Weapon is holstered—let’s call a truce.'
          : 'Let’s reset and cool things down—I’m not here to start trouble.',
      tone: 'apology',
      reputationDelta: 22,
      cashCost: 0,
      locked: false,
      badgeLabel: '+22 Rep',
    });
    const restitutionCost = 150;
    choices.push({
      id: 'restitution',
      label: 'Pay Restitution ($150)',
      promptText:
        'Let me cover $150 for the trouble and stress earlier—truce between us?',
      tone: 'bribe',
      reputationDelta: 34,
      cashCost: restitutionCost,
      locked: economy.cash < restitutionCost,
      lockReason: economy.cash < restitutionCost ? 'Requires $150 cash' : undefined,
      badgeLabel: '$150 · +34 Rep',
    });
    choices.push({
      id: 'press_hostile',
      label: 'Intimidate for Answers',
      promptText: 'Don’t waste my time—tell me what you know around here right now.',
      tone: 'intimidate',
      reputationDelta: -15,
      cashCost: 0,
      locked: false,
      badgeLabel: '-15 Rep',
    });
  } else if (tier === 'wary') {
    choices.push({
      id: 'smooth_over',
      label: 'Smooth Things Over',
      promptText:
        record.combatHitsReceived > 0
          ? 'Sorry about the rough run-in earlier. Just looking to keep things peaceful in San Francisco.'
          : 'No hard feelings—just trying to read the street like everyone else.',
      tone: 'apology',
      reputationDelta: 18,
      cashCost: 0,
      locked: false,
      badgeLabel: '+18 Rep',
    });
    const coffeeCost = 40;
    choices.push({
      id: 'buy_coffee',
      label: 'Offer Espresso ($40)',
      promptText: 'Rough shift out here—let me grab you a hot espresso on me.',
      tone: 'bribe',
      reputationDelta: 24,
      cashCost: coffeeCost,
      locked: economy.cash < coffeeCost,
      lockReason: economy.cash < coffeeCost ? 'Requires $40 cash' : undefined,
      badgeLabel: '$40 · +24 Rep',
    });
    choices.push({
      id: 'wary_inquiry',
      label: 'Keep It Brief',
      promptText: `Keeping it brief—anything unusual going on around ${target.district}?`,
      tone: 'inquiry',
      reputationDelta: 8,
      cashCost: 0,
      locked: false,
      badgeLabel: '+8 Rep',
    });
    choices.push({
      id: 'press_wary',
      label: 'Press Hard',
      promptText: 'Stop stalling and give me real street intel before I lose patience.',
      tone: 'intimidate',
      reputationDelta: -18,
      cashCost: 0,
      locked: false,
      badgeLabel: '-18 Rep',
    });
  } else if (tier === 'neutral') {
    choices.push({
      id: 'weather_rapport',
      label: 'Build Rapport',
      promptText: getWeatherRapportPrompt(weather, target.district),
      tone: 'rapport',
      reputationDelta: 20,
      cashCost: 0,
      locked: false,
      badgeLabel: '+20 Rep',
    });
    choices.push({
      id: 'street_tip',
      label:
        target.role === 'guard' ? 'Respect the Perimeter' : 'Share Patrol Heads-Up',
      promptText:
        target.role === 'guard'
          ? 'Appreciate the tight perimeter watch on this block—staying clear and respectful.'
          : `Heads up, saw heavy traffic and patrol sweeps a couple blocks off ${target.district}. Stay sharp.`,
      tone: 'rapport',
      reputationDelta: 15,
      cashCost: 0,
      locked: false,
      badgeLabel: '+15 Rep',
    });
    choices.push({
      id: 'market_word',
      label: 'Ask District & Market Word',
      promptText: `What's the local read on ${target.district} and BayMarket movers today?`,
      tone: 'inquiry',
      reputationDelta: 8,
      cashCost: 0,
      locked: false,
      badgeLabel: '+8 Rep',
    });
    choices.push({
      id: 'strong_arm',
      label: 'Strong-Arm Info',
      promptText: 'Skip the pleasantries—tell me who is moving sensitive hardware on this block.',
      tone: 'intimidate',
      reputationDelta: -20,
      cashCost: 0,
      locked: false,
      badgeLabel: '-20 Rep',
    });
  } else if (tier === 'friendly') {
    choices.push({
      id: 'insider_rapport',
      label: 'Deepen Insider Trust',
      promptText: `You always have the sharpest read in ${target.district}—what are insiders whispering behind closed doors?`,
      tone: 'rapport',
      reputationDelta: 18,
      cashCost: 0,
      locked: false,
      badgeLabel: '+18 Rep',
    });
    const giftCost = 35;
    choices.push({
      id: 'generous_tip',
      label: 'Share Tip ($35)',
      promptText: 'Appreciate your help out here—take $35 for dinner tonight.',
      tone: 'bribe',
      reputationDelta: 22,
      cashCost: giftCost,
      locked: economy.cash < giftCost,
      lockReason: economy.cash < giftCost ? 'Requires $35 cash' : undefined,
      badgeLabel: '$35 · +22 Rep',
    });
    choices.push({
      id: 'friendly_checkin',
      label: 'Check Street Heat',
      promptText: 'Any security sweeps or rival moves I should watch out for today?',
      tone: 'inquiry',
      reputationDelta: 10,
      cashCost: 0,
      locked: false,
      badgeLabel: '+10 Rep',
    });
  } else {
    // Trusted tier
    choices.push({
      id: 'trusted_alliance',
      label: 'Watch Each Other’s Back',
      promptText: `Always good crossing paths in ${target.district}. Stay safe out there today.`,
      tone: 'rapport',
      reputationDelta: 10,
      cashCost: 0,
      locked: false,
      badgeLabel: '+10 Rep',
    });
    choices.push({
      id: 'betray_trust',
      label: 'Pull Rank / Extort',
      promptText: 'Remember I know everything you told me—don’t cross me.',
      tone: 'intimidate',
      reputationDelta: -36,
      cashCost: 0,
      locked: false,
      badgeLabel: '-36 Rep',
    });
  }

  // Always include the explicit Secret Divulgence choice so the player sees live gating!
  if (record.secretDivulged) {
    choices.push({
      id: 'secret_followup',
      label: 'Review Shared Secret',
      promptText: `Any fallback advice on handling "${record.divulgedSecretTitle ?? 'that intel'}" safely?`,
      tone: 'secret',
      reputationDelta: 4,
      cashCost: 0,
      locked: false,
      grantsSecret: false,
      badgeLabel: 'Divulged',
    });
  } else {
    const canDivulge = record.score >= threshold;
    choices.push({
      id: 'ask_secret',
      label: canDivulge
        ? 'Ask to Divulge Secret'
        : 'Ask for Classified Secret',
      promptText: canDivulge
        ? `Between people who trust each other—what is the real classified secret moving near ${target.district}?`
        : 'Level with me—do you know any confidential corporate or patrol secrets?',
      tone: 'secret',
      reputationDelta: canDivulge ? 6 : 0,
      cashCost: 0,
      locked: !canDivulge,
      lockReason: canDivulge
        ? undefined
        : record.score <= -35
          ? `Refuses while Hostile (Need +${threshold} Rep)`
          : `Requires +${threshold} Rep (${threshold - record.score} more)`,
      grantsSecret: canDivulge,
      minScore: threshold,
      badgeLabel: canDivulge ? 'Intel Ready' : `Locked (+${threshold})`,
    });
  }

  return choices;
}

/**
 * Classifies freeform player chat messages so typed prompts also affect per-NPC reputation
 * and can trigger secret divulgence when the NPC trusts the player.
 */
export function evaluateFreeformDialogueImpact(
  message: string,
  record: NpcReputationRecord,
): {
  reputationDelta: number;
  tone: NpcDialogueChoice['tone'];
  asksForSecret: boolean;
  grantsSecret: boolean;
} {
  const lower = message.toLowerCase();
  const threshold = getNpcSecretThreshold(record.role);

  const isThreat =
    /\b(shut up|idiot|stupid|kill|shoot|rob|threat|or else|beat|punch|hurt|useless|scram)\b/i.test(
      lower,
    );
  if (isThreat) {
    return {
      reputationDelta: -16,
      tone: 'intimidate',
      asksForSecret: false,
      grantsSecret: false,
    };
  }

  const isApology =
    /\b(sorry|apologize|my bad|truce|peace|forgive|mistake|calm down|no hard feelings)\b/i.test(
      lower,
    );
  if (isApology && record.score < 10) {
    return {
      reputationDelta: 16,
      tone: 'apology',
      asksForSecret: false,
      grantsSecret: false,
    };
  }

  const asksForSecret =
    /\b(secret|classified|confidential|leak|prototype|backdoor|intel|insider|password|vault)\b/i.test(
      lower,
    );
  if (asksForSecret) {
    const canDivulge = !record.secretDivulged && record.score >= threshold;
    return {
      reputationDelta: canDivulge ? 6 : record.score < 0 ? -4 : 3,
      tone: 'secret',
      asksForSecret: true,
      grantsSecret: canDivulge,
    };
  }

  const isFriendly =
    /\b(thanks|thank you|appreciate|stay safe|stay dry|stay warm|respect|great|love|helpful|coffee|espresso|good luck)\b/i.test(
      lower,
    );
  if (isFriendly) {
    return {
      reputationDelta: 12,
      tone: 'rapport',
      asksForSecret: false,
      grantsSecret: false,
    };
  }

  return {
    reputationDelta: 5,
    tone: 'inquiry',
    asksForSecret: false,
    grantsSecret: false,
  };
}

/**
 * Applies a chosen dialogue choice or freeform turn to EconomyState, updating per-NPC
 * reputation, deducting any restitution/gift cost, and granting a StolenSecret when divulged.
 */
export function applyNpcDialogueChoice(
  state: EconomyState,
  target: Pick<NpcChatTarget, 'id' | 'speaker' | 'role' | 'district'>,
  params: {
    reputationDelta: number;
    cashCost?: number;
    grantsSecret?: boolean;
  },
): NpcDialogueChoiceOutcome {
  const prevRecord = getNpcReputationRecord(state, target.id, target.speaker, target.role);
  const cashCost = Math.max(0, params.cashCost ?? 0);

  if (cashCost > 0 && state.cash < cashCost) {
    return {
      state,
      ok: false,
      record: prevRecord,
      appliedDelta: 0,
      divulgedSecret: null,
      error: `Need $${cashCost} to make that offer.`,
    };
  }

  const threshold = getNpcSecretThreshold(target.role);
  const shouldGrantSecret =
    Boolean(params.grantsSecret) && !prevRecord.secretDivulged && prevRecord.score >= threshold;

  const nextScore = clampNpcScore(prevRecord.score + params.reputationDelta);
  const appliedDelta = nextScore - prevRecord.score;

  let divulgedSecret: StolenSecret | null = null;
  let nextSecrets = state.inventory.secrets;
  let nextSecretsTotal = state.secretsStolenTotal;
  let nextGlobalRep = state.reputation;

  if (shouldGrantSecret) {
    divulgedSecret = buildDivulgedSecret(target, prevRecord);
    nextSecrets = [...state.inventory.secrets, divulgedSecret];
    nextSecretsTotal += 1;
    nextGlobalRep += 10;
  }

  const nextRecord: NpcReputationRecord = {
    ...prevRecord,
    speaker: target.speaker,
    role: target.role,
    score: nextScore,
    dialogueTurns: prevRecord.dialogueTurns + 1,
    lastInteractionKind: shouldGrantSecret ? 'secret_shared' : 'dialogue',
    secretDivulged: prevRecord.secretDivulged || shouldGrantSecret,
    divulgedSecretTitle: divulgedSecret?.title ?? prevRecord.divulgedSecretTitle,
  };

  let nextState: EconomyState = {
    ...state,
    cash: state.cash - cashCost,
    reputation: nextGlobalRep,
    secretsStolenTotal: nextSecretsTotal,
    inventory: {
      ...state.inventory,
      secrets: nextSecrets,
    },
    npcReputations: {
      ...state.npcReputations,
      [target.id]: nextRecord,
    },
  };

  if (divulgedSecret) {
    nextState = pushRepToast(
      nextState,
      `${target.speaker} divulged secret: ${divulgedSecret.title}`,
      'secret',
    );
  } else {
    const prevTier = getNpcStandingTier(prevRecord.score);
    const nextTier = getNpcStandingTier(nextScore);
    if (prevTier !== nextTier) {
      nextState = pushRepToast(
        nextState,
        `${target.speaker} is now ${getNpcStandingLabel(nextTier)} (${nextScore >= 0 ? '+' : ''}${nextScore} Rep)`,
        nextScore >= 20 ? 'cash' : nextScore <= -35 ? 'alert' : 'neutral',
      );
    }
  }

  return {
    state: nextState,
    ok: true,
    record: nextRecord,
    appliedDelta,
    divulgedSecret,
  };
}
