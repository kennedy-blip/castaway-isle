import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const assetPath = new URL('../../../public/models/castaway-human.glb', import.meta.url);
const licensePath = new URL('../../../public/models/CASTAWAY-HUMAN-LICENSE.txt', import.meta.url);
const bytes = readFileSync(assetPath);
const expectedSha256 = 'cefc311a0e10c7858b6141f5ada7e33268727564fb8ac1347aab97d000669cc6';

function readGlbJson(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  assert.equal(buffer.readUInt32LE(4), 2);
  assert.equal(buffer.readUInt32LE(8), buffer.length);
  const jsonLength = buffer.readUInt32LE(12);
  assert.equal(buffer.readUInt32LE(16), 0x4e4f534a);
  return JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength).replace(/\0+$/g, '').trim());
}

test('bundled CC0 castaway has valid embedded geometry and locomotion clips', () => {
  assert.ok(bytes.length < 4_000_000, 'the offline character stays under 4 MB');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expectedSha256);
  const gltf = readGlbJson(bytes);
  assert.equal(gltf.asset.version, '2.0');
  assert.ok(gltf.skins?.some((skin) => skin.joints.length >= 30));
  assert.ok(gltf.buffers?.every((buffer) => !buffer.uri), 'all binary data is embedded');
  const names = new Set(gltf.animations.map((animation) => animation.name));
  for (const name of ['Idle', 'Walking_A', 'Running_A', 'Jump_Full_Short', 'PickUp', 'Interact']) assert.ok(names.has(name), `missing ${name} clip`);

  const jsonLength = bytes.readUInt32LE(12);
  const binHeader = 20 + jsonLength;
  assert.equal(bytes.readUInt32LE(binHeader + 4), 0x004e4942);
  const binLength = bytes.readUInt32LE(binHeader);
  const binary = bytes.subarray(binHeader + 8, binHeader + 8 + binLength);
  for (const view of gltf.bufferViews) {
    assert.ok(view.byteOffset + view.byteLength <= binary.length, 'buffer view lies inside the embedded BIN chunk');
  }
  const license = readFileSync(licensePath, 'utf8');
  assert.match(license, /Creative Commons Zero, CC0/i);
});
