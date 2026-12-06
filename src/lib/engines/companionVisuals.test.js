import test from 'node:test';
import assert from 'node:assert/strict';
import { createProceduralCompanion, updateProceduralCompanion } from './companionVisuals.js';

test('dog and cat use distinct articulated silhouettes instead of placeholder spheres', () => {
  const dog = createProceduralCompanion('dog');
  const cat = createProceduralCompanion('cat');
  const names = (root) => {
    const result = [];
    root.traverse((object) => { if (object.name) result.push(object.name); });
    return result;
  };
  const dogNames = names(dog);
  const catNames = names(cat);
  assert.equal(dog.userData.species, 'dog');
  assert.equal(cat.userData.species, 'cat');
  assert.ok(dogNames.includes('velvety hanging ear') && dogNames.includes('plumed tail'));
  assert.ok(catNames.includes('pointed outer ear') && catNames.includes('fine whisker') && catNames.includes('subtle tabby flank mark'));
  assert.ok(dogNames.filter((name) => name.endsWith('paw')).length === 4);
  assert.ok(catNames.filter((name) => name.endsWith('paw')).length === 4);
});

test('companion gait blends from a calm breathing idle into a coordinated four-beat walk', () => {
  const dog = createProceduralCompanion('dog');
  const { body, head, tail, legs } = dog.userData.animationParts;
  updateProceduralCompanion(dog, { speed: 0, elapsed: 0.4, dt: 1 / 60 });
  const idleLegs = legs.map((leg) => leg.rotation.x);
  const idleTail = tail.rotation.y;
  updateProceduralCompanion(dog, { speed: 3.2, elapsed: 0.8, dt: 1 / 60 });
  assert.ok(legs.some((leg, index) => Math.abs(leg.rotation.x - idleLegs[index]) > 0.12), 'legs cycle with a visible stride');
  assert.notEqual(tail.rotation.y, idleTail, 'the tail responds instead of remaining rigid');
  assert.ok(Number.isFinite(body.position.y + head.rotation.x));
});
