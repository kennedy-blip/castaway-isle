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

export function bloomLevelsForQuality(quality = 'balanced') {
  if (quality === 'high') return 3;
  if (quality === 'eco') return 0;
  return 2;
}

export function multisampleSamplesForQuality(quality = 'balanced', maxSamples = 0) {
  const requested = quality === 'high' ? 4 : quality === 'eco' ? 0 : 2;
  const supported = Math.max(0, Math.floor(Number(maxSamples) || 0));
  return Math.min(requested, supported);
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

function makeFullscreenVertexShader() {
  return `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;
}

function createBloomDownsampleMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: null },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uThreshold: { value: 0.72 },
      uSoftKnee: { value: 0.22 },
      uExtract: { value: 0 }
    },
    vertexShader: makeFullscreenVertexShader(),
    fragmentShader: `
      uniform sampler2D tInput;
      uniform vec2 uTexel;
      uniform float uThreshold;
      uniform float uSoftKnee;
      uniform float uExtract;
      varying vec2 vUv;

      void main() {
        vec2 stepSize = uTexel * 1.25;
        vec3 color = texture2D(tInput, vUv).rgb * 0.20;
        color += texture2D(tInput, vUv + vec2(stepSize.x, 0.0)).rgb * 0.12;
        color += texture2D(tInput, vUv - vec2(stepSize.x, 0.0)).rgb * 0.12;
        color += texture2D(tInput, vUv + vec2(0.0, stepSize.y)).rgb * 0.12;
        color += texture2D(tInput, vUv - vec2(0.0, stepSize.y)).rgb * 0.12;
        color += texture2D(tInput, vUv + stepSize).rgb * 0.08;
        color += texture2D(tInput, vUv - stepSize).rgb * 0.08;
        color += texture2D(tInput, vUv + vec2(stepSize.x, -stepSize.y)).rgb * 0.08;
        color += texture2D(tInput, vUv + vec2(-stepSize.x, stepSize.y)).rgb * 0.08;

        if (uExtract > 0.5) {
          float brightness = max(max(color.r, color.g), color.b);
          float soft = clamp((brightness - uThreshold + uSoftKnee) / (2.0 * uSoftKnee), 0.0, 1.0);
          soft = soft * soft * uSoftKnee;
          float contribution = max(brightness - uThreshold, soft) / max(brightness, 0.0001);
          color *= contribution;
        }
        gl_FragColor = vec4(color, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });
}

export function createPostProcessor(renderer, { bloomLayer = 1, quality = 'balanced' } = {}) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false,
    samples: multisampleSamplesForQuality(quality, renderer.capabilities?.maxSamples ?? 0)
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
  const bloomPyramid = [0.25, 0.125, 0.0625].map((scale) => {
    const renderTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      stencilBuffer: false
    });
    renderTarget.texture.colorSpace = THREE.LinearSRGBColorSpace;
    return { scale, target: renderTarget };
  });

  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture },
      tBloomQuarter: { value: bloomPyramid[0].target.texture },
      tBloomEighth: { value: bloomPyramid[1].target.texture },
      tBloomSixteenth: { value: bloomPyramid[2].target.texture },
      tDepth: { value: target.depthTexture },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uBloomStrength: { value: 0.18 },
      uBloomLevels: { value: bloomLevelsForQuality(quality) },
      uOutlineStrength: { value: 0.18 },
      uWarmth: { value: 0 },
      uCoolness: { value: 0 },
      uSaturation: { value: 1 },
      uNightGrade: { value: 0 },
      uMotionBlur: { value: 0 },
      uMotionVector: { value: new THREE.Vector2(0, 0) }
    },
    vertexShader: makeFullscreenVertexShader(),
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform sampler2D tBloomQuarter;
      uniform sampler2D tBloomEighth;
      uniform sampler2D tBloomSixteenth;
      uniform sampler2D tDepth;
      uniform vec2 uResolution;
      uniform float uBloomStrength;
      uniform float uBloomLevels;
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
        if (uBloomStrength > 0.0 && uBloomLevels > 0.5) {
          bloom = texture2D(tBloomQuarter, vUv).rgb;
          if (uBloomLevels > 1.5) bloom = bloom * 0.68 + texture2D(tBloomEighth, vUv).rgb * 0.32;
          if (uBloomLevels > 2.5) bloom = bloom * 0.80 + texture2D(tBloomSixteenth, vUv).rgb * 0.20;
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
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: true
  });

  const bloomMaterial = createBloomDownsampleMaterial();
  const fullscreenGeometry = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(fullscreenGeometry, material);
  const scene = new THREE.Scene();
  scene.add(quad);
  const bloomQuad = new THREE.Mesh(fullscreenGeometry, bloomMaterial);
  const bloomScene = new THREE.Scene();
  bloomScene.add(bloomQuad);
  const camera = new THREE.Camera();
  let width = 1;
  let height = 1;
  let pixelWidth = 1;
  let pixelHeight = 1;
  let currentQuality = quality;
  let currentSamples = target.samples;
  let pixelRatioScale = 1;
  const blackBackground = new THREE.Color(0x000000);

  function resizeTargets() {
    pixelWidth = Math.max(1, Math.round(width * pixelRatioScale));
    pixelHeight = Math.max(1, Math.round(height * pixelRatioScale));
    target.setSize(pixelWidth, pixelHeight);
    const levels = bloomLevelsForQuality(currentQuality);
    const bloomWidth = levels > 0 ? Math.max(1, Math.round(pixelWidth * 0.5)) : 1;
    const bloomHeight = levels > 0 ? Math.max(1, Math.round(pixelHeight * 0.5)) : 1;
    bloomTarget.setSize(bloomWidth, bloomHeight);
    for (let index = 0; index < bloomPyramid.length; index += 1) {
      const level = bloomPyramid[index];
      const active = index < levels;
      level.target.setSize(
        active ? Math.max(1, Math.round(pixelWidth * level.scale)) : 1,
        active ? Math.max(1, Math.round(pixelHeight * level.scale)) : 1
      );
    }
    material.uniforms.uResolution.value.set(pixelWidth, pixelHeight);
  }

  function setQuality(nextQuality = 'balanced') {
    if (!['high', 'balanced', 'eco'].includes(nextQuality)) nextQuality = 'balanced';
    const nextSamples = multisampleSamplesForQuality(nextQuality, renderer.capabilities?.maxSamples ?? 0);
    if (target.samples !== nextSamples) {
      target.dispose();
      target.samples = nextSamples;
    }
    currentSamples = nextSamples;
    currentQuality = nextQuality;
    material.uniforms.uBloomLevels.value = bloomLevelsForQuality(nextQuality);
    resizeTargets();
    return { quality: currentQuality, samples: currentSamples, bloomLevels: bloomLevelsForQuality(currentQuality) };
  }

  return {
    setQuality,
    setSize(nextWidth, nextHeight, scale = 1) {
      width = Math.max(1, Math.round(nextWidth));
      height = Math.max(1, Math.round(nextHeight));
      pixelRatioScale = Math.max(0.1, Number(scale) || 1);
      resizeTargets();
    },
    render(worldScene, worldCamera, lighting = {}, theme = 'obsidian', quality = currentQuality, motion = {}) {
      if (quality !== currentQuality) setQuality(quality);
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

      const levelCount = bloomLevelsForQuality(quality);
      if (uniforms.uBloomStrength.value > 0 && levelCount > 0) {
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

        let previousTarget = bloomTarget;
        try {
          for (let index = 0; index < levelCount; index += 1) {
            const level = bloomPyramid[index];
            bloomMaterial.uniforms.tInput.value = previousTarget.texture;
            bloomMaterial.uniforms.uTexel.value.set(1 / previousTarget.width, 1 / previousTarget.height);
            bloomMaterial.uniforms.uExtract.value = index === 0 ? 1 : 0;
            renderer.setRenderTarget(level.target);
            renderer.clear(true, false, false);
            renderer.render(bloomScene, camera);
            previousTarget = level.target;
          }
        } finally {
          renderer.setRenderTarget(null);
        }
      }

      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      target.dispose();
      bloomTarget.dispose();
      for (const level of bloomPyramid) level.target.dispose();
      material.dispose();
      bloomMaterial.dispose();
      fullscreenGeometry.dispose();
    },
    get size() { return { width, height, pixelWidth, pixelHeight }; },
    get bloomTargetSizes() {
      return {
        scene: { width: bloomTarget.width, height: bloomTarget.height },
        pyramid: bloomPyramid.map(({ target: levelTarget }) => ({ width: levelTarget.width, height: levelTarget.height }))
      };
    },
    get quality() { return { quality: currentQuality, samples: currentSamples, bloomLevels: bloomLevelsForQuality(currentQuality) }; },
    get motion() {
      return {
        strength: material.uniforms.uMotionBlur.value,
        vector: { x: material.uniforms.uMotionVector.value.x, y: material.uniforms.uMotionVector.value.y }
      };
    }
  };
}
