import { swayHelperGLSL } from './shaders';

export const filamentVertexShader = /* glsl */ `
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
attribute float aEmerge;
attribute float aFreqBand;

varying float vProgress;
varying float vEmerge;
varying float vBranchId;

${swayHelperGLSL}

void main() {
  vProgress = aProgress;
  vEmerge = aEmerge;
  vBranchId = aBranchId;
  vec3 p = organicMotion(position, aBranchId, aFreqBand, uTime, uSway, uRipple, uExpand, uContraction, uLow, uMid, uHigh);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const filamentFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uPulseSpeed;
uniform float uFilamentGlow;
uniform float uEmerge;
uniform float uAmber;

varying float vProgress;
varying float vEmerge;
varying float vBranchId;

void main() {
  float vis = smoothstep(vEmerge - 0.18, vEmerge + 0.04, uEmerge);
  if (vis < 0.02) discard;

  float w = fract(vProgress * 1.6 - uTime * uPulseSpeed + vBranchId * 0.17);
  float pulse = smoothstep(0.0, 0.14, w) * smoothstep(0.42, 0.14, w);

  vec3 cyan    = vec3(0.294, 0.745, 0.816);
  vec3 iceBlue = vec3(0.569, 0.851, 0.949);
  vec3 amber   = vec3(0.851, 0.651, 0.353);

  vec3 col = mix(cyan * 0.65, iceBlue, pulse);
  col = mix(col, amber, uAmber * 0.85);
  float alpha = (0.14 + pulse * 0.72) * vis * clamp(uFilamentGlow, 0.3, 1.25);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
}
`;

export const particleVertexShader = /* glsl */ `
uniform float uTime;
uniform float uRipple;

attribute vec3 aTangent;
attribute float aPhase;

varying float vAlpha;

void main() {
  float slide = sin(uTime * 0.55 + aPhase) * (0.09 + uRipple * 0.06);
  vec3 p = position + aTangent * slide;
  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(14.0 / -mvPos.z, 1.5, 4.0);
  vAlpha = 0.22 + 0.45 * (0.5 + 0.5 * sin(uTime * 1.2 + aPhase * 4.0));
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
  vec3 iceBlue = vec3(0.569, 0.851, 0.949);
  vec3 amber   = vec3(0.851, 0.651, 0.353);
  gl_FragColor = vec4(mix(iceBlue, amber, uAmber * 0.7), soft * vAlpha);
}
`;
