import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialEconomyState } from './economy';
import {
  appendNpcMessage,
  buildNpcSystemInstruction,
  clearNpcHistory,
  generateLocalFallbackNpcReply,
  getNpcPersonaBio,
  getNpcStarterPrompts,
  getNpcWeatherReaction,
  selectNpcChatModel,
  trimChatHistoryForApi,
} from './npcAi';
import { NpcChatMessage, NpcChatTarget } from './types';

const SAMPLE_TARGET: NpcChatTarget = {
  id: 'ped_0',
  speaker: 'FiDi Analyst',
  role: 'civilian',
  district: 'Financial District',
  distance: 5.2,
};

test('selectNpcChatModel routes standard to gemini-4-hydrogen and fast to gemini-3.1-flash-lite', () => {
  const std = selectNpcChatModel('standard');
  assert.equal(std.model, 'gemini-4-hydrogen');

  const fast = selectNpcChatModel('fast');
  assert.equal(fast.model, 'gemini-3.1-flash-lite');
});

test('buildNpcSystemInstruction embeds NPC persona, district, weather, wanted level, and news headline', () => {
  const eco = createInitialEconomyState();
  eco.wantedLevel = 3;
  eco.wantedHeat = 68;
  eco.newsFeed = [
    {
      id: 'n1',
      outlet: 'BayWire',
      category: 'espionage',
      headline: 'AetherAI prototype schematic leaked on darknet',
      summary: 'Security tightens across Financial District.',
      dayNumber: 1,
      timestampMinutes: 995,
      npcMood: 'paranoid',
      priceModifierDelta: 0.14,
      attitudeEffectLabel: 'Paranoid',
      priceEffectLabel: '+14%',
    },
  ];

  const instruction = buildNpcSystemInstruction(SAMPLE_TARGET, {
    weather: 'foggy',
    economy: eco,
  });

  assert.match(instruction, /FiDi Analyst/);
  assert.match(instruction, /Financial District/);
  assert.match(instruction, /Fog/);
  assert.match(instruction, /3\/5 stars/);
  assert.match(instruction, /AetherAI prototype schematic leaked on darknet/);
  assert.ok(getNpcPersonaBio('SoMa Engineer', 'civilian').includes('SoMa'));
});

test('per-NPC conversation history helpers maintain isolated threads and clean alternating API history', () => {
  const msg1: NpcChatMessage = { id: 'm1', role: 'user', text: 'Hey, how is FiDi today?', createdAt: 1 };
  const msg2: NpcChatMessage = { id: 'm2', role: 'model', text: 'Busy on Market Street.', createdAt: 2 };
  const msg3: NpcChatMessage = { id: 'm3', role: 'user', text: 'What about AetherAI?', createdAt: 3 };
  const msg4: NpcChatMessage = { id: 'm4', role: 'model', text: 'Strong volume.', createdAt: 4 };
  const otherMsg: NpcChatMessage = { id: 'm5', role: 'user', text: 'Quiet by the bay?', createdAt: 5 };

  let threads: Record<string, NpcChatMessage[]> = {};
  threads = appendNpcMessage(threads, 'ped_0', msg1);
  threads = appendNpcMessage(threads, 'ped_0', msg2);
  threads = appendNpcMessage(threads, 'ped_0', msg3);
  threads = appendNpcMessage(threads, 'ped_0', msg4);
  threads = appendNpcMessage(threads, 'ped_3', otherMsg);

  assert.equal(threads.ped_0.length, 4);
  assert.equal(threads.ped_3.length, 1);

  const apiTurns = trimChatHistoryForApi(threads.ped_0);
  assert.deepEqual(apiTurns, [
    { role: 'user', text: 'Hey, how is FiDi today?' },
    { role: 'model', text: 'Busy on Market Street.' },
    { role: 'user', text: 'What about AetherAI?' },
    { role: 'model', text: 'Strong volume.' },
  ]);

  // Leading model turn or trailing user turn are trimmed for Gemini chat compatibility
  const awkwardHistory = trimChatHistoryForApi([msg2, msg1, msg4, msg3]);
  assert.deepEqual(awkwardHistory, [
    { role: 'user', text: 'Hey, how is FiDi today?' },
    { role: 'model', text: 'Strong volume.' },
  ]);

  threads = clearNpcHistory(threads, 'ped_0');
  assert.equal(threads.ped_0, undefined);
  assert.equal(threads.ped_3.length, 1);
});

test('getNpcStarterPrompts adapts to active wanted chases and weather states', () => {
  const eco = createInitialEconomyState();
  const clearPrompts = getNpcStarterPrompts(SAMPLE_TARGET, eco, 'clear');
  assert.equal(clearPrompts.length, 3);
  assert.ok(clearPrompts[0].includes('Financial District'));
  assert.match(clearPrompts[1], /clear|golden-hour/i);

  const rainPrompts = getNpcStarterPrompts(SAMPLE_TARGET, eco, 'rainy');
  assert.match(rainPrompts[1], /downpour/i);

  const fogPrompts = getNpcStarterPrompts(SAMPLE_TARGET, eco, 'foggy');
  assert.match(fogPrompts[1], /Karl the Fog|marine layer/i);

  eco.wantedLevel = 2;
  const chasePrompts = getNpcStarterPrompts(SAMPLE_TARGET, eco, 'rainy');
  assert.ok(chasePrompts.some((p) => p.includes('SFPD')));
});

