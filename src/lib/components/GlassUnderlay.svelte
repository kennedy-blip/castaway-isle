<script>
  import { onMount } from 'svelte';
  import fragmentSource from '../../shaders/glass_underlay.glsl?raw';
  import { gameState } from '#stores/game';
  import { theme } from '#stores/theme';
  import { glassTelemetry } from '#engines/glassUnderlay.js';

  let canvas;
  let fallback = false;
  let eco = false;
  let renderMode = 'WebGL2 telemetry underlay';
  let game = { vitals: { health: 100, food: 84, water: 91, energy: 88 }, weather: 'clear', clock: 6 };
  let activeTheme = 'obsidian';

  onMount(() => {
    let gl;
    let raf = 0;
    let program;
    let observer;
    let buffer;
    let gameUnsubscribe;
    let themeUnsubscribe;
    let start = performance.now();
    try {
      gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
      if (!gl) throw new Error('WebGL2 unavailable');
      const vertexSource = `#version 300 es
        precision highp float;
        in vec2 position;
        out vec2 vUv;
        void main(){ vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }
      `;
      const compile = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
        return shader;
      };
      const vertex = compile(gl.VERTEX_SHADER, vertexSource);
      const fragment = compile(gl.FRAGMENT_SHADER, `#version 300 es\n${fragmentSource}`);
      program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Shader link failed');
      gl.useProgram(program);
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
      const uniforms = Object.fromEntries(['uResolution', 'uTime', 'uHue', 'uFlow', 'uStress', 'uBrightness'].map((name) => [name, gl.getUniformLocation(program, name)]));
      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 1.2);
        const width = Math.max(1, Math.round(rect.width * ratio));
        const height = Math.max(1, Math.round(rect.height * ratio));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          gl.viewport(0, 0, width, height);
        }
      };
      observer = new ResizeObserver(resize);
      observer.observe(canvas);
      resize();
      const weatherWind = { clear: 3.2, trade: 6.8, squall: 14.5, storm: 25 };
      const frame = (now) => {
        if (eco) {
          raf = requestAnimationFrame(frame);
          return;
        }
        resize();
        const stress = 1 - ((game.vitals.health + game.vitals.food + game.vitals.water + game.vitals.energy) / 4) / 100;
        const telemetry = glassTelemetry({ wind: weatherWind[game.weather] || 3.2, stress, sunElevation: Math.max(0, Math.sin(((game.clock - 6) / 24) * Math.PI * 2)) });
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
        gl.uniform1f(uniforms.uTime, (now - start) / 1000);
        gl.uniform1f(uniforms.uHue, telemetry.hue);
        gl.uniform1f(uniforms.uFlow, telemetry.flow);
        gl.uniform1f(uniforms.uStress, telemetry.ripple);
        gl.uniform1f(uniforms.uBrightness, telemetry.brightness);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      gameUnsubscribe = gameState.subscribe((value) => { game = value; });
      themeUnsubscribe = theme.subscribe((value) => { activeTheme = value; eco = value === 'eco'; });
      renderMode = 'WebGL2 telemetry underlay';
    } catch (error) {
      console.warn('Glass underlay using the static matte fallback:', error);
      fallback = true;
      renderMode = 'Static matte fallback';
    }
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      gameUnsubscribe?.();
      themeUnsubscribe?.();
      if (gl && program) gl.deleteProgram(program);
      if (gl && buffer) gl.deleteBuffer(buffer);
    };
  });
</script>

<div class:eco class:fallback class="glass-underlay" aria-hidden="true" data-render-mode={renderMode}>
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .glass-underlay{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:.18;mix-blend-mode:screen;transition:opacity .25s}
  canvas{display:block;width:100%;height:100%}
  .glass-underlay.eco{opacity:.09;mix-blend-mode:soft-light;background:radial-gradient(ellipse at 20% 10%,rgba(125,188,161,.16),transparent 50%),linear-gradient(140deg,rgba(8,24,24,.05),rgba(74,120,102,.1))}
  .glass-underlay.eco canvas{display:none}
  .glass-underlay.fallback{opacity:.12;background:radial-gradient(ellipse at 30% 12%,rgba(121,202,170,.17),transparent 48%),radial-gradient(ellipse at 75% 80%,rgba(73,147,151,.12),transparent 45%)}
</style>
