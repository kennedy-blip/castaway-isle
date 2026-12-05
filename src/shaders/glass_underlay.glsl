precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uHue;
uniform float uFlow;
uniform float uStress;
uniform float uBrightness;
in vec2 vUv;
out vec4 outColor;

vec3 hsl2rgb(vec3 c) {
  vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  rgb = rgb * rgb * (3.0 - 2.0 * rgb);
  return c.z + c.y * (rgb - 0.5) * (1.0 - abs(2.0 * c.z - 1.0));
}
void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float time = uTime * (0.12 + uFlow * 0.24);
  float ripple = sin(length(p) * (10.0 + uStress * 8.0) - time * 2.0) * 0.5 + 0.5;
  float current = sin(p.x * 4.0 + sin(p.y * 5.0 + time) + time) * cos(p.y * 5.0 - time * 0.8);
  float edge = 1.0 - smoothstep(0.05, 0.9, length(p));
  float light = (0.1 + 0.16 * ripple + 0.12 * abs(current)) * edge * uBrightness;
  vec3 color = hsl2rgb(vec3(uHue / 360.0 + current * 0.018, 0.42, 0.18 + light));
  outColor = vec4(color, 0.28 * edge);
}
