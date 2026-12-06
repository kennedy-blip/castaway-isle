import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ASSETS = new URL('../../../public/models/animals/', import.meta.url);
const EXPECTED_SHA256 = {
  'animal-dog.glb': 'c127d71ac8794f9710313bbb44800ae33a79f1182cf5c523c4233cc10a93851f',
  'animal-cat.glb': '1e73aaf7d497dd7d2946badf92d189d2333f163e66dced91feb446bc9bdee850',
  'Textures/colormap.png': '2f6d0032e51c2d49b13b8e689d59eb39aa3ee6c32f2a1851213e11fc7593177d'
};

function readGlbJson(path) {
  const bytes = readFileSync(fileURLToPath(new URL(path, ASSETS)));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  const jsonLength = bytes.readUInt32LE(12);
  return JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
}

test('bundled companion assets match the verified Cube Pets 2.0 objects and keep their offline texture reference', () => {
  for (const [path, expected] of Object.entries(EXPECTED_SHA256)) {
    const bytes = readFileSync(fileURLToPath(new URL(path, ASSETS)));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, `${path} checksum`);
  }
  for (const species of ['dog', 'cat']) {
    const model = readGlbJson(`animal-${species}.glb`);
    assert.deepEqual(model.images.map((image) => image.uri), ['Textures/colormap.png']);
    assert.ok(['idle', 'walk', 'run'].every((name) => model.animations.some((animation) => animation.name === name)), `${species} locomotion clips`);
  }
});
