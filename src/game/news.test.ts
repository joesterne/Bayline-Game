import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buyConsumable,
  buyWeaponOrAmmo,
  CONSUMABLES,
  createInitialEconomyState,
  fenceStolenSecret,
  getCityNewsImpact,
  leakStolenSecret,
  markNewsRead,
  stealCorporateSecret,
  tickStockMarket,
  tradeStock,
  WEAPONS,
} from './economy';
import {
  computeCityNewsImpact,
  formatNewsTime,
  getAdjustedStorePrice,
} from './news';
import { selectContextualNpcDialogue } from './dialogue';

test('initial News Feed starts with SF baseline stories, calm attitude, and 1.00x store prices', () => {
  const state = createInitialEconomyState();
  assert.equal(state.newsFeed.length, 3);
  assert.equal(state.unreadNewsCount, 0);

  const impact = getCityNewsImpact(state);
  assert.equal(impact.npcMood, 'calm');
  assert.equal(impact.storePriceMultiplier, 1.0);
  assert.equal(impact.priceDeltaPct, 0);
  assert.equal(impact.guardSuspicionMultiplier, 1.0);
  assert.equal(formatNewsTime(990), '4:30 PM');
});

test('espionage activities generate breaking headlines, trigger paranoia, and raise city store prices', () => {
  let state = { ...createInitialEconomyState(), cash: 20000 };

  const steal = stealCorporateSecret(state, 'aether', 0);
  state = steal.state;
  assert.equal(state.newsFeed[0].category, 'espionage');
  assert.match(state.newsFeed[0].headline, /AetherAI|BREACH/i);
  assert.equal(state.unreadNewsCount, 1);

  const impactAfterSteal = getCityNewsImpact(state);
  assert.equal(impactAfterSteal.npcMood, 'paranoid');
  assert.ok(impactAfterSteal.storePriceMultiplier > 1.0, 'espionage panic should surge store prices');
  assert.ok(impactAfterSteal.guardSuspicionMultiplier > 1.1, 'espionage panic should boost guard suspicion');

  // Verify buyConsumable charges the inflated news-adjusted price
  const expectedCoffeePrice = getAdjustedStorePrice(
    CONSUMABLES.espresso.price,
    impactAfterSteal.storePriceMultiplier,
  );
  assert.ok(expectedCoffeePrice > CONSUMABLES.espresso.price);
  const cashBefore = state.cash;
  const coffeeBuy = buyConsumable(state, 'espresso');
  assert.equal(coffeeBuy.ok, true);
  assert.equal(coffeeBuy.state.cash, cashBefore - expectedCoffeePrice);

  // Leak secret -> publishes whistleblower headline and further impacts prices
  const leak = leakStolenSecret(coffeeBuy.state, steal.secret.id);
  assert.equal(leak.ok, true);
  assert.equal(leak.state.newsFeed[0].category, 'espionage');
  assert.match(leak.state.newsFeed[0].headline, /LEAK|AETH/i);

  // Mark news read resets unread counter cleanly
  const readState = markNewsRead(leak.state);
  assert.equal(readState.unreadNewsCount, 0);

  // Steal + fence adds shadow-broker headline
  const steal2 = stealCorporateSecret(readState, 'quantis', 1);
  const fenced = fenceStolenSecret(steal2.state, steal2.secret.id);
  assert.equal(fenced.ok, true);
  assert.match(fenced.state.newsFeed[0].headline, /Shadow Brokers|Quantis/i);
});

test('stock market shifts and major trades generate market headlines that discount or hike store prices', () => {
  let state = { ...createInitialEconomyState(), cash: 25000 };

  // Large whale buy triggers euphoric market headline & demand markup
  const buy = tradeStock(state, 'BAYX', 'buy', 10);
  assert.equal(buy.ok, true);
  assert.equal(buy.state.newsFeed[0].category, 'market');
  assert.match(buy.state.newsFeed[0].headline, /WHALE BUY|BAYX/i);
  assert.equal(getCityNewsImpact(buy.state).npcMood, 'euphoric');
  assert.ok(getCityNewsImpact(buy.state).storePriceMultiplier > 1.0);

  // Deterministic sharp downward market tick generates bearish slide headline & store discount
  const fresh = { ...createInitialEconomyState(), cash: 25000 };
  const crashed = tickStockMarket(fresh, () => 0.0); // max downward shock
  assert.equal(crashed.newsFeed[0].category, 'market');
  assert.match(crashed.newsFeed[0].headline, /MARKET SLIDE|Drops/i);

  const bearishImpact = getCityNewsImpact(crashed);
  assert.equal(bearishImpact.npcMood, 'bearish');
  assert.ok(bearishImpact.storePriceMultiplier < 1.0, 'bearish selloff should discount city stores');

  // Verify Armory weapon purchase applies the bearish discount
  const discountedTaser = getAdjustedStorePrice(
    WEAPONS.taser.price,
    bearishImpact.storePriceMultiplier,
  );
  assert.ok(discountedTaser < WEAPONS.taser.price);
  const taserBuy = buyWeaponOrAmmo(crashed, 'taser');
  assert.equal(taserBuy.ok, true);
  assert.equal(taserBuy.state.cash, crashed.cash - discountedTaser);
});

test('NPC attitudes and dialogue react directly to citywide News Feed mood', () => {
  const paranoidCiv = selectContextualNpcDialogue(
    {
      npcId: 'ped_news_1',
      speaker: 'Market St Analyst',
      role: 'civilian',
      district: 'Financial District',
      wantedLevel: 0,
      weather: 'clear',
      newsMood: 'paranoid',
    },
    () => 0.1,
  );
  assert.equal(paranoidCiv.tone, 'warning');
  assert.match(paranoidCiv.text, /News Feed|breach|espionage|prices/i);

  const bearishCiv = selectContextualNpcDialogue(
    {
      npcId: 'ped_news_2',
      speaker: 'SoMa Local',
      role: 'civilian',
      district: 'SoMa Tech Corridor',
      wantedLevel: 0,
      weather: 'clear',
      newsMood: 'bearish',
    },
    () => 0.1,
  );
  assert.equal(bearishCiv.tone, 'ambient');
  assert.match(bearishCiv.text, /selloff|market|prices|bargains/i);

  const paranoidGuard = selectContextualNpcDialogue(
    {
      npcId: 'guard_news_1',
      speaker: 'AetherAI Security',
      role: 'guard',
      district: 'Financial District',
      wantedLevel: 0,
      weather: 'clear',
      newsMood: 'paranoid',
    },
    () => 0.1,
  );
  assert.equal(paranoidGuard.tone, 'warning');
  assert.match(paranoidGuard.text, /breach|espionage|red alert/i);

  // Empty news feed safely returns baseline impact
  assert.equal(computeCityNewsImpact([]).storePriceMultiplier, 1.0);
});
