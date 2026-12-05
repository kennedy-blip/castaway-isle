import * as THREE from 'three';

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export function renderScaleForQuality(quality = 'balanced') {
  const scale = { high: 1, balanced: 0.85, eco: 0.68 };
  return scale[quality] || scale.balanced;
}

export function postEffectScaleForQuality(quality = 'balanced') {
  if (quality === 'high') return 1;
  if (quality === 'eco') return 0;
  return 0.82;
}

export function createQualityGovernor({ onChange = () => {}, quality = 'balanced' } = {}) {
  let overBudgetFor = 0;
  let underBudgetFor = 0;
  let level = quality === 'eco' ? 2 : quality === 'high' ? 0 : 1;
  const levels = ['high', 'balanced', 'eco'];
  return {
    sample(frameTime, dt = 1 / 60) {
      const elapsed = Number.isFinite(dt) ? Math.max(0, Math.min(2, dt)) : 0;
      if (frameTime > 18) { overBudgetFor += elapsed; underBudgetFor = 0; }
      else if (frameTime < 13) { underBudgetFor += elapsed; overBudgetFor = 0; }
      else { overBudgetFor = Math.max(0, overBudgetFor - elapsed); underBudgetFor = 0; }
      if (overBudgetFor >= 2 && level < 2) {
        level += 1;
        overBudgetFor = 0;
        onChange({ quality: levels[level], reason: 'sustained frame time over 18 ms' });
      } else if (underBudgetFor > 20 && level > 0) {
        level -= 1;
        underBudgetFor = 0;
        onChange({ quality: levels[level], reason: 'performance headroom restored' });
      }
      return levels[level];
    },
    get quality() { return levels[level]; }
  };
}

