import test from 'node:test';
import assert from 'node:assert/strict';
import { castLine, createFishingState, fishBiteChance, updateFishing } from './fishing.js';
import { createQualityGovernor, renderScaleForQuality } from './postfx.js';

test('fishing odds peak at dawn and dusk and remain deterministic per cast seed', () => {
  const dawnOdds = fishBiteChance({ hour: 6, tide: 0 });
  const middayOdds = fishBiteChance({ hour: 12, tide: 0 });
  const duskOdds = fishBiteChance({ hour: 18, tide: 0 });
  assert.ok(dawnOdds > middayOdds);
  assert.equal(dawnOdds, duskOdds);
  assert.ok(fishBiteChance({ hour: 6, tide: 0.8 }) > dawnOdds);

  const first = castLine(createFishingState(41), 18, { hour: 6, tide: 0.2 });
  const second = castLine(createFishingState(41), 18, { hour: 6, tide: 0.2 });
  assert.equal(first.seed, second.seed);
  assert.equal(first.willBite, second.willBite);
  assert.equal(first.biteDelay, second.biteDelay);
});

test('fishing reports a no-bite cast or opens a bite at the scheduled delay', () => {
  const cast = castLine(createFishingState(41));
  const noBite = updateFishing({ ...cast, willBite: false, biteDelay: 0.2 }, 0.21);
  assert.equal(noBite.cast, false);
  assert.equal(noBite.noBite, true);

  const bite = updateFishing({ ...cast, willBite: true, biteDelay: 0.2 }, 0.21);
  assert.equal(bite.cast, true);
  assert.equal(bite.bite, true);
});

test('quality governor steps down under load and recovers gradually with headroom', () => {
  const changes = [];
  const governor = createQualityGovernor({ quality: 'balanced', onChange: (change) => changes.push(change) });
  assert.equal(renderScaleForQuality('high'), 1);
  assert.equal(renderScaleForQuality('balanced'), 0.85);
  assert.equal(renderScaleForQuality('eco'), 0.68);

  governor.sample(21, 1);
  governor.sample(21, 1);
  assert.equal(governor.sample(21, 1), 'eco');
  assert.equal(changes.at(-1).quality, 'eco');

  for (let sample = 0; sample < 20; sample += 1) governor.sample(10, 1);
  assert.equal(governor.quality, 'eco');
  assert.equal(governor.sample(10, 1), 'balanced');
  assert.equal(changes.at(-1).reason, 'performance headroom restored');
});
