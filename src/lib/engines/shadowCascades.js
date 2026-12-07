import { ShaderChunk, Vector3 } from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { CSMShader } from 'three/addons/csm/CSMShader.js';

const CASCADE_COUNT = 3;
const CASCADE_SPLITS = Object.freeze([0.2, 0.52, 1]);
const MAX_SHADOW_DISTANCE = 620;
const ORIGINAL_LIGHTS_FRAGMENT_BEGIN = ShaderChunk.lights_fragment_begin;
const ORIGINAL_LIGHTS_PARS_BEGIN = ShaderChunk.lights_pars_begin;

export function shadowBudgetForQuality(quality = 'balanced') {
  const mapSize = quality === 'high' ? 1024 : quality === 'eco' ? 512 : 768;
  return Object.freeze({ cascades: CASCADE_COUNT, mapSize, texels: CASCADE_COUNT * mapSize * mapSize });
}

/**
 * Three's CSM addon injects cascade-aware lighting into Standard/Physical materials.
 * Three cascades cover the island's playable distance while each quality tier scales
 * shadow texels independently from the main render resolution.
 */
export function createShadowCascades({ camera, scene, sun, quality = 'balanced' } = {}) {
  if (!camera || !scene || !sun) throw new TypeError('A camera, scene, and sun light are required for cascaded shadows.');

  // The source light is retained as the time-of-day/sun-direction model, but CSM's
  // lights replace it so the patched shader sees cascade lights at indices 0..N-1.
  scene.remove(sun);
  scene.remove(sun.target);
  sun.castShadow = false;

  const direction = new Vector3(0, -1, 0);
  const budget = shadowBudgetForQuality(quality);
  const csm = new CSM({
    camera,
    parent: scene,
    cascades: budget.cascades,
    maxFar: MAX_SHADOW_DISTANCE,
    mode: 'custom',
    customSplitsCallback: (cascades, _near, _far, target) => {
      for (const split of CASCADE_SPLITS.slice(0, cascades - 1)) target.push(split);
      target.push(1);
    },
    shadowMapSize: budget.mapSize,
    shadowBias: -0.00015,
    lightNear: 0.5,
    lightFar: 1200,
    lightMargin: 55,
    lightDirection: direction
  });
  csm.fade = true;
  csm.updateFrustums();

  for (const light of csm.lights) {
    light.color.copy(sun.color);
    light.intensity = sun.intensity;
    light.castShadow = true;
    light.shadow.bias = -0.00015;
    light.shadow.normalBias = 0.025;
    light.shadow.radius = 2;
  }

  let currentMapSize = budget.mapSize;
  let disposed = false;

  return {
    csm,
    update(sunSource = sun) {
      if (disposed) return;
      direction.copy(sunSource.position).negate();
      if (direction.lengthSq() < 1e-8) direction.set(0, -1, 0);
      direction.normalize();
      csm.lightDirection.copy(direction);
      for (const light of csm.lights) {
        light.color.copy(sunSource.color);
        light.intensity = Math.max(0, Number(sunSource.intensity) || 0);
      }
      camera.updateMatrixWorld();
      csm.update();
    },
    setQuality(nextQuality) {
      if (disposed) return false;
      const nextBudget = shadowBudgetForQuality(nextQuality);
      if (nextBudget.mapSize === currentMapSize) return false;
      currentMapSize = nextBudget.mapSize;
      csm.shadowMapSize = currentMapSize;
      for (const light of csm.lights) {
        if (light.shadow.map) {
          light.shadow.map.dispose();
          light.shadow.map = null;
        }
        light.shadow.mapSize.set(currentMapSize, currentMapSize);
      }
      csm.updateFrustums();
      return true;
    },
    updateFrustums() {
      if (!disposed) csm.updateFrustums();
    },
    get budget() { return { cascades: CASCADE_COUNT, mapSize: currentMapSize, texels: CASCADE_COUNT * currentMapSize * currentMapSize }; },
    dispose() {
      if (disposed) return;
      disposed = true;
      csm.remove();
      csm.dispose();
      for (const light of csm.lights) {
        light.shadow.map?.dispose();
        light.shadow.map = null;
      }
      if (ShaderChunk.lights_fragment_begin === CSMShader.lights_fragment_begin) {
        ShaderChunk.lights_fragment_begin = ORIGINAL_LIGHTS_FRAGMENT_BEGIN;
      }
      if (ShaderChunk.lights_pars_begin === CSMShader.lights_pars_begin) {
        ShaderChunk.lights_pars_begin = ORIGINAL_LIGHTS_PARS_BEGIN;
      }
    }
  };
}

export function installShadowCascadesOnObject(csm, root) {
  if (!csm?.setupMaterial || !root?.traverse) return 0;
  let installed = 0;
  root.traverse((object) => {
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material || !(material.isMeshStandardMaterial || material.isMeshPhysicalMaterial)) continue;
      material.userData ||= {};
      if (material.userData.castawayCsmShadows === 1) continue;
      const previousCompile = material.onBeforeCompile;
      const previousProgramCacheKey = material.customProgramCacheKey;
      csm.setupMaterial(material);
      const csmCompile = material.onBeforeCompile;
      material.onBeforeCompile = function onBeforeCompileWithCsm(shader, renderer) {
        previousCompile.call(this, shader, renderer);
        csmCompile.call(this, shader, renderer);
      };
      material.customProgramCacheKey = function customProgramCacheKeyWithCsm() {
        return `${previousProgramCacheKey.call(this)}|castaway-csm-v1`;
      };
      material.userData.castawayCsmShadows = 1;
      material.needsUpdate = true;
      installed += 1;
    }
  });
  return installed;
}
