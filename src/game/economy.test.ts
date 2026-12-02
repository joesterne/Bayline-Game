import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accrueRentalIncome,
  applyDamage,
  buyConsumable,
  buyOrSelectVehicle,
  buyProperty,
  buyWeaponOrAmmo,
  calculateNetWorth,
  collectRent,
  completeWorkShift,
  createInitialEconomyState,
  equipWeapon,
  fenceStolenSecret,
  leakStolenSecret,
  restAtSafeHouse,
  stealCorporateSecret,
  tickStockMarket,
  tickVitals,
  tradeStock,
  useConsumable,
} from './economy';
import {
  getDistrictName,
  groundHeightAt,
  PLAYER_SPAWN,
  resolveWorldCollisions,
} from './sfMap';

test('vitals sprint drains stamina and regenerates when resting', () => {
  const initial = createInitialEconomyState().vitals;
  const sprinted = tickVitals(initial, 1.0, true, true);
  assert.ok(sprinted.stamina < initial.stamina, 'sprinting should drain stamina');
  assert.ok(sprinted.staminaDelayTimer > 0, 'sprint sets stamina regen delay');

  // After delay expires, stamina regenerates
  let recovered = tickVitals(sprinted, 1.5, false, false);
  recovered = tickVitals(recovered, 1.0, false, false);
  assert.ok(recovered.stamina > sprinted.stamina, 'stamina should regenerate when resting');
});

test('damage absorbs into armor first and consumables restore health/stamina', () => {
  let state = createInitialEconomyState();
  state = {
    ...state,
    vitals: applyDamage(state.vitals, 50),
  };
  assert.ok(state.vitals.armor < 25, 'armor should absorb partial damage');
  assert.ok(state.vitals.hp < 100, 'health should drop after armor absorption');

  const healed = useConsumable(state, 'medkit');
  assert.equal(healed.used, true);
  assert.equal(healed.state.vitals.hp, 100);
  assert.equal(healed.state.inventory.consumables.medkit, 0);
});

test('tech career shifts pay salary, accumulate XP, and promote engineer tier', () => {
  let state = createInitialEconomyState();
  const startCash = state.cash;
  const shift1 = completeWorkShift(state, 'aether', 1.2);
  assert.ok(shift1.payout > 0);
  assert.equal(shift1.state.cash, startCash + shift1.payout);
  assert.equal(shift1.state.career.shiftsCompleted, 1);

  // Run enough shifts to promote to Senior Systems Engineer (100 XP)
  const shift2 = completeWorkShift(shift1.state, 'aether', 1.2);
  assert.equal(shift2.promoted, true);
  assert.equal(shift2.state.career.tierIndex, 1);
});

test('stealing trade secrets adds secret to inventory, raises heat, and supports fencing or leaking', () => {
  let state = createInitialEconomyState();
  const aethBefore = state.stocks.find((s) => s.ticker === 'AETH')!.price;

  const theft1 = stealCorporateSecret(state, 'aether', 0);
  assert.equal(theft1.state.inventory.secrets.length, 1);
  assert.ok(theft1.state.wantedLevel >= 1);

  const fenced = fenceStolenSecret(theft1.state, theft1.secret.id);
  assert.equal(fenced.ok, true);
  assert.equal(fenced.state.cash, state.cash + theft1.secret.fenceValue);
  assert.equal(fenced.state.inventory.secrets.length, 0);

  // Steal a second secret and leak it to crash AETH stock
  const theft2 = stealCorporateSecret(fenced.state, 'aether', 1);
  const leaked = leakStolenSecret(theft2.state, theft2.secret.id);
  assert.equal(leaked.ok, true);
  const aethAfter = leaked.state.stocks.find((s) => s.ticker === 'AETH')!.price;
  assert.ok(aethAfter < aethBefore, 'leaking secret must crash target stock');
});

test('stock market buying, ticking, and selling updates cash and portfolio', () => {
  let state = createInitialEconomyState();
  const buy = tradeStock(state, 'BAYX', 'buy', 10);
  assert.equal(buy.ok, true);
  assert.equal(buy.state.stocks.find((s) => s.ticker === 'BAYX')!.sharesOwned, 10);

  const ticked = tickStockMarket(buy.state, () => 0.9); // deterministic upward tick
  const newPrice = ticked.stocks.find((s) => s.ticker === 'BAYX')!.price;
  const oldPrice = state.stocks.find((s) => s.ticker === 'BAYX')!.price;
  assert.ok(newPrice > oldPrice);

  const sell = tradeStock(ticked, 'BAYX', 'sell', 10);
  assert.equal(sell.ok, true);
  assert.ok(sell.state.cash > state.cash, 'selling higher yields profit');
});

test('weapons, consumables, real estate rent, safe house rest, and vehicles work end-to-end', () => {
  let state = { ...createInitialEconomyState(), cash: 50000 };

  const weaponBuy = buyWeaponOrAmmo(state, 'carbine');
  assert.equal(weaponBuy.ok, true);
  assert.ok(weaponBuy.state.inventory.ownedWeapons.includes('carbine'));
  state = equipWeapon(weaponBuy.state, 'fists');
  assert.equal(state.inventory.equippedWeapon, 'fists');

  const coffee = buyConsumable(state, 'espresso');
  assert.equal(coffee.ok, true);
  state = coffee.state;

  const propBuy = buyProperty(state, 'prop_studio');
  assert.equal(propBuy.ok, true);
  state = accrueRentalIncome(propBuy.state, 60);
  const rentRes = collectRent(state);
  assert.equal(rentRes.collected, 420);
  state = {
    ...rentRes.state,
    wantedLevel: 3,
    wantedHeat: 75,
    vitals: { ...rentRes.state.vitals, hp: 30, stamina: 20 },
  };
  const rested = restAtSafeHouse(state);
  assert.equal(rested.ok, true);
  assert.equal(rested.state.wantedLevel, 0);
  assert.equal(rested.state.vitals.hp, 100);

  const carBuy = buyOrSelectVehicle(rested.state, 'muscle_gt');
  assert.equal(carBuy.ok, true);
  assert.equal(carBuy.state.activeVehicleModel, 'muscle_gt');
  assert.ok(calculateNetWorth(carBuy.state) > carBuy.state.cash);
});

test('San Francisco map spawn is clear of collisions and districts map correctly', () => {
  const spawnCheck = resolveWorldCollisions(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0.7);
  assert.equal(spawnCheck.collided, false, 'player spawn must be on an open street');
  assert.ok(groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z) >= 0);
  assert.equal(getDistrictName(54, 0), 'The Embarcadero');
  assert.equal(getDistrictName(-36, -50), 'Pacific Heights');
});
