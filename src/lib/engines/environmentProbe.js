import * as THREE from 'three';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smoothstep = (low, high, value) => {
  const amount = clamp((value - low) / Math.max(1e-6, high - low), 0, 1);
  return amount * amount * (3 - 2 * amount);
};

export function environmentRefreshSecondsForQuality(quality = 'balanced') {
  if (quality === 'high') return 24;
  if (quality === 'eco') return 120;
  return 48;
}

function toSrgb(value) {
  const channel = Math.max(0, value);
  return channel <= 0.0031308 ? channel * 12.92 : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055;
}

/** Build a small linear-to-sRGB environment source from the live sky palette. */
export function buildEnvironmentPixels(lighting = {}, width = 256, height = 128) {
  const pixelWidth = Math.max(8, Math.floor(Number(width) || 256));
  const pixelHeight = Math.max(4, Math.floor(Number(height) || 128));
  const pixels = new Uint8Array(pixelWidth * pixelHeight * 4);
  const top = new THREE.Color(lighting.skyTop || '#397c8d');
  const middle = new THREE.Color(lighting.skyMiddle || '#83b4b7');
  const horizon = new THREE.Color(lighting.skyHorizon || '#9cc5c5');
  const fog = new THREE.Color(lighting.fogColor || '#a8c9c9');
  const sunColor = new THREE.Color(lighting.sunColor || '#fff2d5');
  const sunDirection = lighting.sunDirection?.isVector3
    ? lighting.sunDirection.clone().normalize()
    : new THREE.Vector3(lighting.sunDirection?.x || 0, lighting.sunDirection?.y || 0, lighting.sunDirection?.z || 0).normalize();
  const color = new THREE.Color();
  const pixelColor = new THREE.Color();
  const daylight = clamp(Number(lighting.daylight) || 0, 0, 1);
  const sunVisible = daylight > 0.02 && sunDirection.y > 0.005;
  const diskCos = Math.cos(0.032);
  const haloCos = Math.cos(0.13);

  for (let y = 0; y < pixelHeight; y += 1) {
    const latitude = ((y + 0.5) / pixelHeight - 0.5) * Math.PI;
    if (latitude >= 0) {
      const horizonToMid = smoothstep(0, 0.42, latitude);
      color.copy(horizon).lerp(middle, horizonToMid);
      if (latitude > 0.42) color.copy(middle).lerp(top, smoothstep(0.42, Math.PI * 0.5, latitude));
    } else {
      color.copy(fog).multiplyScalar(0.46).lerp(horizon, smoothstep(-0.42, 0, latitude));
    }

    const cosLatitude = Math.cos(latitude);
    for (let x = 0; x < pixelWidth; x += 1) {
      const longitude = ((x + 0.5) / pixelWidth - 0.5) * Math.PI * 2;
      const index = (y * pixelWidth + x) * 4;
      pixelColor.copy(color);
      if (sunVisible) {
        const directionX = cosLatitude * Math.cos(longitude);
        const directionY = Math.sin(latitude);
        const directionZ = cosLatitude * Math.sin(longitude);
        const alignment = directionX * sunDirection.x + directionY * sunDirection.y + directionZ * sunDirection.z;
        const disk = smoothstep(diskCos, 0.9998, alignment);
        const halo = smoothstep(haloCos, diskCos, alignment) * 0.26;
        pixelColor.r += sunColor.r * (halo + disk * 1.1);
        pixelColor.g += sunColor.g * (halo + disk * 1.1);
        pixelColor.b += sunColor.b * (halo + disk * 1.1);
      }
      pixels[index] = Math.round(clamp(toSrgb(pixelColor.r), 0, 1) * 255);
      pixels[index + 1] = Math.round(clamp(toSrgb(pixelColor.g), 0, 1) * 255);
      pixels[index + 2] = Math.round(clamp(toSrgb(pixelColor.b), 0, 1) * 255);
      pixels[index + 3] = 255;
    }
  }
  return pixels;
}

export function createDynamicEnvironmentProbe(renderer, scene, { width = 256, height = 128, intensity = 0.28, onError = () => {} } = {}) {
  const initialEnvironment = scene.environment;
  const initialIntensity = scene.environmentIntensity;
  let generator = null;
  let source = null;
  try {
    generator = new THREE.PMREMGenerator(renderer);
    generator.compileEquirectangularShader();
    source = new THREE.DataTexture(new Uint8Array(width * height * 4), width, height, THREE.RGBAFormat);
    source.name = 'time-of-day environment source';
    source.mapping = THREE.EquirectangularReflectionMapping;
    source.colorSpace = THREE.SRGBColorSpace;
    source.minFilter = THREE.LinearFilter;
    source.magFilter = THREE.LinearFilter;
    source.generateMipmaps = false;
    source.flipY = false;
    source.needsUpdate = true;
  } catch (error) {
    source?.dispose();
    generator?.dispose();
    try { onError(error); } catch { /* an optional environment must not break world startup */ }
    return {
      update() { return false; },
      dispose() {},
      get lastUpdate() { return -Infinity; },
      get target() { return null; },
      get error() { return error; }
    };
  }
  let target = null;
  let lastUpdate = -Infinity;
  let lastWeatherPhase = '';
  let lastError = null;
  let disposed = false;

  return {
    update(lighting, { quality = 'balanced', elapsed = 0, force = false } = {}) {
      if (disposed || !lighting) return false;
      const now = Number.isFinite(elapsed) ? elapsed : 0;
      const weatherPhase = `${lighting.weather || 'clear'}:${lighting.phase || 'day'}`;
      const changedPhase = weatherPhase !== lastWeatherPhase;
      const due = !target || force || changedPhase || now - lastUpdate >= environmentRefreshSecondsForQuality(quality);
      if (!due) return false;

      try {
        source.image.data.set(buildEnvironmentPixels(lighting, width, height));
        source.needsUpdate = true;
        const nextTarget = generator.fromEquirectangular(source);
        const previousTarget = target;
        target = nextTarget;
        scene.environment = target.texture;
        scene.environmentIntensity = intensity;
        lastUpdate = now;
        lastWeatherPhase = weatherPhase;
        lastError = null;
        previousTarget?.dispose();
        return true;
      } catch (error) {
        lastUpdate = now;
        lastWeatherPhase = weatherPhase;
        if (!lastError) onError(error);
        lastError = error;
        return false;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (scene.environment === target?.texture) scene.environment = initialEnvironment;
      scene.environmentIntensity = initialIntensity;
      target?.dispose();
      source.dispose();
      generator.dispose();
      target = null;
    },
    get lastUpdate() { return lastUpdate; },
    get target() { return target; },
    get error() { return lastError; }
  };
}
