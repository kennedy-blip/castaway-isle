import * as THREE from 'three';

export function renderScaleForQuality(quality = 'balanced') {
  const scale = { high: 1, balanced: 0.85, eco: 0.68 };
  return scale[quality] || scale.balanced;
}

export function createQualityGovernor({ onChange = () => {}, quality = 'balanced' } = {}) {
  let overBudgetFor = 0;
  let underBudgetFor = 0;
  let level = quality === 'eco' ? 2 : quality === 'high' ? 0 : 1;
  const levels = ['high', 'balanced', 'eco'];
  return {
    sample(frameTime, dt = 1 / 60) {
      if (frameTime > 18) { overBudgetFor += dt; underBudgetFor = 0; }
      else if (frameTime < 13) { underBudgetFor += dt; overBudgetFor = 0; }
      else { overBudgetFor = Math.max(0, overBudgetFor - dt); underBudgetFor = 0; }
      if (overBudgetFor > 2 && level < 2) {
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

export function createPostProcessor(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false
  });
  target.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture },
      uNightGrade: { value: 0 }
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
      uniform float uNightGrade;
      varying vec2 vUv;
      void main() {
        vec4 source = texture2D(tDiffuse, vUv);
        float luminance = dot(source.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 amber = luminance * vec3(1.0, 0.25, 0.035);
        vec3 color = mix(source.rgb, amber, uNightGrade);
        gl_FragColor = vec4(color, source.a);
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
  return {
    setSize(nextWidth, nextHeight, scale = 1) {
      width = Math.max(1, Math.round(nextWidth * scale));
      height = Math.max(1, Math.round(nextHeight * scale));
      target.setSize(width, height);
    },
    render(worldScene, worldCamera, theme = 'obsidian') {
      material.uniforms.uNightGrade.value = theme === 'nightwatch' ? 1 : 0;
      renderer.setRenderTarget(target);
      renderer.render(worldScene, worldCamera);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
    get size() { return { width, height }; }
  };
}
