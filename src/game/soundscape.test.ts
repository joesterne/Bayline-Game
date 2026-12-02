import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyTimeOfDay,
  computeDistrictSoundscapeProfile,
  createInitialSoundscapeTimers,
  getEligibleSoundscapeCues,
  stepSoundscapeEvents,
} from './soundscape';

test('classifyTimeOfDay maps San Francisco clock minutes to dawn, day, evening, and night', () => {
  assert.equal(classifyTimeOfDay(0), 'night'); // 12:00 AM
  assert.equal(classifyTimeOfDay(299), 'night'); // 4:59 AM
  assert.equal(classifyTimeOfDay(300), 'dawn'); // 5:00 AM
  assert.equal(classifyTimeOfDay(420), 'dawn'); // 7:00 AM
  assert.equal(classifyTimeOfDay(480), 'day'); // 8:00 AM
  assert.equal(classifyTimeOfDay(780), 'day'); // 1:00 PM
  assert.equal(classifyTimeOfDay(990), 'evening'); // 4:30 PM Golden Hour
  assert.equal(classifyTimeOfDay(1259), 'evening'); // 8:59 PM
  assert.equal(classifyTimeOfDay(1260), 'night'); // 9:00 PM
  assert.equal(classifyTimeOfDay(1440 + 510), 'day'); // wraps cleanly
});

test('computeDistrictSoundscapeProfile contrasts bustling downtown, waterfront surf, hillside wind, and quiet night', () => {
  const fidiDay = computeDistrictSoundscapeProfile('Financial District', 780, 'clear', true);
  const fidiNight = computeDistrictSoundscapeProfile('Financial District', 1380, 'clear', true);
  const pacDay = computeDistrictSoundscapeProfile('Pacific Heights', 780, 'clear', true);
  const pacNight = computeDistrictSoundscapeProfile('Pacific Heights', 1380, 'clear', true);
  const embarcadero = computeDistrictSoundscapeProfile('The Embarcadero', 990, 'clear', true);
  const somaDay = computeDistrictSoundscapeProfile('SoMa Tech Corridor', 780, 'clear', true);
  const inactive = computeDistrictSoundscapeProfile('Financial District', 780, 'clear', false);

  assert.equal(fidiDay.active, true);
  assert.equal(fidiDay.period, 'day');
  assert.ok(fidiDay.urbanBustleGain > pacDay.urbanBustleGain * 5, 'Financial District must bustle far more than Pacific Heights');
  assert.ok(fidiDay.urbanBustleGain > fidiNight.urbanBustleGain * 3, 'Daytime FiDi bustles much louder than midnight FiDi');
  assert.ok(fidiNight.urbanCutoffHz < fidiDay.urbanCutoffHz, 'Nighttime urban soundscape softens high frequencies');

  assert.ok(pacNight.hillWindGain > fidiDay.hillWindGain * 2.5, 'Pacific Heights night emphasizes quiet hilltop wind');
  assert.equal(pacDay.waterSurfGain, 0);

  assert.ok(embarcadero.waterSurfGain > 0.7, 'The Embarcadero features strong bay water surf');
  assert.ok(somaDay.techHumGain > pacDay.techHumGain, 'SoMa Tech Corridor carries a tech/HVAC pulse');

  assert.equal(inactive.active, false);
  assert.equal(inactive.urbanBustleGain, 0);
  assert.equal(inactive.hillWindGain, 0);
  assert.equal(inactive.waterSurfGain, 0);
  assert.equal(inactive.techHumGain, 0);
});

test('getEligibleSoundscapeCues and stepSoundscapeEvents emit district- and time-appropriate cues', () => {
  // Pacific Heights at night emits night crickets in clear/foggy weather, silenced by heavy rain
  const pacNightCues = getEligibleSoundscapeCues('Pacific Heights', 'night', 'clear');
  assert.deepEqual(pacNightCues, ['night_cricket']);
  assert.deepEqual(getEligibleSoundscapeCues('Pacific Heights', 'night', 'rainy'), []);

  // Nob Hill daytime includes cable car bells & birdsong
  const nobDayCues = getEligibleSoundscapeCues('Nob Hill', 'day', 'clear');
  assert.ok(nobDayCues.includes('cable_car_bell'));
  assert.ok(nobDayCues.includes('birdsong'));

  // Embarcadero golden hour includes gulls and street chords
  const embEveningCues = getEligibleSoundscapeCues('The Embarcadero', 'evening', 'clear');
  assert.ok(embEveningCues.includes('seagull'));
  assert.ok(embEveningCues.includes('street_chord'));

  // Scheduler primes early cue when transitioning district and respects timers
  let timers = createInitialSoundscapeTimers();
  const fired: string[] = [];
  for (let i = 0; i < 10; i++) {
    const step = stepSoundscapeEvents('Financial District', 'day', 'clear', timers, 0.8, () => 0.1);
    timers = step.nextTimers;
    if (step.event) fired.push(step.event);
  }
  assert.ok(fired.includes('traffic_chime'));

  // Switching to Pacific Heights at night shifts emitted cues to night crickets
  const nightFired: string[] = [];
  for (let i = 0; i < 10; i++) {
    const step = stepSoundscapeEvents('Pacific Heights', 'night', 'clear', timers, 1.0, () => 0.2);
    timers = step.nextTimers;
    if (step.event) nightFired.push(step.event);
  }
  assert.ok(nightFired.includes('night_cricket'));
});
