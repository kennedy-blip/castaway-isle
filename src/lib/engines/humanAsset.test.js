import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const assetPath = new URL('../../../public/models/castaway-human.glb', import.meta.url);
const sourcePath = new URL('../../../assets/models/castaway-human.source.glb', import.meta.url);
const licensePath = new URL('../../../public/models/CASTAWAY-HUMAN-LICENSE.txt', import.meta.url);
const bytes = readFileSync(assetPath);
const sourceBytes = readFileSync(sourcePath);
const expectedSha256 = 'cff02f5a5280bf2ac3b9241c8cebbbce258b07396770989a8b90accbcb899851';
const expectedSourceSha256 = 'cefc311a0e10c7858b6141f5ada7e33268727564fb8ac1347aab97d000669cc6';

function readGlbJson(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  assert.equal(buffer.readUInt32LE(4), 2);
  assert.equal(buffer.readUInt32LE(8), buffer.length);
  const jsonLength = buffer.readUInt32LE(12);
  assert.equal(buffer.readUInt32LE(16), 0x4e4f534a);
  return JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength).replace(/\0+$/g, '').trim());
}

test('optimized CC0 castaway has valid embedded geometry, decodable Meshopt streams, and locomotion clips', async () => {
  assert.ok(bytes.length < 2_500_000, 'the optimized offline character stays under 2.5 MB');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expectedSha256);
  assert.equal(createHash('sha256').update(sourceBytes).digest('hex'), expectedSourceSha256, 'the reproducible source GLB is retained');
  const gltf = readGlbJson(bytes);
  assert.ok(gltf.extensionsRequired?.includes('EXT_meshopt_compression'));
  assert.ok(gltf.extensionsRequired?.includes('KHR_mesh_quantization'));
  assert.equal(gltf.asset.version, '2.0');
  assert.ok(gltf.skins?.some((skin) => skin.joints.length >= 30));
  assert.ok(gltf.buffers?.every((buffer) => !buffer.uri), 'all binary data is embedded');
  const nodesByName = new Map(gltf.nodes.map((node) => [node.name, node]));
  for (const name of ['Barbarian_Body', 'Barbarian_Head', 'Barbarian_ArmLeft', 'Barbarian_ArmRight', 'Barbarian_LegLeft', 'Barbarian_LegRight']) {
    assert.equal(typeof nodesByName.get(name)?.mesh, 'number', `the runtime model retains its human ${name} mesh`);
  }
  const names = new Set(gltf.animations.map((animation) => animation.name));
  for (const name of ['Idle', 'Walking_A', 'Running_A', 'Jump_Full_Short', 'PickUp', 'Interact']) assert.ok(names.has(name), `missing ${name} clip`);

  const jsonLength = bytes.readUInt32LE(12);
  const binHeader = 20 + jsonLength;
  assert.equal(bytes.readUInt32LE(binHeader + 4), 0x004e4942);
  const binLength = bytes.readUInt32LE(binHeader);
  const binary = bytes.subarray(binHeader + 8, binHeader + 8 + binLength);
  const compressedViews = [];
  for (const view of gltf.bufferViews) {
    const meshopt = view.extensions?.EXT_meshopt_compression;
    if (meshopt) {
      assert.equal(meshopt.buffer, 0, 'compressed Meshopt stream uses the embedded GLB buffer');
      assert.ok(meshopt.byteOffset + meshopt.byteLength <= binary.length, 'compressed stream lies inside the embedded BIN chunk');
      compressedViews.push({ view, meshopt });
    } else {
      assert.equal(view.buffer, 0, 'uncompressed buffer views use the embedded GLB buffer');
      assert.ok(view.byteOffset + view.byteLength <= binary.length, 'buffer view lies inside the embedded BIN chunk');
    }
  }
  await MeshoptDecoder.ready;
  for (const { view, meshopt } of compressedViews) {
    const compressed = binary.subarray(meshopt.byteOffset, meshopt.byteOffset + meshopt.byteLength);
    const decoded = await MeshoptDecoder.decodeGltfBufferAsync(
      meshopt.count,
      meshopt.byteStride,
      compressed,
      meshopt.mode,
      meshopt.filter || 'NONE'
    );
    assert.equal(decoded.byteLength, view.byteLength, 'Meshopt stream decodes to its declared buffer-view size');
  }
  assert.ok(compressedViews.length > 0);
  const license = readFileSync(licensePath, 'utf8');
  assert.match(license, /Creative Commons Zero, CC0/i);
});
