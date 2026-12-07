import { ART_DIRECTION_PALETTE as PALETTE } from './artDirectionPalette.js';

export const STYLIZED_RIM_COLOR = PALETTE.stylizedRim;
const WORLD_HEIGHT_VARYING = `varying float vCastawayWorldY;`;
const HIGHLIGHT_UNIFORM = `uniform float uCastawayHighlight;`;

const WORLD_HEIGHT_VERTEX = `
  vec4 castawayWorldPosition = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    castawayWorldPosition = batchingMatrix * castawayWorldPosition;
  #endif
  #ifdef USE_INSTANCING
    castawayWorldPosition = instanceMatrix * castawayWorldPosition;
  #endif
  castawayWorldPosition = modelMatrix * castawayWorldPosition;
  vCastawayWorldY = castawayWorldPosition.y;
  #include <fog_vertex>
`;

const TOON_RIM_FRAGMENT = `
  float castawayLuminance = dot(max(outgoingLight, vec3(0.0)), vec3(0.2126, 0.7152, 0.0722));
  float castawayBand = floor(clamp(castawayLuminance, 0.0, 1.35) * 3.0 + 0.5) / 3.0;
  float castawayBandGain = castawayBand / max(castawayLuminance, 0.08);
  outgoingLight = mix(outgoingLight, outgoingLight * clamp(castawayBandGain, 0.72, 1.28), 0.46);

  float castawayFacing = abs(dot(normalize(normal), normalize(geometryViewDir)));
  float castawayRim = pow(clamp(1.0 - castawayFacing, 0.0, 1.0), 3.0);
  float castawayLight = 0.35;
  #if NUM_DIR_LIGHTS > 0
    castawayLight = max(dot(normalize(normal), normalize(directionalLights[0].direction)), 0.0);
  #endif
  castawayRim *= mix(smoothstep(0.02, 0.35, castawayLight), 1.0, smoothstep(0.001, 0.12, uCastawayHighlight));
  // Linear-space #ecbf0b: the gold edge is supplied only by this stylized rim hook.
  outgoingLight += vec3(0.8388, 0.5210, 0.00335) * castawayRim * (0.20 + uCastawayHighlight * 0.9);
`;

const HEIGHT_FOG_FRAGMENT = `
#ifdef USE_FOG
  float castawayHeightFalloff = exp(-max(vCastawayWorldY - 1.0, 0.0) * 0.018);
  float castawayDensityScale = 0.55 + castawayHeightFalloff * 1.25;
  float castawayFogDepth = max(vFogDepth, 0.0);
  float castawayFogFactor = 1.0 - exp(-fogDensity * fogDensity * castawayFogDepth * castawayFogDepth * castawayDensityScale);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(castawayFogFactor, 0.0, 1.0));
#endif
`;

export function installStylizedShading(material) {
  if (!material || !(material.isMeshStandardMaterial || material.isMeshPhysicalMaterial)) return false;
  if (material.userData?.castawayStylizedShading === 1) return false;

  material.userData ||= {};
  const previousCompile = material.onBeforeCompile;
  const previousCacheKey = material.customProgramCacheKey;
  const highlightUniform = { value: 0 };
  material.userData.castawayHighlightUniform = highlightUniform;
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    previousCompile.call(this, shader, renderer);
    shader.uniforms ||= {};
    shader.uniforms.uCastawayHighlight = highlightUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_HEIGHT_VARYING}`)
      .replace('#include <fog_vertex>', WORLD_HEIGHT_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${WORLD_HEIGHT_VARYING}\n${HIGHLIGHT_UNIFORM}`)
      .replace('#include <opaque_fragment>', `${TOON_RIM_FRAGMENT}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', HEIGHT_FOG_FRAGMENT);
  };
  material.customProgramCacheKey = function customProgramCacheKey() {
    return `${previousCacheKey.call(this)}|castaway-stylized-v1`;
  };
  material.userData.castawayStylizedShading = 1;
  material.needsUpdate = true;
  return true;
}

export function cloneStylizedMaterial(material) {
  if (!material?.clone) return null;
  const clone = material.clone();
  clone.userData ||= {};
  delete clone.userData.castawayCsmShadows;
  if (material.userData?.castawayStylizedShading === 1) {
    delete clone.userData.castawayStylizedShading;
    delete clone.userData.castawayHighlightUniform;
    installStylizedShading(clone);
  }
  return clone;
}

export function installStylizedShadingOnObject(root) {
  if (!root?.traverse) return 0;
  let installed = 0;
  root.traverse((object) => {
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) if (installStylizedShading(material)) installed += 1;
  });
  return installed;
}
