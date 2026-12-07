import test from 'node:test';
import assert from 'node:assert/strict';
import { createRowboatState, ROWBOAT_MAX_SPEED, ROWBOAT_REVERSE_SPEED, stepRowboat } from './rowboatPhysics.js';

test('steady human-powered strokes accelerate the skiff and a rest stroke lets water drag slow it', () => {
  let boat = createRowboatState({ x: 2, y: 0.4, z: 7, moored: false });
  for (let frame = 0; frame < 120; frame += 1) boat = stepRowboat(boat, 1 / 60, { stroke: 1, surfaceY: 0.7 });
  assert.ok(boat.speed > 1.6, 'repeated forward strokes build useful rowing speed');
  assert.ok(boat.speed <= ROWBOAT_MAX_SPEED + 1e-9, 'the skiff stays within a plausible rowing pace');
  assert.ok(boat.z < 7, 'heading zero advances toward the bow');
  assert.equal(boat.y, 0.82, 'the hull follows the sampled wave surface');

  const cruisingSpeed = boat.speed;
  for (let frame = 0; frame < 120; frame += 1) boat = stepRowboat(boat, 1 / 60, { stroke: 0, surfaceY: 0.7 });
  assert.ok(boat.speed < cruisingSpeed, 'water drag reduces speed when the oars stop');
  assert.ok(boat.speed > 0, 'the boat retains a short coast rather than stopping instantly');
});

test('asymmetric strokes steer, reverse strokes back water, and currents add only gentle drift', () => {
  let boat = createRowboatState({ moored: false });
  for (let frame = 0; frame < 80; frame += 1) boat = stepRowboat(boat, 1 / 60, { stroke: -1, steer: 0.6, current: { x: 0.2, z: 0.1 } });
  assert.ok(boat.yaw > 0, 'starboard steering turns the bow to the right');
  assert.ok(boat.z > 0, 'reverse strokes move the stern toward the bow direction');
  assert.ok(boat.speed <= ROWBOAT_REVERSE_SPEED + 1e-9, 'reverse speed is limited');
  assert.ok(Number.isFinite(boat.x + boat.y + boat.z + boat.yaw + boat.speed + boat.oarPhase));
});

test('mooring and invalid time steps remain stable', () => {
  const boat = createRowboatState({ x: 4, y: 2, z: -3, vx: 1, vz: 2, moored: false });
  const resting = stepRowboat(boat, 1 / 60, { stroke: 1, moored: true });
  assert.deepEqual([resting.x, resting.y, resting.z, resting.vx, resting.vz, resting.speed], [4, 2, -3, 0, 0, 0]);
  assert.equal(stepRowboat(boat, 0).x, boat.x);
  assert.equal(stepRowboat(boat, -1).z, boat.z);
  assert.equal(stepRowboat(boat, 1 / 60, { moored: true, surfaceY: 0.7 }).y, 0.82, 'moored hulls follow the rising and falling waterline');
});
