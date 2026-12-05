import * as THREE from 'three';

/**
 * The current presentation backend is deliberately a small WebGL boundary.
 * Scene/game logic stays in renderer.js; custom WebGL effects live in postfx.js.
 */
export function configureWebGLRenderer(renderer, { pixelRatio = 1 } = {}) {
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Counters are sampled after all scene and post-processing passes per frame.
  renderer.info.autoReset = false;
  return renderer;
}

export function createWebGLRenderer(canvas, { pixelRatio = 1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  return configureWebGLRenderer(renderer, { pixelRatio });
}
