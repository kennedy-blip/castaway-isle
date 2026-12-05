##VERTEX
precision highp float;

in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform float uWaveScale;
uniform float uSeaLevel;
uniform vec4 uWaveBase[6];
uniform float uWavePhase[6];
out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vViewDir;
out float vFoam;
out float vShore;
out float vDepth;

const float PI = 3.141592653589793;
const float GRAVITY = 9.81;
const float STEEPNESS = 0.62;
const float WAVE_COUNT = 6.0;

float tanhApprox(float value) {
  float exponential = exp(-2.0 * abs(value));
  return sign(value) * (1.0 - exponential) / (1.0 + exponential);
}

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 p = world.xyz;
  float depth = max(0.8, 3.0 + max(0.0, (length(p.xz) - 242.0) * 0.34));
  float crestScale = 1.0 + 0.3 * exp(-depth * 0.12);
  vec3 tangentX = vec3(1.0, 0.0, 0.0);
  vec3 tangentZ = vec3(0.0, 0.0, 1.0);
  float foamJacobian = 1.0;
  for (int i = 0; i < 6; i++) {
    vec4 base = uWaveBase[i];
    float amplitude = base.x * uWaveScale * crestScale;
    float k = base.y;
    vec2 direction = normalize(base.zw);
    float omega = sqrt(GRAVITY * k * tanhApprox(k * depth));
    float q = min(0.72, STEEPNESS / max(1.0, k * amplitude * WAVE_COUNT));
    float phase = k * dot(direction, p.xz) - omega * uTime + uWavePhase[i];
    float s = sin(phase);
    float c = cos(phase);
    p.xz += q * amplitude * direction * c;
    p.y += amplitude * s;
    float akSin = amplitude * k * s;
    float akCos = amplitude * k * c;
    tangentX += vec3(-q * akSin * direction.x * direction.x, akCos * direction.x, -q * akSin * direction.x * direction.y);
    tangentZ += vec3(-q * akSin * direction.x * direction.y, akCos * direction.y, -q * akSin * direction.y * direction.y);
    foamJacobian *= (1.0 - q * k * amplitude * direction.x * direction.x * s) * (1.0 - q * k * amplitude * direction.y * direction.y * s);
  }
  vec3 n = normalize(cross(tangentZ, tangentX));
  vec3 displacement = p - world.xyz;
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0) + modelViewMatrix * vec4(displacement, 0.0);
  vWorldPos = p;
  vNormal = normalize(mat3(modelMatrix) * n);
  vViewDir = -viewPosition.xyz;
  vFoam = clamp((0.23 - foamJacobian) * 3.8, 0.0, 1.0);
  float radial = length(p.xz);
  vShore = 1.0 - smoothstep(244.0, 270.0, radial);
  vDepth = depth;
  gl_Position = projectionMatrix * viewPosition;
}

##FRAGMENT
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vViewDir;
in float vFoam;
in float vShore;
in float vDepth;
uniform vec3 uCameraPosition;
uniform vec3 uSunDirection;
uniform vec3 uWaterColor;
uniform vec3 uShallowColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uDaylight;
uniform float uTime;
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float caustic(vec2 p) {
  p *= 0.105;
  float t = uTime * 0.13;
  vec2 a = p + vec2(sin(p.y * 1.8 + t), cos(p.x * 1.4 - t));
  vec2 b = p * 1.31 + vec2(cos(p.x * 1.9 - t), sin(p.y * 1.5 + t));
  float v = sin(a.x * 3.1 + a.y * 2.7) * cos(b.x * 2.5 - b.y * 3.3);
  return smoothstep(0.28, 0.98, v * 0.5 + 0.5);
}
vec3 aces(vec3 color) {
  const float a = 2.51; const float b = 0.03; const float c = 2.43; const float d = 0.59; const float e = 0.14;
  return clamp((color * (a * color + b)) / (color * (c * color + d) + e), 0.0, 1.0);
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(uCameraPosition - vWorldPos);
  vec3 sunDir = normalize(uSunDirection);
  float ndv = max(dot(n, viewDir), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  float shallow = clamp(vShore * 0.72 + exp(-vDepth * 0.045) * 0.25, 0.0, 0.88);
  vec3 deepColor = uWaterColor * exp(-vDepth * vec3(0.008, 0.013, 0.024));
  vec3 waterColor = mix(deepColor, uShallowColor, shallow);
  vec3 reflectedSky = mix(vec3(0.025, 0.09, 0.12), vec3(0.42, 0.68, 0.72), clamp(sunDir.y * 0.74 + 0.22, 0.0, 1.0));
  vec3 reflection = mix(reflectedSky, vec3(1.0, 0.78, 0.54), pow(max(dot(reflect(-sunDir, n), viewDir), 0.0), 160.0) * 0.95);
  float glint = pow(max(dot(reflect(-sunDir, n), viewDir), 0.0), 86.0) * (0.36 + uDaylight * 1.5);
  float subsurface = pow(max(dot(-sunDir, viewDir), 0.0), 2.0) * (1.0 - n.y) * 0.22;
  float causticLight = caustic(vWorldPos.xz) * shallow * 0.11;
  vec3 color = mix(waterColor, reflection, fresnel * 0.82);
  color += vec3(1.0, 0.73, 0.46) * glint;
  color += vec3(0.1, 0.67, 0.57) * (subsurface + causticLight);
  float foam = max(vFoam, vShore * smoothstep(0.78, 0.98, hash(floor(vWorldPos.xz * 0.28 + uTime * 0.1))));
  color = mix(color, vec3(0.78, 0.89, 0.84), foam * 0.83);
  color *= 0.48 + uDaylight * 0.62;
  float fogDistance = distance(uCameraPosition, vWorldPos);
  float heightFalloff = exp(-max(vWorldPos.y - 0.7, 0.0) * 0.018);
  float fogDensityScale = 0.6 + heightFalloff * 1.25;
  float distanceFog = 1.0 - exp(-uFogDensity * uFogDensity * fogDistance * fogDistance * fogDensityScale);
  color = mix(color, uFogColor, clamp(distanceFog, 0.0, 0.92));
  color = aces(color);
  color = pow(color, vec3(1.0 / 2.2));
  outColor = vec4(color, 0.97);
}
