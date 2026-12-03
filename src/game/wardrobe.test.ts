import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDamage, createInitialEconomyState, tickVitals } from './economy';
import {
  buyOrEquipOutfit,
  computeOutfitWeatherEffects,
  OUTFIT_ORDER,
  setPlayerHairColor,
  setPlayerHeadgear,
  setPlayerSkinTone,
} from './wardrobe';
import { WeatherState } from './types';

test('all outfits compute valid positive multipliers and explicit effects across every weather state', () => {
  const weathers: WeatherState[] = ['clear', 'foggy', 'rainy'];
  for (const outfitId of OUTFIT_ORDER) {
    for (const weather of weathers) {
      const fx = computeOutfitWeatherEffects(outfitId, weather);
      assert.equal(fx.outfitId, outfitId);
      assert.equal(fx.weather, weather);
      assert.ok(fx.moveSpeedMultiplier > 0.5 && fx.moveSpeedMultiplier < 1.5);
      assert.ok(fx.staminaDrainMultiplier > 0.5 && fx.staminaDrainMultiplier < 1.8);
      assert.ok(fx.staminaRegenMultiplier > 0.5 && fx.staminaRegenMultiplier < 1.8);
      assert.ok(fx.damageTakenMultiplier > 0.5 && fx.damageTakenMultiplier < 1.8);
      assert.ok(fx.stealthVisibilityMultiplier > 0.5 && fx.stealthVisibilityMultiplier < 1.5);
      assert.ok(fx.statusTitle.length > 0);
      assert.ok(fx.effects.length > 0);
    }
  }
});

test('weather-dependent clothing provides clear buffs in matching weather and debuffs in mismatched weather', () => {
  // Light Wear shines in clear weather, suffers in foggy/rainy
  const lightClear = computeOutfitWeatherEffects('solar_lightwear', 'clear');
  const lightFog = computeOutfitWeatherEffects('solar_lightwear', 'foggy');
  assert.equal(lightClear.rating, 'optimal');
  assert.ok(lightClear.moveSpeedMultiplier > 1.05);
  assert.ok(lightClear.staminaDrainMultiplier < 0.85);
  assert.equal(lightFog.rating, 'mismatch');
  assert.ok(lightFog.staminaDrainMultiplier > 1.15);
  assert.ok(lightFog.damageTakenMultiplier > 1.05);

  // Thermal Gear shines in fog, overheats in clear weather
  const thermalFog = computeOutfitWeatherEffects('fog_thermal', 'foggy');
  const thermalClear = computeOutfitWeatherEffects('fog_thermal', 'clear');
  assert.equal(thermalFog.rating, 'optimal');
  assert.ok(thermalFog.damageTakenMultiplier < 0.9);
  assert.ok(thermalFog.stealthVisibilityMultiplier < 0.9);
  assert.equal(thermalClear.rating, 'mismatch');
  assert.ok(thermalClear.staminaDrainMultiplier > 1.15);
  assert.ok(thermalClear.moveSpeedMultiplier < 1.0);

  // Pacific Storm Shell shines in rain, overheats in clear weather
  const stormRain = computeOutfitWeatherEffects('storm_shell', 'rainy');
  const stormClear = computeOutfitWeatherEffects('storm_shell', 'clear');
  assert.equal(stormRain.rating, 'optimal');
  assert.ok(stormRain.moveSpeedMultiplier > 1.05);
  assert.ok(stormRain.damageTakenMultiplier < 0.9);
  assert.equal(stormClear.rating, 'mismatch');
  assert.ok(stormClear.staminaDrainMultiplier > 1.15);
});

test('appearance selectors and buyOrEquipOutfit update player state and cash accurately', () => {
  let state = createInitialEconomyState();
  const initialCash = state.cash;

  state = setPlayerSkinTone(state, 'deep');
  state = setPlayerHairColor(state, 'platinum');
  state = setPlayerHeadgear(state, 'beanie');
  assert.equal(state.appearance.skinToneId, 'deep');
  assert.equal(state.appearance.hairColorId, 'platinum');
  assert.equal(state.appearance.headgearId, 'beanie');

  // Starter-owned weather gear equips with zero cost
  const equipRes = buyOrEquipOutfit(state, 'fog_thermal', 'foggy');
  assert.equal(equipRes.ok, true);
  assert.equal(equipRes.state.appearance.outfitId, 'fog_thermal');
  assert.equal(equipRes.state.cash, initialCash);

  // Locked outfit deducts cash and unlocks
  const buyRes = buyOrEquipOutfit(equipRes.state, 'stealth_trench', 'foggy');
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.state.appearance.outfitId, 'stealth_trench');
  assert.ok(buyRes.state.ownedOutfits.includes('stealth_trench'));
  assert.ok(buyRes.state.cash < initialCash);

  // Insufficient funds rejects purchase cleanly
  const brokeState = { ...equipRes.state, cash: 100 };
  const failRes = buyOrEquipOutfit(brokeState, 'stealth_trench', 'rainy');
  assert.equal(failRes.ok, false);
  assert.equal(failRes.state.appearance.outfitId, 'fog_thermal');
});

test('tickVitals and applyDamage respect outfit stamina and damage multipliers', () => {
  const base = createInitialEconomyState().vitals;

  // Sprinting in optimal light wear drains less stamina than in mismatched thermal gear
  const clearLight = computeOutfitWeatherEffects('solar_lightwear', 'clear');
  const clearThermal = computeOutfitWeatherEffects('fog_thermal', 'clear');

  const vLight = tickVitals(base, 1.0, true, true, clearLight);
  const vThermal = tickVitals(base, 1.0, true, true, clearThermal);
  assert.ok(vLight.stamina > vThermal.stamina);

  // Thermal gear in fog mitigates damage compared to mismatched light wear
  const fogThermal = computeOutfitWeatherEffects('fog_thermal', 'foggy');
  const fogLight = computeOutfitWeatherEffects('solar_lightwear', 'foggy');

  const dThermal = applyDamage(base, 40, fogThermal.damageTakenMultiplier);
  const dLight = applyDamage(base, 40, fogLight.damageTakenMultiplier);
  assert.ok(dThermal.hp > dLight.hp);
});
