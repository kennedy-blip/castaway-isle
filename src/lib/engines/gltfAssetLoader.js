import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Creates the shared glTF loader stack used by WebGL scenes. KTX2 support is
 * selected from the active renderer before GLTFLoader is allowed to parse an
 * asset; Meshopt is registered up front for compressed geometry and animation.
 */
export function createGltfAssetLoader(renderer, {
  gltfLoader = new GLTFLoader(),
  ktx2Loader = new KTX2Loader(),
  meshoptDecoder = MeshoptDecoder,
  transcoderPath = '/basis/'
} = {}) {
  ktx2Loader.setTranscoderPath(transcoderPath);
  // This must precede setKTX2Loader()/load(): it chooses a supported GPU format
  // (or an uncompressed fallback) for this specific renderer/device.
  ktx2Loader.detectSupport(renderer);
  gltfLoader.setMeshoptDecoder(meshoptDecoder);
  gltfLoader.setKTX2Loader(ktx2Loader);
  return {
    loader: gltfLoader,
    dispose() { ktx2Loader.dispose(); }
  };
}
