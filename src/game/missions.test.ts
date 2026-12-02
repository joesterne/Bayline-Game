import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMissionAction,
  evaluateSpatialMissions,
  generateDailyMissions,
  getReputationTier,
} from './missions';
import {
  advanceToNextDayMissions,
  claimDailyMissionReward,
  completeWorkShift,
  createInitialEconomyState,
  stealCorporateSecret,
  trackDailyMission,
  tradeStock,
} from './economy';

test('generateDailyMissions produces 3 distinct SF daily objectives with cash & rep rewards', () => {
  const seq = [0.05, 0.05, 0.05];
  let i = 0;
  const missions = generateDailyMissions(1, () => seq[i++ % seq.length]);

  assert.equal(missions.length, 3);
  assert.equal(new Set(missions.map((m) => m.id)).size, 3);
  assert.equal(missions[0].kind, 'deliver_district');
  assert.equal(missions[0].title, 'Deliver package to Mission District');
  assert.equal(missions[1].kind, 'scope_company');
  assert.equal(missions[1].title, 'Scope out Aether Corp');
  assert.ok(missions.every((m) => m.rewardCash > 0 && m.rewardReputation > 0));
  assert.ok(missions.every((m) => m.status === 'active'));
});

test('evaluateSpatialMissions completes district delivery and company recon upon reaching targets', () => {
  const missions = generateDailyMissions(1, () => 0.0); // Mission District + Aether Corp

  // Far away in Financial District (not Mission District, not within 21m of Aether)
  const farCheck = evaluateSpatialMissions(missions, 28, 35, 'SoMa Tech Corridor');
  assert.equal(farCheck.newlyCompleted.length, 0);

  // Entering Mission District completes courier delivery
  const missionDistrictCheck = evaluateSpatialMissions(missions, -44, 52, 'Mission District');
  assert.equal(missionDistrictCheck.newlyCompleted.length, 1);
  assert.equal(missionDistrictCheck.newlyCompleted[0].kind, 'deliver_district');
  assert.equal(missionDistrictCheck.missions[0].status, 'completed');

  // Approaching AetherAI Tower (0, -8) completes recon objective
  const aetherCheck = evaluateSpatialMissions(missionDistrictCheck.missions, 8, -4, 'Financial District');
  assert.equal(aetherCheck.newlyCompleted.length, 1);
  assert.equal(aetherCheck.newlyCompleted[0].kind, 'scope_company');
  assert.equal(aetherCheck.missions[1].status, 'completed');
});

test('economy actions progress missions, reward cash & reputation on claim, and prevent double-claim', () => {
  let state = createInitialEconomyState();
  // Seed deterministic day 1 missions where slot 3 is work_shift
  state = {
    ...state,
    dailyMissions: generateDailyMissions(1, () => 0.0),
  };
  const shiftMission = state.dailyMissions.find((m) => m.kind === 'work_shift');
  assert.ok(shiftMission, 'expected a work_shift mission');

  // Completing a shift automatically completes the work_shift daily mission
  state = completeWorkShift(state, 'bayline', 1.0).state;
  const completed = state.dailyMissions.find((m) => m.id === shiftMission.id)!;
  assert.equal(completed.status, 'completed');
  assert.equal(completed.progress, 1);

  const cashBefore = state.cash;
  const repBefore = state.reputation;

  // Claiming pays cash + reputation
  const claimed = claimDailyMissionReward(state, shiftMission.id);
  assert.equal(claimed.ok, true);
  assert.equal(claimed.state.cash, cashBefore + shiftMission.rewardCash);
  assert.equal(claimed.state.reputation, repBefore + shiftMission.rewardReputation);
  assert.equal(
    claimed.state.dailyMissions.find((m) => m.id === shiftMission.id)?.status,
    'claimed',
  );

  // Double-claim is rejected
  const secondClaim = claimDailyMissionReward(claimed.state, shiftMission.id);
  assert.equal(secondClaim.ok, false);
  assert.equal(secondClaim.state.cash, claimed.state.cash);
});

test('tradeStock, stealCorporateSecret, neutralize_guard, trackDailyMission, and next-day refresh work cleanly', () => {
  let state = createInitialEconomyState();
  // Create a stock_trade mission directly via index 0.30 in OPERATIONS_TEMPLATES
  const missions = generateDailyMissions(1, () => 0.3);
  state = { ...state, dailyMissions: missions, trackedMissionId: missions[0].id };
  const tradeMission = state.dailyMissions.find((m) => m.kind === 'stock_trade');
  assert.ok(tradeMission, 'expected stock_trade mission');

  state = trackDailyMission(state, tradeMission.id);
  assert.equal(state.trackedMissionId, tradeMission.id);

  // 2 trades complete the goal:2 stock trade mission
  state = tradeStock(state, 'BAYX', 'buy', 1).state;
  assert.equal(state.dailyMissions.find((m) => m.id === tradeMission.id)?.progress, 1);
  state = tradeStock(state, 'BAYX', 'sell', 1).state;
  assert.equal(state.dailyMissions.find((m) => m.id === tradeMission.id)?.status, 'completed');

  // Guard neutralization pure event
  const guardMissions = generateDailyMissions(1, () => 0.9);
  const guardRes = applyMissionAction(guardMissions, { type: 'neutralize_guard' });
  assert.equal(guardRes.newlyCompleted.length, 1);

  // Steal secret progresses espionage mission
  const espionageMissions = generateDailyMissions(1, () => 0.6);
  let espState = { ...state, dailyMissions: espionageMissions };
  espState = stealCorporateSecret(espState, 'aether', 0).state;
  assert.equal(espState.dailyMissions[2].status, 'completed');

  // Advancing to Day 2 increments dayNumber and rolls fresh missions
  const day2 = advanceToNextDayMissions(state, () => 0.5);
  assert.equal(day2.dayNumber, 2);
  assert.equal(day2.dailyMissions.length, 3);
  assert.ok(day2.dailyMissions.every((m) => m.day === 2));
  assert.notEqual(day2.dailyMissions[0].id, state.dailyMissions[0].id);

  // Reputation tier progression
  assert.equal(getReputationTier(0).current.title, 'New Arrival');
  assert.equal(getReputationTier(120).current.title, 'Street Runner');
  assert.equal(getReputationTier(750).next, null);
});
