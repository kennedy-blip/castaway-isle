import test from 'node:test';
import assert from 'node:assert/strict';
import { createGltfAssetLoader } from './gltfAssetLoader.js';

test('Meshopt and device-specific KTX2 support are configured before a glTF load can begin', () => {
  const events = [];
  const renderer = { device: 'current WebGL renderer' };
  const meshoptDecoder = { ready: Promise.resolve() };
  const gltfLoader = {
    setMeshoptDecoder(decoder) { assert.equal(decoder, meshoptDecoder); events.push('meshopt'); },
    setKTX2Loader(loader) { assert.equal(loader, ktx2Loader); events.push('ktx2-loader'); },
    load() { events.push('load'); }
  };
  const ktx2Loader = {
    setTranscoderPath(path) { assert.equal(path, '/assets/basis/'); events.push('transcoder-path'); },
    detectSupport(target) { assert.equal(target, renderer); events.push('detect-support'); },
    dispose() { events.push('dispose'); }
  };
  const stack = createGltfAssetLoader(renderer, { gltfLoader, ktx2Loader, meshoptDecoder, transcoderPath: '/assets/basis/' });
  stack.loader.load('/models/character.glb');

  assert.deepEqual(events, ['transcoder-path', 'detect-support', 'meshopt', 'ktx2-loader', 'load']);
  stack.dispose();
  assert.equal(events.at(-1), 'dispose');
});
