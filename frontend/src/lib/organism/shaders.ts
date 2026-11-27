// Custom GLSL shaders for open fluid membrane sheets and tapered branching tubes.

export const swayHelperGLSL = /* glsl */ `
vec3 organicMotion(vec3 p, float branchId, float freqBand, float uTime, float uSway, float uRipple, float uExpand, float uContraction, float uLow, float uMid, float uHigh) {
  float bPhase = branchId * 1.731;
  float freqDrive = freqBand < 0.5 ? uLow : (freqBand < 1.5 ? uMid : uHigh);
  vec3 sway = vec3(
    sin(uTime * 0.48 + bPhase + p.y * 1.4),
    cos(uTime * 0.41 + bPhase * 0.8 + p.x * 1.1),
    sin(uTime * 0.37 - bPhase + p.z * 1.6)
  ) * (0.045 * uSway);

  float wave = sin(p.x * 4.2 - uTime * 3.4 + bPhase) * (0.028 * uRipple + 0.045 * freqDrive);
  float localVib = sin(uTime * 22.0 + p.x * 14.0 + bPhase) * uHigh * 0.018 * step(1.5, freqBand);
  vec3 dir = normalize(p + vec3(0.001, 0.001, 0.001));
  return p + sway + vec3(0.0, wave, wave * 0.6) + dir * (localVib + uExpand * 0.08 - uContraction * 0.14);
}
`;

export const sheetVertexShader = /* glsl */ `
uniform float uTime;
uniform float uSway;
uniform float uRipple;
uniform float uExpand;
uniform float uContraction;
uniform float uLow;
uniform float uMid;
uniform float uHigh;

attribute float aBranchId;
attribute float aFreqBand;

varying vec3 vNormal;
varying vec3 vViewPos;
varying vec2 vUv;
varying float vWorldX;

${swayHelperGLSL}

void main() {
  vUv = uv;
  vec3 p = organicMotion(position, aBranchId, aFreqBand, uTime, uSway, uRipple, uExpand, uContraction, uLow, uMid, uHigh);
  float fold = sin(uv.x * 14.0 - uTime * 2.1 + aBranchId) * 0.022 * (0.5 + uRipple);
  p += normal * fold;
  vWorldX = p.x;

  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const sheetFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uWaveFront;
uniform float uAmber;
uniform float uIsLight;

varying vec3 vNormal;
varying vec3 vViewPos;
varying vec2 vUv;
varying float vWorldX;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.05);

  vec3 H = normalize(V + normalize(vec3(0.4, 0.7, 0.55)));
  float spec = pow(max(abs(dot(N, H)), 0.0), 36.0) * 0.42;

  vec3 iceBlue = vec3(0.569, 0.851, 0.949); // #91D9F2
  vec3 cyan    = vec3(0.294, 0.745, 0.816); // #4BBED0
  vec3 deep    = mix(vec3(0.055, 0.115, 0.155), vec3(0.10, 0.28, 0.34), uIsLight);
  vec3 amber   = vec3(0.851, 0.651, 0.353); // #D9A65A

  float film = 0.5 + 0.5 * sin(ndotv * 7.0 + vUv.x * 5.0 - uTime * 0.7);
  vec3 irid = mix(cyan, iceBlue, film);

  float wavePulse = exp(-pow((abs(vWorldX) * 0.55 - uWaveFront) * 3.2, 2.0)) * 0.45;
  vec3 col = mix(deep, irid, 0.32 + fresnel * 0.68) + iceBlue * (spec + wavePulse);
  col = mix(col, amber, clamp(uAmber * (0.4 + fresnel * 0.55), 0.0, 0.85));

  float edgeV = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
  float edgeU = smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
  float depthFade = clamp(1.0 - length(vViewPos) * 0.12, 0.25, 1.0);
  float alpha = mix(0.06, 0.54, fresnel) * edgeV * edgeU * depthFade + spec * 0.35;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
}
`;

export const tubeVertexShader = /* glsl */ `
uniform float uTime;
uniform float uSway;
uniform float uRipple;
uniform float uExpand;
uniform float uContraction;
uniform float uLow;
uniform float uMid;
uniform float uHigh;

attribute float aProgress;
attribute float aBranchId;
attribute float aFreqBand;
attribute float aEmerge;

varying vec3 vNormal;
varying vec3 vViewPos;
varying float vProgress;
varying float vEmerge;
varying float vBranchId;

${swayHelperGLSL}

void main() {
  vProgress = aProgress;
  vEmerge = aEmerge;
  vBranchId = aBranchId;
  vec3 p = organicMotion(position, aBranchId, aFreqBand, uTime, uSway, uRipple, uExpand, uContraction, uLow, uMid, uHigh);
  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const tubeFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uPulseSpeed;
uniform float uFilamentGlow;
uniform float uEmerge;
uniform float uAmber;

varying vec3 vNormal;
varying vec3 vViewPos;
varying float vProgress;
varying float vEmerge;
varying float vBranchId;

void main() {
  float vis = smoothstep(vEmerge - 0.15, vEmerge + 0.05, uEmerge);
  if (vis < 0.02) discard;

  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.8);

  float pulse = smoothstep(0.0, 0.16, fract(vProgress * 1.2 - uTime * uPulseSpeed + vBranchId * 0.23))
              * smoothstep(0.45, 0.16, fract(vProgress * 1.2 - uTime * uPulseSpeed + vBranchId * 0.23));

  vec3 cyan    = vec3(0.294, 0.745, 0.816);
  vec3 iceBlue = vec3(0.569, 0.851, 0.949);
  vec3 amber   = vec3(0.851, 0.651, 0.353);

  vec3 col = mix(cyan * 0.72, iceBlue, fresnel * 0.7 + pulse * 0.55);
  col = mix(col, amber, uAmber * 0.75);
  float alpha = (0.30 + fresnel * 0.45 + pulse * 0.42) * vis * clamp(uFilamentGlow, 0.35, 1.2);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
}
`;
