import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DialogueCandidate,
  findNearestDialogueNpc,
  selectContextualNpcDialogue,
} from './dialogue';

test('selectContextualNpcDialogue returns district-specific civilian feedback when Wanted Level is 0', () => {
  const fidi = selectContextualNpcDialogue(
    {
      npcId: 'ped_1',
      speaker: 'SF Commuter',
      role: 'civilian',
      district: 'Financial District',
      wantedLevel: 0,
      weather: 'clear',
    },
    () => 0.0,
  );
  assert.equal(fidi.tone, 'ambient');
  assert.equal(fidi.district, 'Financial District');
  assert.match(fidi.text, /Market Street|FiDi|Transamerica/i);

  const mission = selectContextualNpcDialogue(
    {
      npcId: 'ped_2',
      speaker: 'Mission Local',
      role: 'civilian',
      district: 'Mission District',
      wantedLevel: 0,
      weather: 'clear',
    },
    () => 0.0,
  );
  assert.equal(mission.tone, 'ambient');
  assert.match(mission.text, /Mission/i);

  const embarcadero = selectContextualNpcDialogue(
    {
      npcId: 'ped_3',
      speaker: 'Waterfront Jogger',
      role: 'civilian',
      district: 'The Embarcadero',
      wantedLevel: 0,
      weather: 'clear',
    },
    () => 0.0,
  );
  assert.match(embarcadero.text, /Ferry Building|waterfront|Embarcadero/i);
});

test('selectContextualNpcDialogue escalates dialogue for civilians, guards, and police by Wanted Level', () => {
  const civWantedLow = selectContextualNpcDialogue(
    {
      npcId: 'ped_1',
      speaker: 'SF Commuter',
      role: 'civilian',
      district: 'Financial District',
      wantedLevel: 2,
      weather: 'clear',
    },
    () => 0.1,
  );
  assert.equal(civWantedLow.tone, 'wanted');
  assert.match(civWantedLow.text, /SFPD|sirens|alarm/i);

  const civWantedHigh = selectContextualNpcDialogue(
    {
      npcId: 'ped_1',
      speaker: 'SF Commuter',
      role: 'civilian',
      district: 'Financial District',
      wantedLevel: 5,
      weather: 'clear',
    },
    () => 0.1,
  );
  assert.equal(civWantedHigh.tone, 'wanted');
  assert.match(civWantedHigh.text, /Tactical|APB|lockdown/i);

  const guardCalm = selectContextualNpcDialogue(
    {
      npcId: 'g_1',
      speaker: 'Quantis Security',
      role: 'guard',
      district: 'Financial District',
      wantedLevel: 0,
      weather: 'clear',
    },
    () => 0.0,
  );
  assert.equal(guardCalm.tone, 'warning');

  const policeTactical = selectContextualNpcDialogue(
    {
      npcId: 'p_1',
      speaker: 'SFPD Tactical',
      role: 'police',
      district: 'SoMa Tech Corridor',
      wantedLevel: 4,
      weather: 'clear',
    },
    () => 0.0,
  );
  assert.equal(policeTactical.tone, 'police');
  assert.match(policeTactical.text, /Tactical|Code 3|perimeter/i);

  const policeLockdown = selectContextualNpcDialogue(
    {
      npcId: 'p_2',
      speaker: 'SFPD Tactical',
      role: 'police',
      district: 'SoMa Tech Corridor',
      wantedLevel: 5,
      weather: 'clear',
    },
    () => 0.0,
  );
  assert.equal(policeLockdown.tone, 'police');
  assert.match(policeLockdown.text, /Lockdown|Level 5/i);
});

test('selectContextualNpcDialogue avoids repeating consecutive lines and findNearestDialogueNpc filters by proximity', () => {
  const first = selectContextualNpcDialogue(
    {
      npcId: 'ped_1',
      speaker: 'SF Commuter',
      role: 'civilian',
      district: 'SoMa Tech Corridor',
      wantedLevel: 0,
      weather: 'clear',
    },
    () => 0.0,
  );
  const second = selectContextualNpcDialogue(
    {
      npcId: 'ped_1',
      speaker: 'SF Commuter',
      role: 'civilian',
      district: 'SoMa Tech Corridor',
      wantedLevel: 0,
      weather: 'clear',
      lastLineText: first.text,
    },
    () => 0.0,
  );
  assert.notEqual(first.text, second.text);

  const candidates: DialogueCandidate[] = [
    { id: 'far_civ', speaker: 'Local', role: 'civilian', x: 50, z: 50, active: true },
    { id: 'inactive_cop', speaker: 'SFPD', role: 'police', x: 1, z: 1, active: false },
    { id: 'near_civ', speaker: 'SF Commuter', role: 'civilian', x: 6, z: 0, active: true },
    { id: 'near_cop', speaker: 'SFPD Officer', role: 'police', x: 8, z: 0, active: true },
  ];

  // Calm state picks near_civ and ignores police
  const calmPick = findNearestDialogueNpc(0, 0, candidates, 0);
  assert.equal(calmPick?.id, 'near_civ');

  // Wanted state prioritizes active pursuing SFPD officer over civilian
  const wantedPick = findNearestDialogueNpc(0, 0, candidates, 2);
  assert.equal(wantedPick?.id, 'near_cop');
});