test('getNpcWeatherReaction and buildNpcSystemInstruction produce distinct weather attitudes per weather and role', () => {
  const eco = createInitialEconomyState();

  const clearAnalyst = getNpcWeatherReaction('clear', 'civilian', 'FiDi Analyst');
  const foggyAnalyst = getNpcWeatherReaction('foggy', 'civilian', 'FiDi Analyst');
  const rainyAnalyst = getNpcWeatherReaction('rainy', 'civilian', 'FiDi Analyst');
  assert.equal(clearAnalyst.moodTag, 'golden_hour');
  assert.equal(foggyAnalyst.moodTag, 'marine_layer');
  assert.equal(rainyAnalyst.moodTag, 'storm_front');
  assert.match(clearAnalyst.attitudeSummary, /golden-hour|Montgomery/i);
  assert.match(foggyAnalyst.attitudeSummary, /marine layer|Transamerica/i);
  assert.match(rainyAnalyst.attitudeSummary, /puddles|slacks/i);

  const rainyJogger = getNpcWeatherReaction('rainy', 'civilian', 'Embarcadero Jogger');
  assert.match(rainyJogger.attitudeSummary, /slick concrete|tempo run/i);

  const rainyGuard = getNpcWeatherReaction('rainy', 'guard', 'Campus Guard');
  const foggyGuard = getNpcWeatherReaction('foggy', 'guard', 'Campus Guard');
  const clearPolice = getNpcWeatherReaction('clear', 'police', 'SFPD Officer');
  const rainyPolice = getNpcWeatherReaction('rainy', 'police', 'SFPD Officer');

  assert.match(rainyGuard.systemDirective, /cold rain|soaked gear/i);
  assert.match(foggyGuard.systemDirective, /bay fog|line-of-sight/i);
  assert.match(clearPolice.systemDirective, /Clear Skies|dry pavement/i);
  assert.match(rainyPolice.systemDirective, /downpour|slick roads/i);

  const clearInstruction = buildNpcSystemInstruction(SAMPLE_TARGET, {
    weather: 'clear',
    economy: eco,
  });
  const rainInstruction = buildNpcSystemInstruction(SAMPLE_TARGET, {
    weather: 'rainy',
    economy: eco,
  });
  assert.match(clearInstruction, /Weather Reaction Directive: Clear Skies Reaction/);
  assert.match(rainInstruction, /Weather Reaction Directive: Rainy Storm Reaction/);
  assert.ok(clearInstruction.length <= 4000);
  assert.ok(rainInstruction.length <= 4000);
});

test('buildNpcSystemInstruction embeds individual NPC reputation, combat memory, and secret willingness', () => {
  const eco = createInitialEconomyState();
  eco.npcReputations[SAMPLE_TARGET.id] = {
    npcId: SAMPLE_TARGET.id,
    speaker: SAMPLE_TARGET.speaker,
    role: SAMPLE_TARGET.role,
    score: -48,
    dialogueTurns: 1,
    combatHitsReceived: 2,
    knockdownsReceived: 1,
    lastInteractionKind: 'combat_hit',
    secretDivulged: false,
  };

  const hostilePrompt = buildNpcSystemInstruction(SAMPLE_TARGET, {
    weather: 'clear',
    economy: eco,
  });
  assert.match(hostilePrompt, /Individual NPC Standing: Hostile \(-48\/100/);
  assert.match(hostilePrompt, /attacked you 2 time\(s\)/i);
  assert.match(hostilePrompt, /Do NOT divulge classified/i);
  assert.ok(hostilePrompt.length <= 4000);

  eco.npcReputations[SAMPLE_TARGET.id] = {
    npcId: SAMPLE_TARGET.id,
    speaker: SAMPLE_TARGET.speaker,
    role: SAMPLE_TARGET.role,
    score: 56,
    dialogueTurns: 4,
    combatHitsReceived: 0,
    knockdownsReceived: 0,
    lastInteractionKind: 'secret_shared',
    secretDivulged: true,
    divulgedSecretTitle: 'MoE Weight Quantizer Weights (Insider Tip)',
  };

  const trustedPrompt = buildNpcSystemInstruction(SAMPLE_TARGET, {
    weather: 'foggy',
    economy: eco,
    justDivulgedSecretTitle: 'MoE Weight Quantizer Weights (Insider Tip)',
  });
  assert.match(trustedPrompt, /Individual NPC Standing: Trusted \(56\/100/);
  assert.match(trustedPrompt, /Secret Divulgence Triggered/);
  assert.ok(trustedPrompt.length <= 4000);

  const secretReply = generateLocalFallbackNpcReply(
    SAMPLE_TARGET.speaker,
    trustedPrompt,
    'What is the classified secret?',
  );
  assert.match(secretReply, /MoE Weight Quantizer Weights/i);

  eco.npcReputations[SAMPLE_TARGET.id] = {
    npcId: SAMPLE_TARGET.id,
    speaker: SAMPLE_TARGET.speaker,
    role: SAMPLE_TARGET.role,
    score: -48,
    dialogueTurns: 1,
    combatHitsReceived: 2,
    knockdownsReceived: 1,
    lastInteractionKind: 'combat_hit',
    secretDivulged: false,
  };
  const hostilePromptForFallback = buildNpcSystemInstruction(SAMPLE_TARGET, {
    weather: 'clear',
    economy: eco,
  });
  const hostileReply = generateLocalFallbackNpcReply(
    SAMPLE_TARGET.speaker,
    hostilePromptForFallback,
    'Tell me the rumors.',
  );
  assert.match(hostileReply, /Back off|combat/i);
});
