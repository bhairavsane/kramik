// Custom GLSL shaders for the "Cymatic Ferro-Lens": Chladni standing-wave ribbons & harmonic gyro-rings.

export const swayHelperGLSL = /* glsl */ `
vec3 rotateAxis(vec3 p, vec3 axis, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}

vec3 organicMotion(
  vec3 p, float branchId, float freqBand,
  float uTime, float uOrbit, float uSway, float uRipple,
  float uExpand, float uContraction,
  float uLow, float uMid, float uHigh, float uOnset, float uCentroid
) {
  // 1. Coaxial counter-rotating gimbal precession
  float dirSign = mod(branchId, 2.0) < 0.5 ? 1.0 : -0.82;
  float speedScale = 1.0 / (1.0 + branchId * 0.22);
  vec3 gimbalAxis = normalize(vec3(sin(branchId * 1.7), cos(branchId * 1.3), 0.65));
  vec3 rotP = rotateAxis(p, gimbalAxis, uOrbit * dirSign * speedScale);

  // 2. Real-time Chladni standing-wave harmonics driven by vocal formants (F1, F2, F3)
  float theta = atan(rotP.y, rotP.x);
  float rad = length(rotP.xy);
  float harmonicM = 2.0 + branchId + floor(uCentroid * 3.0);

  // F1 (chest/jaw) dilates aperture; F2 (vowels) sculpts standing lobes; F3 (sibilance) excites fine nodes
  float f1Breath = uLow * 0.14 + uExpand * 0.11;
  float f2Chladni = cos(harmonicM * theta - uOrbit * 2.4 + branchId) * (0.022 * uRipple + 0.135 * uMid);
  float f3Crisp = sin((harmonicM * 2.0 + 3.0) * theta + uTime * 18.0) * (0.036 * uHigh);
  float onsetShock = sin(rad * 12.0 - uTime * 22.0) * uOnset * 0.065;

  vec3 radialDir = normalize(rotP + vec3(0.0001, 0.0001, 0.0001));
  vec3 cymaticPos = rotP + radialDir * (f1Breath + f2Chladni + f3Crisp + onsetShock);
  cymaticPos.z += sin(harmonicM * theta + uTime * 2.2) * (0.03 * uSway + 0.08 * uMid);

  // 3. Magnetic octahedral/hexagonal lattice snap during Barge-In / Safety Gate
  if (uContraction > 0.01) {
    float snapAngle = floor((theta + 3.14159) / 1.0472 + 0.5) * 1.0472 - 3.14159;
    vec3 latticePos = vec3(cos(snapAngle) * rad * 0.82, sin(snapAngle) * rad * 0.82, rotP.z * 0.35);
    cymaticPos = mix(cymaticPos, latticePos, clamp(uContraction * 1.35, 0.0, 0.85));
  }
  return cymaticPos;
}
`;

export const sheetVertexShader = /* glsl */ `
uniform float uTime;
uniform float uOrbit;
uniform float uSway;
uniform float uRipple;
uniform float uExpand;
uniform float uContraction;
uniform float uLow;
uniform float uMid;
uniform float uHigh;
uniform float uOnset;
uniform float uCentroid;

attribute float aBranchId;
attribute float aFreqBand;

varying vec3 vNormal;
varying vec3 vViewPos;
varying vec2 vUv;
varying float vRadius;

${swayHelperGLSL}

void main() {
  vUv = uv;
  vec3 p = organicMotion(
    position, aBranchId, aFreqBand,
    uTime, uOrbit, uSway, uRipple, uExpand, uContraction,
    uLow, uMid, uHigh, uOnset, uCentroid
  );
  float causticFold = sin(uv.x * 24.0 - uTime * 3.2 + aBranchId) * 0.016 * (0.4 + uRipple + uMid);
  p += normal * causticFold;
  vRadius = length(p.xy);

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
uniform float uOnset;
uniform float uHigh;

varying vec3 vNormal;
varying vec3 vViewPos;
varying vec2 vUv;
varying float vRadius;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.35);

  vec3 H = normalize(V + normalize(vec3(0.35, 0.75, 0.6)));
  float spec = pow(max(abs(dot(N, H)), 0.0), 48.0) * (0.55 + uHigh * 0.45);

  // Tactile Substation Console optical palette: Phosphor Teal, Signal Cobalt, Ice Cyan & Safety Amber
  vec3 phosphorTeal = vec3(0.0, 0.898, 0.765);  // #00E5C3
  vec3 signalCobalt = vec3(0.231, 0.510, 0.965); // #3B82F6
  vec3 iceCyan      = vec3(0.569, 0.851, 0.949); // #91D9F2
  vec3 deepBasalt   = mix(vec3(0.035, 0.055, 0.085), vec3(0.08, 0.24, 0.30), uIsLight);
  vec3 safetyAmber  = vec3(1.0, 0.690, 0.125);   // #FFB020

  // Thin-film chromatic dispersion across harmonic phase
  float dispersion = 0.5 + 0.5 * sin(ndotv * 8.5 + vUv.x * 12.0 - uTime * 1.4);
  vec3 irid = mix(signalCobalt, phosphorTeal, dispersion);
  irid = mix(irid, iceCyan, fresnel * 0.65);

  // Expanding plosive shockwave caustic ring
  float shockRing = exp(-pow((vRadius - uWaveFront) * 4.8, 2.0)) * (0.55 + uOnset * 0.65);
  vec3 col = mix(deepBasalt, irid, 0.28 + fresnel * 0.72) + iceCyan * (spec + shockRing * 0.85);
  col = mix(col, safetyAmber, clamp(uAmber * (0.48 + fresnel * 0.52), 0.0, 0.92));

  float edgeV = smoothstep(0.0, 0.20, vUv.y) * smoothstep(1.0, 0.80, vUv.y);
  float alpha = (mix(0.05, 0.58, fresnel) + shockRing * 0.32 + spec * 0.4) * edgeV;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.76));
}
`;

export const tubeVertexShader = /* glsl */ `
uniform float uTime;
uniform float uOrbit;
uniform float uSway;
uniform float uRipple;
uniform float uExpand;
uniform float uContraction;
uniform float uLow;
uniform float uMid;
uniform float uHigh;
uniform float uOnset;
uniform float uCentroid;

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
  vec3 p = organicMotion(
    position, aBranchId, aFreqBand,
    uTime, uOrbit, uSway, uRipple, uExpand, uContraction,
    uLow, uMid, uHigh, uOnset, uCentroid
  );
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
uniform float uOnset;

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
  float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.9);

  float harmonicWave = fract(vProgress * (3.0 + mod(vBranchId, 3.0)) - uTime * uPulseSpeed + vBranchId * 0.21);
  float pulse = smoothstep(0.0, 0.14, harmonicWave) * smoothstep(0.42, 0.14, harmonicWave);

  vec3 phosphorTeal = vec3(0.0, 0.898, 0.765);
  vec3 iceCyan      = vec3(0.68, 0.94, 1.0);
  vec3 safetyAmber  = vec3(1.0, 0.690, 0.125);

  vec3 col = mix(phosphorTeal * 0.78, iceCyan, fresnel * 0.65 + pulse * 0.65 + uOnset * 0.35);
  col = mix(col, safetyAmber, uAmber * 0.85);
  float alpha = (0.34 + fresnel * 0.48 + pulse * 0.48) * vis * clamp(uFilamentGlow, 0.35, 1.3);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;