test('selectContextualNpcDialogue reacts to clear, foggy, and rainy weather for civilians and guards', () => {
  const clearCiv = selectContextualNpcDialogue(
    {
      npcId: 'ped_w1',
      speaker: 'Embarcadero Jogger',
      role: 'civilian',
      district: 'The Embarcadero',
      wantedLevel: 0,
      weather: 'clear',
    },
    () => 0.85,
  );
  assert.equal(clearCiv.tone, 'ambient');
  assert.match(clearCiv.text, /clear|golden hour|sun/i);

  const foggyCiv = selectContextualNpcDialogue(
    {
      npcId: 'ped_w2',
      speaker: 'Market St Commuter',
      role: 'civilian',
      district: 'Financial District',
      wantedLevel: 0,
      weather: 'foggy',
    },
    () => 0.1,
  );
  assert.equal(foggyCiv.tone, 'ambient');
  assert.match(foggyCiv.text, /Fog|Marine layer/i);

  const rainyCiv = selectContextualNpcDialogue(
    {
      npcId: 'ped_w3',
      speaker: 'SoMa Engineer',
      role: 'civilian',
      district: 'SoMa Tech Corridor',
      wantedLevel: 0,
      weather: 'rainy',
    },
    () => 0.1,
  );
  assert.equal(rainyCiv.tone, 'ambient');
  assert.match(rainyCiv.text, /storm|umbrellas|rain/i);

  const rainyGuard = selectContextualNpcDialogue(
    {
      npcId: 'g_w1',
      speaker: 'Bayline Security',
      role: 'guard',
      district: 'SoMa Tech Corridor',
      wantedLevel: 0,
      weather: 'rainy',
    },
    () => 0.1,
  );
  assert.equal(rainyGuard.tone, 'warning');
  assert.match(rainyGuard.text, /rain|downpour/i);

  const clearGuard = selectContextualNpcDialogue(
    {
      npcId: 'g_w2',
      speaker: 'Bayline Security',
      role: 'guard',
      district: 'SoMa Tech Corridor',
      wantedLevel: 0,
      weather: 'clear',
    },
    () => 0.8,
  );
  assert.equal(clearGuard.tone, 'warning');
  assert.match(clearGuard.text, /Clear skies|Dry pavement/i);
});

test('selectContextualNpcDialogue reacts to hostile combat history and trusted personal NPC reputation', () => {
  const hostileCiv = selectContextualNpcDialogue(
    {
      npcId: 'ped_0',
      speaker: 'FiDi Analyst',
      role: 'civilian',
      district: 'Financial District',
      wantedLevel: 0,
      weather: 'clear',
      npcReputation: {
        npcId: 'ped_0',
        speaker: 'FiDi Analyst',
        role: 'civilian',
        score: -40,
        dialogueTurns: 0,
        combatHitsReceived: 1,
        knockdownsReceived: 1,
        lastInteractionKind: 'combat_hit',
        secretDivulged: false,
      },
    },
    () => 0.1,
  );
  assert.equal(hostileCiv.tone, 'warning');
  assert.match(hostileCiv.text, /Stay back|hands where I can see/i);

  const trustedCiv = selectContextualNpcDialogue(
    {
      npcId: 'ped_0',
      speaker: 'FiDi Analyst',
      role: 'civilian',
      district: 'Financial District',
      wantedLevel: 0,
      weather: 'clear',
      npcReputation: {
        npcId: 'ped_0',
        speaker: 'FiDi Analyst',
        role: 'civilian',
        score: 52,
        dialogueTurns: 3,
        combatHitsReceived: 0,
        knockdownsReceived: 0,
        lastInteractionKind: 'dialogue',
        secretDivulged: false,
      },
    },
    () => 0.2,
  );
  assert.equal(trustedCiv.tone, 'ambient');
  assert.match(trustedCiv.text, /trusted friend|looking out for you/i);
});
