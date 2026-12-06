import test from 'node:test';
import assert from 'node:assert/strict';
import { isPositionBlocked, moveCircleWithObstacles } from './worldCollision.js';

test('tree trunks and boulders stop the player without preventing a slide around them', () => {
  const obstacles = [
    { type: 'circle', kind: 'tree', x: 0, z: 0, radius: 0.6, y: 0, height: 8 },
    { type: 'circle', kind: 'boulder', x: 3, z: 0, radius: 0.7, y: 0, height: 1.2 }
  ];
  const blocked = moveCircleWithObstacles({ x: -2, z: 0 }, 3, 0, obstacles, { radius: 0.4, footY: 0 });
  assert.ok(blocked.x < -0.98, 'the player cannot cross the trunk');
  assert.equal(blocked.blockedX, true);
  const slide = moveCircleWithObstacles({ x: -1, z: -1.5 }, 1.2, 1.5, obstacles, { radius: 0.4, footY: 0 });
  assert.ok(slide.z > -1.2, 'the player makes progress along the edge instead of remaining wedged against the trunk');
  assert.ok(!isPositionBlocked(slide.x, slide.z, obstacles, { radius: 0.4, footY: 0 }));
});

test('closed fence segments block, an open gate becomes passable, and a jump can clear a low fence', () => {
  const fence = { type: 'segment', x1: -2, z1: 0, x2: 2, z2: 0, radius: 0.12, y: 0, height: 1.05 };
  const closed = moveCircleWithObstacles({ x: 0, z: 2 }, 0, -3, [fence], { radius: 0.38, footY: 0 });
  assert.ok(closed.z > 0.49, 'the closed fence prevents crossing');
  fence.enabled = false;
  const opened = moveCircleWithObstacles({ x: 0, z: 2 }, 0, -3, [fence], { radius: 0.38, footY: 0 });
  assert.ok(opened.z < -0.9, 'opening the gate removes its collision segment');
  fence.enabled = true;
  const jumped = moveCircleWithObstacles({ x: 0, z: 2 }, 0, -3, [fence], { radius: 0.38, footY: 1.2 });
  assert.ok(jumped.z < -0.9, 'a jump higher than the fence clears it');
});

test('an actor already wedged inside a fence collider can retreat instead of being locked in place', () => {
  const fence = { type: 'segment', x1: -2, z1: 0, x2: 2, z2: 0, radius: 0.16, y: 0, height: 1.1 };
  const trapped = { x: 0, z: 0.22 };
  assert.equal(isPositionBlocked(trapped.x, trapped.z, [fence], { radius: 0.4, footY: 0 }), true);
  const escape = moveCircleWithObstacles(trapped, 0, 0.8, [fence], { radius: 0.4, footY: 0 });
  assert.ok(escape.z > 0.55, 'a move that reduces collider overlap is allowed through the fence line');
  assert.equal(isPositionBlocked(escape.x, escape.z, [fence], { radius: 0.4, footY: 0 }), false);
});

test('depleted resource stones stop colliding and movement cannot tunnel through a narrow obstacle', () => {
  const source = { visible: true, userData: { available: true } };
  const obstacle = { type: 'circle', x: 0, z: 0, radius: 0.18, y: 0, height: 0.6, source };
  const stopped = moveCircleWithObstacles({ x: -2, z: 0 }, 4, 0, [obstacle], { radius: 0.35, maxSubstep: 0.1 });
  assert.ok(stopped.x < -0.5);
  source.userData.available = false;
  const cleared = moveCircleWithObstacles({ x: -2, z: 0 }, 4, 0, [obstacle], { radius: 0.35 });
  assert.ok(Math.abs(cleared.x - 2) < 1e-9);
});
