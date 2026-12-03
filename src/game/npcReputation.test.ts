import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialEconomyState } from './economy';
import {
  applyNpcDialogueChoice,
  evaluateFreeformDialogueImpact,
  getNpcDialogueChoices,
  getNpcReputationRecord,
  getNpcSecretThreshold,
  getNpcSecretWillingness,
  getNpcStandingTier,
  recordNpcCombatEncounter,
} from './npcReputation';
import { NpcChatTarget } from './types';

const CIVILIAN_TARGET: NpcChatTarget = {
  id: 'ped_0',
  speaker: 'FiDi Analyst',
  role: 'civilian',
  district: 'Financial District',
  distance: 4.5,
};

const GUARD_TARGET: NpcChatTarget = {
  id: 'g_aether_1',
  speaker: 'AetherAI Security',
  role: 'guard',
  district: 'Financial District',
  distance: 5.0,
};

test('individual NPC reputation tracks per-NPC standing independently across dialogue choices and combat', () => {
  let eco = createInitialEconomyState();

  const initialCiv = getNpcReputationRecord(eco, CIVILIAN_TARGET.id, CIVILIAN_TARGET.speaker, CIVILIAN_TARGET.role);
  assert.equal(initialCiv.score, 0);
  assert.equal(getNpcStandingTier(initialCiv.score), 'neutral');

  // Positive rapport with ped_0 does not leak onto guard g_aether_1
  eco = applyNpcDialogueChoice(eco, CIVILIAN_TARGET, { reputationDelta: 22 }).state;
  const updatedCiv = getNpcReputationRecord(eco, CIVILIAN_TARGET.id, CIVILIAN_TARGET.speaker, CIVILIAN_TARGET.role);
  const untouchedGuard = getNpcReputationRecord(eco, GUARD_TARGET.id, GUARD_TARGET.speaker, GUARD_TARGET.role);
  assert.equal(updatedCiv.score, 22);
  assert.equal(getNpcStandingTier(updatedCiv.score), 'friendly');
  assert.equal(untouchedGuard.score, 0);

  // Combat hit + knockdown against guard drops guard standing sharply into hostile without hurting ped_0
  eco = recordNpcCombatEncounter(eco, {
    npcId: GUARD_TARGET.id,
    speaker: GUARD_TARGET.speaker,
    role: 'guard',
    kind: 'knockdown',
  }).state;
  const hostileGuard = getNpcReputationRecord(eco, GUARD_TARGET.id, GUARD_TARGET.speaker, GUARD_TARGET.role);
  assert.equal(hostileGuard.score, -42);
  assert.equal(hostileGuard.combatHitsReceived, 1);
  assert.equal(hostileGuard.knockdownsReceived, 1);
  assert.equal(getNpcStandingTier(hostileGuard.score), 'hostile');
  assert.equal(getNpcReputationRecord(eco, CIVILIAN_TARGET.id, CIVILIAN_TARGET.speaker, 'civilian').score, 22);
});