export function createPostProcessor(renderer, { bloomLayer = 1 } = {}) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false
  });
  target.texture.colorSpace = THREE.LinearSRGBColorSpace;
  target.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  target.depthTexture.format = THREE.DepthFormat;
  target.depthTexture.minFilter = THREE.NearestFilter;
  target.depthTexture.magFilter = THREE.NearestFilter;

  const bloomTarget = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    stencilBuffer: false
  });
  bloomTarget.texture.colorSpace = THREE.LinearSRGBColorSpace;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture },
      tBloom: { value: bloomTarget.texture },
      tDepth: { value: target.depthTexture },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uBloomTexel: { value: new THREE.Vector2(1, 1) },
      uBloomStrength: { value: 0.18 },
      uOutlineStrength: { value: 0.18 },
      uWarmth: { value: 0 },
      uCoolness: { value: 0 },
      uSaturation: { value: 1 },
      uNightGrade: { value: 0 },
      uMotionBlur: { value: 0 },
      uMotionVector: { value: new THREE.Vector2(0, 0) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform sampler2D tBloom;
      uniform sampler2D tDepth;
      uniform vec2 uResolution;
      uniform vec2 uBloomTexel;
      uniform float uBloomStrength;
      uniform float uOutlineStrength;
      uniform float uWarmth;
      uniform float uCoolness;
      uniform float uSaturation;
      uniform float uNightGrade;
      uniform float uMotionBlur;
      uniform vec2 uMotionVector;
      varying vec2 vUv;

      void main() {
        vec3 bloom = vec3(0.0);
        if (uBloomStrength > 0.0) {
          vec2 bloomStep = uBloomTexel * 1.35;
          bloom = texture2D(tBloom, vUv).rgb * 0.20;
          bloom += texture2D(tBloom, vUv + vec2(bloomStep.x, 0.0)).rgb * 0.12;
          bloom += texture2D(tBloom, vUv - vec2(bloomStep.x, 0.0)).rgb * 0.12;
          bloom += texture2D(tBloom, vUv + vec2(0.0, bloomStep.y)).rgb * 0.12;
          bloom += texture2D(tBloom, vUv - vec2(0.0, bloomStep.y)).rgb * 0.12;
          bloom += texture2D(tBloom, vUv + bloomStep).rgb * 0.08;
          bloom += texture2D(tBloom, vUv - bloomStep).rgb * 0.08;
          bloom += texture2D(tBloom, vUv + vec2(bloomStep.x, -bloomStep.y)).rgb * 0.08;
          bloom += texture2D(tBloom, vUv + vec2(-bloomStep.x, bloomStep.y)).rgb * 0.08;
        }

        vec3 sharp = texture2D(tDiffuse, vUv).rgb;
        vec3 motion = sharp;
        if (uMotionBlur > 0.001) {
          vec2 blurStep = uMotionVector * uMotionBlur * 0.55;
          motion = sharp * 0.2;
          motion += texture2D(tDiffuse, vUv - blurStep * 2.0).rgb * 0.2;
          motion += texture2D(tDiffuse, vUv - blurStep).rgb * 0.2;
          motion += texture2D(tDiffuse, vUv + blurStep).rgb * 0.2;
          motion += texture2D(tDiffuse, vUv + blurStep * 2.0).rgb * 0.2;
        }
        vec3 source = mix(sharp, motion, clamp(uMotionBlur, 0.0, 0.85)) + bloom * uBloomStrength;
        float luminance = dot(source, vec3(0.2126, 0.7152, 0.0722));
        vec3 color = mix(vec3(luminance), source, uSaturation);
        color *= vec3(1.0 + uWarmth * 0.085 - uCoolness * 0.07,
                      1.0 + uWarmth * 0.012 + uCoolness * 0.005,
                      1.0 - uWarmth * 0.075 + uCoolness * 0.10);

        float outline = 0.0;
        if (uOutlineStrength > 0.0) {
          vec2 texel = 1.0 / uResolution;
          float depth = texture2D(tDepth, vUv).r;
          float depthEdge = max(
            max(abs(depth - texture2D(tDepth, vUv + vec2(texel.x, 0.0)).r), abs(depth - texture2D(tDepth, vUv - vec2(texel.x, 0.0)).r)),
            max(abs(depth - texture2D(tDepth, vUv + vec2(0.0, texel.y)).r), abs(depth - texture2D(tDepth, vUv - vec2(0.0, texel.y)).r))
          );
          outline = smoothstep(0.00045, 0.0038, depthEdge) * uOutlineStrength;
        }
        color = mix(color, color * 0.54, clamp(outline, 0.0, 0.48));

        vec3 amber = color * vec3(1.08, 0.76, 0.48) + vec3(0.018, 0.006, 0.0);
        color = mix(color, amber, uNightGrade);
        gl_FragColor = vec4(color, texture2D(tDiffuse, vUv).a);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.Camera();
  let width = 1;
  let height = 1;
  let pixelWidth = 1;
  let pixelHeight = 1;
  const blackBackground = new THREE.Color(0x000000);

  return {
    setSize(nextWidth, nextHeight, scale = 1) {
      width = Math.max(1, Math.round(nextWidth));
      height = Math.max(1, Math.round(nextHeight));
      pixelWidth = Math.max(1, Math.round(width * scale));
      pixelHeight = Math.max(1, Math.round(height * scale));
      target.setSize(pixelWidth, pixelHeight);
      bloomTarget.setSize(Math.max(1, Math.round(pixelWidth * 0.5)), Math.max(1, Math.round(pixelHeight * 0.5)));
      material.uniforms.uResolution.value.set(pixelWidth, pixelHeight);
      material.uniforms.uBloomTexel.value.set(1 / bloomTarget.width, 1 / bloomTarget.height);
    },
    render(worldScene, worldCamera, lighting = {}, theme = 'obsidian', quality = 'balanced', motion = {}) {
      const uniforms = material.uniforms;
      const motionVector = motion.vector || {};
      uniforms.uMotionBlur.value = clamp(Number(motion.strength) || 0, 0, 0.85);
      uniforms.uMotionVector.value.set(
        clamp(Number(motionVector.x) || 0, -0.05, 0.05),
        clamp(Number(motionVector.y) || 0, -0.05, 0.05)
      );
      uniforms.uNightGrade.value = theme === 'nightwatch' ? 1 : 0;
      uniforms.uWarmth.value = lighting.warmth ?? 0;
      uniforms.uCoolness.value = lighting.coolness ?? 0;
      uniforms.uSaturation.value = lighting.saturation ?? 1;
      const qualityScale = postEffectScaleForQuality(quality);
      uniforms.uOutlineStrength.value = (lighting.outlineStrength ?? 0.18) * qualityScale;
      uniforms.uBloomStrength.value = (lighting.bloomStrength ?? 0.18) * qualityScale;

      const originalBackground = worldScene.background;
      const originalLayerMask = worldCamera.layers.mask;
      renderer.setRenderTarget(target);
      renderer.clear(true, true, true);
      renderer.render(worldScene, worldCamera);

      if (uniforms.uBloomStrength.value > 0) {
        try {
          worldScene.background = blackBackground;
          worldCamera.layers.set(bloomLayer);
          renderer.setRenderTarget(bloomTarget);
          renderer.clear(true, true, true);
          renderer.render(worldScene, worldCamera);
        } finally {
          worldScene.background = originalBackground;
          worldCamera.layers.mask = originalLayerMask;
          renderer.setRenderTarget(null);
        }
      }

      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      target.dispose();
      bloomTarget.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
    get size() { return { width, height, pixelWidth, pixelHeight }; },
    get motion() {
      return {
        strength: material.uniforms.uMotionBlur.value,
        vector: { x: material.uniforms.uMotionVector.value.x, y: material.uniforms.uMotionVector.value.y }
      };
    }
  };
}
