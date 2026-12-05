export const GRASS_WIND_UNIFORM = 'uGrassTime';

export function setGrassWindTime(shader, elapsed) {
  const uniform = shader?.uniforms?.[GRASS_WIND_UNIFORM];
  if (!uniform) return false;
  uniform.value = elapsed;
  return true;
}
