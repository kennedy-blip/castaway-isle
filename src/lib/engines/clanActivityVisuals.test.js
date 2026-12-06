import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createClanActivityVisuals, setClanGateOpen } from './clanActivityVisuals.js';

test('marked clan borders are replaced by physical timber fences with usable gates', () => {
  const scene = new THREE.Scene();
  const boundaries = createClanActivityVisuals(scene, () => 10);
  assert.equal(boundaries.gates.length, 3, 'each clan perimeter has a hinged gate');
  assert.ok(boundaries.posts.count > 160);
  assert.ok(boundaries.rails.count > 250);
  assert.ok(boundaries.obstacles.some((obstacle) => obstacle.kind === 'fence'));
  const gate = boundaries.gates[0];
  assert.equal(gate.obstacle.enabled, true);
  assert.equal(setClanGateOpen(gate, true), true);
  assert.equal(gate.obstacle.enabled, false, 'an open gate clears its movement collider');
  assert.equal(setClanGateOpen(gate, false), false);
  assert.equal(gate.obstacle.enabled, true);
  assert.ok(scene.children.some((object) => object.name.includes('usable timber gate')));
});
