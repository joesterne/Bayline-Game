import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACHIEVEMENTS,
  applyAchievementUnlocks,
  evaluateAchievementProgress,
} from './achievements';
import { buyOrSelectVehicle, buyProperty, completeWorkShift, createInitialEconomyState } from './economy';

test('achievements unlock on meeting milestones, grant cash + XP, and remain idempotent', () => {
  let state = createInitialEconomyState();
  const initialEval = evaluateAchievementProgress(state);
  assert.equal(initialEval.length, ACHIEVEMENTS.length);
  assert.equal(initialEval.filter((a) => a.unlocked).length, 0);

  // Complete 1 engineering shift -> unlocks Onboarding Complete (+$750, +40 XP)
  state = completeWorkShift(state, 'bayline', 1.0).state;
  const cashBeforeUnlock = state.cash;
  const xpBeforeUnlock = state.career.xp;

  const pass1 = applyAchievementUnlocks(state);
  assert.equal(pass1.newlyUnlocked.length, 1);
  assert.equal(pass1.newlyUnlocked[0].id, 'first_shift');
  assert.equal(pass1.state.cash, cashBeforeUnlock + 750);
  assert.equal(pass1.state.career.xp, xpBeforeUnlock + 40);
  assert.ok(pass1.state.unlockedAchievements.includes('first_shift'));

  // Re-evaluating does not double-award
  const pass2 = applyAchievementUnlocks(pass1.state);
  assert.equal(pass2.newlyUnlocked.length, 0);
  assert.equal(pass2.state.cash, pass1.state.cash);
});

test('multi-badge milestones promote career tier when XP threshold is crossed', () => {
  let state = {
    ...createInitialEconomyState(),
    cash: 60000,
    driftSecondsTotal: 5.2,
    secretsStolenTotal: 1,
    guardsNeutralized: 5,
    wantedLevel: 3,
    tradesExecutedTotal: 5,
  };
  state = buyProperty(state, 'prop_studio').state;
  state = buyOrSelectVehicle(state, 'muscle_gt').state;

  const unlocked = applyAchievementUnlocks(state);
  assert.ok(unlocked.newlyUnlocked.length >= 6);
  assert.ok(unlocked.state.career.tierIndex >= 1, 'bonus XP from milestones promotes career rank');
});