test('dialogue choices dynamically adapt to standing and gate secret divulgence by role threshold', () => {
  let eco = createInitialEconomyState();
  const civThreshold = getNpcSecretThreshold('civilian');
  const guardThreshold = getNpcSecretThreshold('guard');
  assert.ok(guardThreshold > civThreshold);

  // At Neutral (0), secret choice is locked and standard rapport options appear
  let choices = getNpcDialogueChoices(CIVILIAN_TARGET, eco, 'rainy');
  let secretChoice = choices.find((c) => c.id === 'ask_secret');
  assert.ok(secretChoice);
  assert.equal(secretChoice.locked, true);
  assert.ok(choices.some((c) => c.id === 'weather_rapport'));

  // Build reputation through two rapport turns to reach Friendly -> Trusted (+40+)
  eco = applyNpcDialogueChoice(eco, CIVILIAN_TARGET, { reputationDelta: 20 }).state;
  choices = getNpcDialogueChoices(CIVILIAN_TARGET, eco, 'clear');
  assert.ok(choices.some((c) => c.id === 'insider_rapport'));
  assert.equal(choices.find((c) => c.id === 'ask_secret')?.locked, true);

  eco = applyNpcDialogueChoice(eco, CIVILIAN_TARGET, { reputationDelta: 22 }).state;
  const trustedRec = getNpcReputationRecord(eco, CIVILIAN_TARGET.id, CIVILIAN_TARGET.speaker, 'civilian');
  assert.equal(getNpcSecretWillingness(trustedRec).status, 'willing');

  choices = getNpcDialogueChoices(CIVILIAN_TARGET, eco, 'clear');
  secretChoice = choices.find((c) => c.id === 'ask_secret');
  assert.ok(secretChoice);
  assert.equal(secretChoice.locked, false);
  assert.equal(secretChoice.grantsSecret, true);

  // Divulging secret adds a real StolenSecret to inventory and marks NPC secretDivulged
  const divulgeRes = applyNpcDialogueChoice(eco, CIVILIAN_TARGET, {
    reputationDelta: secretChoice.reputationDelta,
    grantsSecret: true,
  });
  assert.equal(divulgeRes.ok, true);
  assert.ok(divulgeRes.divulgedSecret);
  assert.equal(divulgeRes.state.inventory.secrets.length, 1);
  assert.equal(divulgeRes.state.secretsStolenTotal, 1);
  assert.equal(divulgeRes.record.secretDivulged, true);
  assert.equal(getNpcSecretWillingness(divulgeRes.record).status, 'divulged');

  // Cannot farm duplicate secrets from the same NPC
  const followChoices = getNpcDialogueChoices(CIVILIAN_TARGET, divulgeRes.state, 'clear');
  assert.ok(followChoices.some((c) => c.id === 'secret_followup'));
  assert.equal(followChoices.some((c) => c.grantsSecret), false);
});

test('combat encounters unlock de-escalation & restitution options and block secrets until amends are made', () => {
  let eco = createInitialEconomyState();
  eco = recordNpcCombatEncounter(eco, {
    npcId: CIVILIAN_TARGET.id,
    speaker: CIVILIAN_TARGET.speaker,
    role: 'civilian',
    kind: 'knockdown',
  }).state;

  const hostileChoices = getNpcDialogueChoices(CIVILIAN_TARGET, eco, 'foggy');
  assert.ok(hostileChoices.some((c) => c.id === 'deescalate'));
  assert.ok(hostileChoices.some((c) => c.id === 'restitution'));
  const lockedSecret = hostileChoices.find((c) => c.id === 'ask_secret');
  assert.equal(lockedSecret?.locked, true);
  assert.match(lockedSecret?.lockReason ?? '', /Hostile/i);

  // Paying restitution costs cash and restores reputation
  const beforeCash = eco.cash;
  const restitution = hostileChoices.find((c) => c.id === 'restitution')!;
  const res = applyNpcDialogueChoice(eco, CIVILIAN_TARGET, {
    reputationDelta: restitution.reputationDelta,
    cashCost: restitution.cashCost,
  });
  assert.equal(res.ok, true);
  assert.equal(res.state.cash, beforeCash - 150);
  assert.equal(res.record.score, -8); // -42 + 34 -> Neutral
  assert.equal(getNpcStandingTier(res.record.score), 'neutral');
});

test('evaluateFreeformDialogueImpact classifies threats, apologies, rapport, and trusted secret requests', () => {
  const neutralRec = {
    npcId: 'ped_1',
    speaker: 'SoMa Engineer',
    role: 'civilian' as const,
    score: 0,
    dialogueTurns: 0,
    combatHitsReceived: 0,
    knockdownsReceived: 0,
    lastInteractionKind: 'none' as const,
    secretDivulged: false,
  };

  const threat = evaluateFreeformDialogueImpact('Shut up and tell me now or else!', neutralRec);
  assert.ok(threat.reputationDelta < 0);
  assert.equal(threat.tone, 'intimidate');

  const untrustedSecret = evaluateFreeformDialogueImpact('Tell me your classified prototype secret', neutralRec);
  assert.equal(untrustedSecret.asksForSecret, true);
  assert.equal(untrustedSecret.grantsSecret, false);

  const trustedRec = { ...neutralRec, score: 45 };
  const trustedSecret = evaluateFreeformDialogueImpact('Got any classified secret prototype intel?', trustedRec);
  assert.equal(trustedSecret.asksForSecret, true);
  assert.equal(trustedSecret.grantsSecret, true);

  const hostileRec = { ...neutralRec, score: -45 };
  const apology = evaluateFreeformDialogueImpact('Sorry about earlier, truce?', hostileRec);
  assert.ok(apology.reputationDelta > 10);
  assert.equal(apology.tone, 'apology');
});
