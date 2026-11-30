import { swayHelperGLSL } from './shaders';

export const filamentVertexShader = /* glsl */ `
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
uniform float uNoiseFloor;

attribute float aProgress;
attribute float aBranchId;
attribute float aEmerge;
attribute float aFreqBand;

varying float vProgress;
varying float vEmerge;
varying float vBranchId;
varying float vFreqBand;

${swayHelperGLSL}

void main() {
  vProgress = aProgress;
  vEmerge = aEmerge;
  vBranchId = aBranchId;
  vFreqBand = aFreqBand;

  vec3 p = position;
  if (aFreqBand > 2.5) {
    // Band 3 = Machined Outer Acoustic Shield Reticle: reacts to ambient factory noise floor
    float tickAngle = uTime * 0.04;
    float c = cos(tickAngle);
    float s = sin(tickAngle);
    p.xy = mat2(c, -s, s, c) * p.xy;
    float shieldJitter = sin(aBranchId * 2.3 + uTime * 14.0) * uNoiseFloor * 0.032 * aProgress;
    p.xy *= (1.0 + shieldJitter + uExpand * 0.04);
  } else {
    p = organicMotion(
      position, aBranchId, aFreqBand,
      uTime, uOrbit, uSway, uRipple, uExpand, uContraction,
      uLow, uMid, uHigh, uOnset, uCentroid
    );
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const filamentFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uPulseSpeed;
uniform float uFilamentGlow;
uniform float uEmerge;
uniform float uAmber;
uniform float uNoiseFloor;
uniform float uOnset;

varying float vProgress;
varying float vEmerge;
varying float vBranchId;
varying float vFreqBand;

void main() {
  vec3 phosphorTeal = vec3(0.0, 0.898, 0.765);
  vec3 signalCobalt = vec3(0.231, 0.510, 0.965);
  vec3 iceCyan      = vec3(0.65, 0.92, 0.98);
  vec3 safetyAmber  = vec3(1.0, 0.690, 0.125);

  if (vFreqBand > 2.5) {
    // Outer Factory Noise-Shield Reticle Ticks
    float activeTick = step(mod(vBranchId, 64.0) / 64.0, 0.18 + uNoiseFloor * 0.75);
    vec3 tickCol = mix(signalCobalt * 0.75, phosphorTeal, activeTick * 0.65 + uOnset * 0.5);
    tickCol = mix(tickCol, safetyAmber, uAmber * 0.85);
    float tickAlpha = mix(0.16, 0.58, activeTick) * (0.65 + 0.35 * vProgress);
    gl_FragColor = vec4(tickCol, tickAlpha);
    return;
  }

  float vis = smoothstep(vEmerge - 0.18, vEmerge + 0.04, uEmerge);
  if (vis < 0.02) discard;

  float w = fract(vProgress * 1.4 - uTime * uPulseSpeed + vBranchId * 0.17);
  float pulse = smoothstep(0.0, 0.16, w) * smoothstep(0.45, 0.16, w);

  vec3 col = mix(signalCobalt * 0.85, iceCyan, pulse);
  col = mix(col, phosphorTeal, uOnset * 0.55);
  col = mix(col, safetyAmber, uAmber * 0.88);
  float alpha = (0.16 + pulse * 0.74) * vis * clamp(uFilamentGlow, 0.3, 1.3);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
}
`;

export const particleVertexShader = /* glsl */ `
uniform float uTime;
uniform float uOrbit;
uniform float uRipple;
uniform float uOnset;

attribute vec3 aTangent;
attribute float aPhase;

varying float vAlpha;

void main() {
  float orbitSlide = sin(uOrbit * 1.1 + aPhase * 3.0) * (0.08 + uRipple * 0.09);
  vec3 radial = normalize(position + vec3(0.001));
  vec3 p = position + aTangent * orbitSlide + radial * (uOnset * 0.09 * sin(aPhase * 7.0 + uTime * 12.0));
  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp((15.0 + uOnset * 8.0) / -mvPos.z, 1.5, 4.8);
  vAlpha = 0.28 + 0.52 * (0.5 + 0.5 * sin(uTime * 2.2 + aPhase * 5.0)) + uOnset * 0.25;
  gl_Position = projectionMatrix * mvPos;
}
`;

export const particleFragmentShader = /* glsl */ `
uniform float uAmber;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.05, d);
  vec3 phosphorTeal = vec3(0.35, 0.95, 0.88);
  vec3 safetyAmber  = vec3(1.0, 0.690, 0.125);
  gl_FragColor = vec4(mix(phosphorTeal, safetyAmber, uAmber * 0.8), soft * clamp(vAlpha, 0.0, 0.95));
}
`;
