import test from 'node:test';
import assert from 'node:assert/strict';
import { keepCameraAboveGround, terrainSafeCameraPosition } from './cameraRig.js';

test('terrain-safe camera keeps the requested position over clear ground', () => {
  const target = { x: 0, y: 2, z: 0 };
  const desired = { x: 8, y: 3.5, z: 0 };
  assert.deepEqual(terrainSafeCameraPosition(target, desired, () => 0), desired);
});

test('camera boom pulls in before an intervening ridge and the final camera stays above ground', () => {
  const target = { x: 0, y: 2, z: 0 };
  const desired = { x: 8, y: 2, z: 0 };
  const hill = (x) => (x >= 3 && x <= 4 ? 4 : 0);
  const safe = terrainSafeCameraPosition(target, desired, (x) => hill(x), { clearance: 0.55, sampleSpacing: 1 });

  assert.ok(safe.x > 0 && safe.x < 3, 'camera is moved toward the player before the ridge');
  for (let x = 0.5; x <= safe.x; x += 0.5) {
    const t = x / 8;
    const y = target.y + (safe.y - target.y) * t / (safe.x / 8);
    assert.ok(y >= hill(x) + 0.55 - 1e-9, `camera line clears terrain at x=${x}`);
  }
  assert.deepEqual(keepCameraAboveGround({ x: 2, y: 0.2, z: 1 }, () => 3), { x: 2, y: 3.55, z: 1 });
});
