// Custom GLSL shaders for asymmetric biological membrane, internal filaments, and micro-particles.

export const noiseGLSL = /* glsl */ `
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}

float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

export const membraneVertexShader = /* glsl */ `
uniform float uTime;
uniform float uLayer;
uniform float uScale;
uniform float uTurbulence;
uniform float uOutwardWave;
uniform float uLow;
uniform float uMid;
uniform float uHigh;

varying vec3 vNormal;
varying vec3 vViewPos;
varying float vNoise;
varying float vRipple;

${noiseGLSL}

vec3 displace(vec3 p) {
  vec3 dir = normalize(p);
  // Asymmetric multi-lobe organic silhouette (explicitly non-spherical)
  float asym = 0.16 * sin(dir.x * 2.1 + dir.y * 1.4 + uTime * 0.25)
             + 0.13 * cos(dir.z * 2.6 - dir.x * 1.8 - uTime * 0.18)
             + 0.09 * sin(dir.y * 3.4 - dir.z * 2.2);
  vec3 stretch = vec3(1.16, 0.91, 1.04);
  float n1 = snoise(dir * (1.45 + uLayer * 0.4) + vec3(uTime * 0.18, -uTime * 0.14, uTime * 0.11));
  float n2 = snoise(dir * 3.1 - vec3(uTime * 0.35)) * (0.35 + uMid * 0.55);
  float wave = sin(dir.y * 7.0 - uTime * 4.4) * uOutwardWave * 0.055;
  float ripple = sin((dir.x + dir.z) * 10.0 + uTime * 6.5) * uHigh * 0.04;
  float disp = 1.0 + asym + (n1 * 0.22 + n2 * 0.09) * (0.7 + uTurbulence) + wave + ripple + uLow * 0.08;
  return dir * stretch * disp * uScale;
}

void main() {
  vec3 pos = displace(position);
  float eps = 0.025;
  vec3 t1 = normalize(cross(normal, abs(normal.y) < 0.9 ? vec3(0.0,1.0,0.0) : vec3(1.0,0.0,0.0)));
  vec3 t2 = normalize(cross(normal, t1));
  vec3 p1 = displace(normalize(position + t1 * eps));
  vec3 p2 = displace(normalize(position + t2 * eps));
  vec3 calcNorm = normalize(cross(p1 - pos, p2 - pos));
  if (dot(calcNorm, pos) < 0.0) calcNorm = -calcNorm;

  vNoise = snoise(normalize(position) * 2.2 + vec3(uTime * 0.2));
  vRipple = uOutwardWave * (0.5 + 0.5 * sin(length(pos) * 8.0 - uTime * 5.0));
  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * calcNorm);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const membraneFragmentShader = /* glsl */ `
uniform float uLayer;
uniform float uAmber;
uniform float uFilamentEnergy;
uniform float uIsLight;

varying vec3 vNormal;
varying vec3 vViewPos;
varying float vNoise;
varying float vRipple;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.35);

  vec3 iceBlue = vec3(0.569, 0.851, 0.949); // #91D9F2
  vec3 cyan    = vec3(0.294, 0.745, 0.816); // #4BBED0
  vec3 deep    = mix(vec3(0.045, 0.082, 0.115), vec3(0.11, 0.24, 0.30), uIsLight);
  vec3 amber   = vec3(0.851, 0.651, 0.353); // #D9A65A

  float subsurface = 0.5 + 0.5 * vNoise;
  vec3 baseCol = mix(deep, cyan, subsurface * 0.45 + uFilamentEnergy * 0.25);
  vec3 rimCol  = mix(cyan, iceBlue, fresnel);
  vec3 color   = mix(baseCol, rimCol, fresnel * 0.88) + iceBlue * vRipple * 0.22;
  color = mix(color, amber, clamp(uAmber * (0.35 + fresnel * 0.65), 0.0, 0.85));

  float alpha = mix(0.14, 0.78, fresnel);
  alpha *= (1.0 - uLayer * 0.32);
  gl_FragColor = vec4(color, clamp(alpha, 0.08, 0.86));
}
`;

export const filamentVertexShader = /* glsl */ `
uniform float uTime;
uniform float uScale;
uniform float uHigh;

attribute float aProgress;
attribute float aSeed;

varying float vProgress;
varying float vSeed;

void main() {
  vProgress = aProgress;
  vSeed = aSeed;
  vec3 p = position * uScale;
  float jitter = sin(uTime * 16.0 + aSeed * 19.0) * uHigh * 0.032 * aProgress;
  p += normalize(p + vec3(0.001)) * jitter;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const filamentFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uPulseSpeed;
uniform float uFilamentEnergy;
uniform float uAmber;

varying float vProgress;
varying float vSeed;

void main() {
  vec3 iceBlue = vec3(0.569, 0.851, 0.949);
  vec3 cyan    = vec3(0.294, 0.745, 0.816);
  vec3 amber   = vec3(0.851, 0.651, 0.353);

  float wave = fract(vProgress * 1.4 - uTime * uPulseSpeed + vSeed);
  float pulse = smoothstep(0.0, 0.16, wave) * smoothstep(0.45, 0.16, wave);
  vec3 col = mix(cyan * 0.65, iceBlue, pulse);
  col = mix(col, amber, uAmber * 0.8);

  float alpha = (0.18 + pulse * 0.75) * clamp(uFilamentEnergy, 0.2, 1.25);
  gl_FragColor = vec4(col, clamp(alpha, 0.08, 0.95));
}
`;

export const particleVertexShader = /* glsl */ `
uniform float uTime;
uniform float uScale;
uniform float uTurbulence;

attribute float aPhase;
varying float vAlpha;

void main() {
  float a = uTime * 0.35 + aPhase;
  vec3 offset = vec3(sin(a), cos(a * 0.83), sin(a * 1.17)) * (0.04 + uTurbulence * 0.05);
  vec3 p = position * uScale + offset;
  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(18.0 / -mvPos.z, 1.5, 4.5);
  vAlpha = 0.25 + 0.45 * (0.5 + 0.5 * sin(uTime * 1.4 + aPhase * 5.0));
  gl_Position = projectionMatrix * mvPos;
}
`;

export const particleFragmentShader = /* glsl */ `
uniform float uAmber;
varying float vAlpha;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.05, d);
  vec3 iceBlue = vec3(0.569, 0.851, 0.949);
  vec3 amber   = vec3(0.851, 0.651, 0.353);
  vec3 col = mix(iceBlue, amber, uAmber * 0.7);
  gl_FragColor = vec4(col, soft * vAlpha);
}
`;
