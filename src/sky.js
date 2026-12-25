import * as THREE from 'three';
import { revealUniforms, REVEAL } from './reveal.js';

export const PLANET = {
  center: new THREE.Vector3(0, 310, -2600),
  radius: 420,
  ringNormal: new THREE.Vector3(0, 0.86, 0.50).normalize(),
};

const LUM = 'vec3(0.2126, 0.7152, 0.0722)';

// ------------------------------------------------------------------ NOISE GLSL
const NOISE = /* glsl */`
float sk_hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float sk_noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = sk_hash33(i + vec3(0,0,0));
  float b = sk_hash33(i + vec3(1,0,0));
  float c = sk_hash33(i + vec3(0,1,0));
  float d = sk_hash33(i + vec3(1,1,0));
  float e = sk_hash33(i + vec3(0,0,1));
  float f1 = sk_hash33(i + vec3(1,0,1));
  float g = sk_hash33(i + vec3(0,1,1));
  float h = sk_hash33(i + vec3(1,1,1));
  return mix(
    mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
    mix(mix(e, f1, u.x), mix(g, h, u.x), u.y),
    u.z
  );
}
float sk_fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * sk_noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s;
}
`;

const RV_STAGE_FN = /* glsl */`
float rvClayF(float phase, float wireEnd) { return smoothstep(wireEnd - 6.0, wireEnd + 6.0, phase); }
float rvGrayF(float phase, float clayEnd) { return smoothstep(clayEnd - 8.0, clayEnd + 8.0, phase); }
float rvColorF(float phase, float grayEnd, float colorEnd) { return smoothstep(grayEnd - 9.0, colorEnd, phase); }
`;

// --------------------------------------------------------------- SKY SHADER
const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform float uRvRadius;
uniform float uRvWireEnd;
uniform float uRvClayEnd;
uniform float uRvGrayEnd;
uniform float uRvColorEnd;
uniform float uRvTime;
uniform vec3 uPlanetDir;
${NOISE}
${RV_STAGE_FN}

vec3 starLayer(vec3 dir, float scale, float thresh, float sz, vec3 tintA, vec3 tintB) {
  vec3 p = dir * scale;
  vec3 id = floor(p);
  vec3 f = fract(p) - 0.5;
  vec3 r = vec3(sk_hash33(id), sk_hash33(id + 17.3), sk_hash33(id + 41.7));
  vec3 offs = (r - 0.5) * 0.72;
  float dist = length(f - offs);
  float aa = length(fwidth(p)) * 0.85 + 0.010;
  float spot = 1.0 - smoothstep(sz, sz + aa, dist);
  float on = step(thresh, r.x);
  float br = mix(0.28, 1.16, r.y * r.y);
  float tw = 0.84 + 0.16 * sin(uRvTime * 1.5 + r.z * 43.0);
  vec3 tint = mix(tintA, tintB, r.z);
  return tint * spot * on * br * tw;
}

float lineAt(float v, float freq) {
  float x = v * freq;
  float fw = fwidth(x);
  return smoothstep(1.0 - clamp(fw * 1.8, 0.0, 0.4), 1.0, abs(sin(x)));
}
float arcAt(float v, float off, float w) {
  float fw = fwidth(v) * 1.5;
  return 1.0 - smoothstep(0.0, w, abs(v - off) + fw * 0.0);
}

void main() {
  vec3 dir = normalize(vDir);
  float angPC = acos(clamp(dot(dir, uPlanetDir), -1.0, 1.0));
  float rvDist = 600.0 + 560.0 * (angPC / 3.14159265);
  float phase = uRvRadius - rvDist;
  if (phase < 0.0) discard;

  // ---------------- full-colour sky -------------------------------------
  vec3 gN = normalize(vec3(-0.755, -0.588, 0.290));
  vec3 gC = normalize(vec3(-0.34, -0.03, -0.94));
  float gw = dot(dir, gN);
  float bandCore = exp(-gw * gw / (0.0019));
  float bandWide = exp(-gw * gw / (0.072));
  float bandMask = clamp(0.72 * bandCore + 0.45 * bandWide, 0.0, 1.0);

  float n1 = sk_fbm(dir * 2.15 + vec3(0.4, 1.2, 2.2));
  float n2 = sk_fbm(dir * 5.6 + vec3(2.1, 0.5, 1.7));
  float n3 = sk_fbm(dir * 13.0 + vec3(1.8, 3.1, 0.6) + n2 * 0.7);
  float dustN = sk_fbm(dir * 9.0 + vec3(1.3, 4.7, 0.8) + n2 * 0.8);
  float dust = smoothstep(0.40, 0.54, dustN);
  float laneA = exp(-pow(gw - 0.016, 2.0) / 0.00030);
  float laneB = exp(-pow(gw + 0.024, 2.0) / 0.00040);
  float lanes = clamp((laneA * 1.0 + laneB * 0.8) * (0.35 + 0.65 * n3), 0.0, 1.0);
  float cloud = 0.20 + 0.86 * n1 + 0.50 * n2;
  float bandShape = 0.10 * bandWide + 2.35 * bandCore;
  float lumBand = bandShape * cloud * (1.0 - 0.95 * dust) * (1.0 - 0.93 * lanes) * (0.50 + 0.62 * n3);

  float bgC = max(dot(dir, gC), 0.0);
  float bulge = pow(bgC, 64.0) * (0.55 + 0.45 * n1) + pow(bgC, 12.0) * 0.06;

  vec3 milky = mix(vec3(0.12, 0.21, 0.44), vec3(0.64, 0.80, 1.12), n2) * lumBand * 0.44;
  milky += mix(vec3(0.95, 0.68, 0.36), vec3(1.55, 1.16, 0.66), n1) * bulge * 0.060 * (1.0 - 0.30 * dust) * (1.0 - 0.78 * lanes);
  milky += vec3(0.24, 0.12, 0.075) * dust * bandWide * 0.05;

  float nb = sk_fbm(dir * 1.55 + vec3(5.2, 0.3, 1.1));
  vec3 bg = vec3(0.0040, 0.0064, 0.0116) + mix(vec3(0.010, 0.020, 0.036), vec3(0.022, 0.014, 0.010), nb) * (nb * nb) * 0.22;

  vec3 tintCool = vec3(0.72, 0.82, 1.0);
  vec3 tintWarm = vec3(1.0, 0.90, 0.76);
  vec3 st = vec3(0.0);
  st += starLayer(dir, 52.0, 0.935, 0.042, tintCool, tintWarm);
  st += starLayer(dir, 96.0, 0.958, 0.046, tintCool, tintWarm);
  st += starLayer(dir, 168.0, 0.976, 0.055, tintCool, tintWarm);
  st += starLayer(dir + vec3(0.0, 0.0, 0.1), 140.0, 0.940 - 0.20 * bandMask, 0.052, tintCool, tintWarm) * 2.6;
  st += starLayer(dir + vec3(0.03, 0.01, 0.1), 190.0, 0.955 - 0.42 * bandMask, 0.050, tintCool, tintWarm) * 2.2;

  vec3 skyFull = bg + milky + st;
  float skyLum = dot(skyFull, ${LUM});
  float starLum = dot(st, ${LUM});

  // ---------------- wire stage -------------------------------------------
  float lonW = atan(dir.x, dir.z);
  float latW = asin(clamp(dir.y, -1.0, 1.0));
  float gridW = lineAt(lonW, 9.5) * 0.42 + lineAt(latW, 12.0) * 0.34;
  float arcs = 0.0;
  arcs += 1.0 - smoothstep(0.0, 0.012, abs(gw));
  arcs += 1.0 - smoothstep(0.0, 0.010, abs(gw - 0.075));
  arcs += 1.0 - smoothstep(0.0, 0.010, abs(gw + 0.075));
  arcs += 1.0 - smoothstep(0.0, 0.009, abs(gw - 0.150));
  arcs += 1.0 - smoothstep(0.0, 0.009, abs(gw + 0.150));
  arcs += 1.0 - smoothstep(0.0, 0.008, abs(gw - 0.225));
  arcs += 1.0 - smoothstep(0.0, 0.008, abs(gw + 0.225));
  float arcMask = clamp(bandWide * 1.3, 0.15, 1.0);
  vec3 stWire = starLayer(dir, 70.0, 0.86, 0.12, vec3(0.55, 0.92, 1.0), vec3(0.92, 0.98, 1.0));
  float pulseW = 0.82 + 0.18 * sin(uRvTime * 2.6 + gw * 9.0);
  vec3 wireSky = vec3(0.004, 0.022, 0.036);
  wireSky += vec3(0.24, 0.58, 0.68) * gridW * 0.30 * pulseW;
  wireSky += vec3(0.50, 0.94, 1.0) * arcs * arcMask * 1.25 * pulseW;
  wireSky += vec3(0.60, 0.94, 1.0) * stWire * 1.15 * pulseW;
  wireSky += vec3(0.30, 0.70, 0.86) * bandWide * 0.18 * pulseW;

  // ---------------- clay stage -------------------------------------------
  vec3 claySky = vec3(0.020, 0.028, 0.038);
  claySky += vec3(0.82, 0.86, 0.92) * (lumBand * 1.05 + bulge * 0.55);
  claySky += vec3(0.90, 0.92, 0.95) * starLum * 0.92;
  claySky *= 0.82;

  // ---------------- grayscale stage ---------------------------------------
  vec3 graySky = vec3(skyLum) * vec3(1.06, 1.07, 1.10) * 0.92;

  // ---------------- stage chain ------------------------------------------
  float rvClay = rvClayF(phase, uRvWireEnd);
  float rvGray = rvGrayF(phase, uRvClayEnd);
  float rvColr = rvColorF(phase, uRvGrayEnd, uRvColorEnd);
  vec3 col = wireSky;
  col = mix(col, claySky, rvClay);
  col = mix(col, graySky, rvGray);
  col = mix(col, skyFull, rvColr);

  gl_FragColor = vec4(col, 1.0);
}
`;

// ------------------------------------------------------------- PLANET SHADER
const PLANET_VERT = /* glsl */`
varying vec3 vPLocal;
varying vec3 vPNorm;
varying vec3 vPWorld;
void main() {
  vPLocal = normalize(position);
  vPNorm = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const PLANET_FRAG = /* glsl */`
precision highp float;
varying vec3 vPLocal;
varying vec3 vPNorm;
varying vec3 vPWorld;
uniform float uRvRadius;
uniform float uRvWireEnd;
uniform float uRvClayEnd;
uniform float uRvGrayEnd;
uniform float uRvColorEnd;
uniform float uRvTime;
uniform vec3 uPlanetDir;
uniform vec3 uSunDir;
${NOISE}
${RV_STAGE_FN}

float glLine(float v, float freq) {
  float x = v * freq;
  float fw = fwidth(x);
  return smoothstep(1.0 - clamp(fw * 1.8, 0.0, 0.4), 1.0, abs(sin(x)));
}

float stormAt(vec2 p, vec2 c, vec2 rad, float spin) {
  vec2 d = (p - c) / rad;
  float r = length(d);
  float th = atan(d.y, d.x);
  float body = 1.0 - smoothstep(0.18, 1.0, r);
  float eye = 1.0 - smoothstep(0.06, 0.34, r);
  float sw = sin(th * 2.0 + r * 5.8 * spin + 1.3);
  return body * sw * (0.58 + 0.30 * r) + eye * 0.80;
}

void main() {
  vec3 dirFrag = normalize(vPWorld - cameraPosition);
  float ang = acos(clamp(dot(dirFrag, uPlanetDir), -1.0, 1.0));
  float rvDist = 680.0 + 950.0 * ang;
  float phase = uRvRadius - rvDist;
  if (phase < 0.0) discard;

  vec3 wn = normalize(vPNorm);
  vec3 n = normalize(vPLocal);
  float lat = n.y;
  float lon = atan(n.x, n.z);

  // --- flow warp & golden cloud bands ---
  float adv = uRvTime * 0.011;
  vec3 warpP = vec3(n.x * 1.35, lat * 4.6, n.z * 1.35);
  float w = sk_fbm(warpP * 1.7 + vec3(adv, adv * 0.35, 2.0));
  float bandCoord = lat * 7.2 + w * 2.6 + 0.22 * sin(n.x * 4.0 + lat * 6.0 + adv * 3.0);

  float streak = sk_fbm(vec3(n.x * 0.62, lat * 11.0 + w * 2.6, n.z * 0.62));
  streak = clamp(streak * 1.42 + 0.14 * sin(bandCoord * 2.7 + w * 2.0), 0.0, 1.0);

  vec3 cDark  = vec3(0.36, 0.17, 0.060);
  vec3 cAmber = vec3(0.80, 0.44, 0.140);
  vec3 cGold  = vec3(1.12, 0.76, 0.360);
  vec3 cCream = vec3(1.42, 1.18, 0.820);
  vec3 col = cDark;
  col = mix(col, cAmber, smoothstep(0.18, 0.44, streak));
  col = mix(col, cGold,  smoothstep(0.42, 0.68, streak));
  col = mix(col, cCream, smoothstep(0.70, 0.92, streak));

  // thin dark belts
  float belt = smoothstep(0.58, 0.92, 0.5 + 0.5 * sin(bandCoord * 6.0 + 0.7));
  col *= mix(1.0, 0.62, belt * (0.32 + 0.34 * streak));

  // longitudinal fine filament striations
  float fil = sk_fbm(vec3(n.x * 3.6 + adv * 2.0, lat * 24.0 + w * 3.2, n.z * 3.6));
  col *= 0.86 + 0.30 * smoothstep(0.35, 0.75, fil);

  // polar shading toward brown-amber
  float pole = smoothstep(0.55, 0.92, abs(lat));
  col = mix(col, vec3(0.42, 0.24, 0.10), pole * 0.55);

  // --- storms (vortices with swirl rings and bright eye) ---
  float s1 = stormAt(vec2(lon, lat), vec2(-0.48, -0.24), vec2(0.24, 0.11), 1.0);
  float s2 = stormAt(vec2(lon, lat), vec2(0.52, 0.30), vec2(0.20, 0.09), -1.0);
  float s3 = stormAt(vec2(lon, lat), vec2(-0.70, -0.12), vec2(0.34, 0.17), 1.0);
  float s4 = stormAt(vec2(lon, lat), vec2(-1.0, 0.14), vec2(0.16, 0.08), -1.0);
  float s5 = stormAt(vec2(lon, lat), vec2(1.15, -0.10), vec2(0.15, 0.08), 1.0);
  float sts = s1 + s2 + s3 + s4 + s5;
  col = mix(col, vec3(0.18, 0.07, 0.030), clamp(sts * 0.90, 0.0, 0.78));
  col = mix(col, vec3(2.00, 1.65, 1.10), clamp(sts * 0.55, 0.0, 0.62));

  // --- lighting ---
  float ndl = 0.38 + 0.62 * max(dot(wn, uSunDir), 0.0);
  vec3 viewDir = normalize(cameraPosition - vPWorld);
  float rim = pow(1.0 - clamp(dot(wn, viewDir), 0.0, 1.0), 2.6);
  vec3 fullCol = col * (0.42 + 0.72 * ndl);
  fullCol += vec3(1.25, 0.74, 0.34) * rim * 0.95;

  // ---------------- stage variants ----------------------------------------
  float pulse = 0.78 + 0.22 * sin(uRvTime * 2.8 + lat * 6.0);
  float wireLines = glLine(lat, 15.0) * 0.95 + glLine(lon, 10.0) * 0.68;
  // storm wire outlines: draw thin ellipse ring around each vortex edge
  vec3 wireCol = vec3(0.010, 0.042, 0.060);
  wireCol += vec3(0.10, 0.32, 0.40) * rim * 0.65;
  wireCol += vec3(0.50, 0.94, 1.0) * wireLines * (0.9 + 1.1 * rim) * pulse;
  wireCol += vec3(0.32, 0.78, 0.90) * clamp(abs(sts), 0.0, 1.0) * 0.34 * pulse;
  wireCol += vec3(0.45, 0.85, 0.95) * rim * 0.55;

  float clayShade = clamp(0.42 + 0.58 * streak, 0.0, 1.0);
  vec3 clayCol = vec3(0.82, 0.86, 0.92) * (0.34 + 0.62 * clayShade * ndl);
  clayCol = mix(clayCol, vec3(0.95, 0.95, 0.96), clamp(sts * 0.28, 0.0, 0.30));
  clayCol += vec3(0.18) * rim * 0.45;

  float lum = dot(fullCol, ${LUM});
  vec3 grayCol = vec3(lum) * vec3(1.06, 1.07, 1.10) * 1.02;

  float rvClay = rvClayF(phase, uRvWireEnd);
  float rvGray = rvGrayF(phase, uRvClayEnd);
  float rvColr = rvColorF(phase, uRvGrayEnd, uRvColorEnd);
  vec3 fin = wireCol;
  fin = mix(fin, clayCol, rvClay);
  fin = mix(fin, grayCol, rvGray);
  fin = mix(fin, fullCol, rvColr);

  gl_FragColor = vec4(fin, 1.0);
}
`;

// -------------------------------------------------------------- RING SHADER
const RING_VERT = /* glsl */`
varying vec3 vRWorld;
varying float vR;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vRWorld = wp.xyz;
  vR = length(position.xz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RING_FRAG = /* glsl */`
precision highp float;
varying vec3 vRWorld;
varying float vR;
uniform float uInner;
uniform float uOuter;
uniform float uSeed;
uniform vec3 uTint;
uniform float uBaseAlpha;
uniform float uRvRadius;
uniform float uRvWireEnd;
uniform float uRvClayEnd;
uniform float uRvGrayEnd;
uniform float uRvColorEnd;
uniform float uRvTime;
uniform vec3 uPlanetDir;
${RV_STAGE_FN}

float bandLum(float rn, float seed) {
  float a = 0.5 + 0.5 * sin(rn * 19.0 + seed * 2.1 + sin(rn * 8.0 + seed) * 1.3);
  float b = 0.5 + 0.5 * sin(rn * 46.0 + seed * 1.3 + 0.9);
  float c = 0.5 + 0.5 * sin(rn * 120.0 + seed * 2.7 + sin(rn * 31.0) * 1.1);
  float d = 0.5 + 0.5 * sin(rn * 240.0 + seed * 0.7);
  float dens = 0.30 + 0.62 * smoothstep(0.35, 0.80, a);
  dens *= 0.58 + 0.42 * smoothstep(0.25, 0.72, b);
  dens *= 0.70 + 0.30 * smoothstep(0.18, 0.80, c);
  dens *= 0.76 + 0.24 * d;
  // layer-specific gaps / divisions
  dens *= 1.0 - 0.85 * smoothstep(0.86, 0.97, c) * smoothstep(0.4, 0.7, 0.5 + 0.5 * sin(rn * 6.0 + seed));
  return dens;
}

void main() {
  vec3 dirFrag = normalize(vRWorld - cameraPosition);
  float ang = acos(clamp(dot(dirFrag, uPlanetDir), -1.0, 1.0));
  float rvDist = 680.0 + 950.0 * ang;
  float phase = uRvRadius - rvDist;
  if (phase < 0.0) discard;

  float rn = clamp((vR - uInner) / (uOuter - uInner), 0.0, 1.0);
  float edgeFade = smoothstep(0.0, 0.035, rn) * (1.0 - smoothstep(0.965, 1.0, rn));
  float dens = bandLum(rn, uSeed) * edgeFade;
  float bright = 0.55 + 0.45 * dens;

  vec3 fullCol = uTint * bright * 1.15;
  float lum = dot(fullCol, vec3(0.2126, 0.7152, 0.0722));

  float pulse = 0.80 + 0.20 * sin(uRvTime * 2.4 + rn * 14.0 + uSeed);
  float wireL = smoothstep(0.72, 0.98, abs(sin(rn * 78.0 + uSeed))) + smoothstep(0.86, 0.999, abs(sin(rn * 9.0 + uSeed * 0.6))) * 0.9;
  vec3 wireCol = vec3(0.50, 0.92, 1.0) * (wireL * 1.45 * pulse + 0.06) ;
  vec3 clayCol = vec3(0.84, 0.88, 0.92) * (0.4 + 0.6 * dens);
  vec3 grayCol = vec3(lum) * vec3(1.06, 1.07, 1.1);

  float rvClay = rvClayF(phase, uRvWireEnd);
  float rvGray = rvGrayF(phase, uRvClayEnd);
  float rvColr = rvColorF(phase, uRvGrayEnd, uRvColorEnd);

  vec3 col = wireCol;
  float alpha = max(0.04, dens * 0.38);
  col = mix(col, clayCol, rvClay);
  alpha = mix(alpha, dens * 0.75, rvClay);
  col = mix(col, grayCol, rvGray);
  col = mix(col, fullCol, rvColr);
  alpha = mix(alpha, dens * uBaseAlpha, rvGray);

  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

export function buildSky(world) {
  const { scene, updaters, mats } = world;
  const planetDirUni = { value: new THREE.Vector3(0, 0.1, -1).normalize() };
  const sunDirUni = { value: new THREE.Vector3(-0.45, 0.42, 0.85).normalize() };

  const rv = revealUniforms;
  // ------------------------------------------------ deep-space sky dome
  const skyGeo = new THREE.SphereGeometry(7000, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uRvRadius: rv.uRvRadius, uRvWireEnd: rv.uRvWireEnd, uRvClayEnd: rv.uRvClayEnd,
      uRvGrayEnd: rv.uRvGrayEnd, uRvColorEnd: rv.uRvColorEnd, uRvTime: rv.uRvTime,
      uPlanetDir: planetDirUni,
    },
  });
  skyMat.userData.noAO = true;
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'skyDome';
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -1000;
  skyMesh.userData.noAO = true;
  skyMesh.castShadow = false; skyMesh.receiveShadow = false;
  scene.add(skyMesh);

  // ------------------------------------------------ golden gas giant
  const planetMat = new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    fog: false,
    uniforms: {
      uRvRadius: rv.uRvRadius, uRvWireEnd: rv.uRvWireEnd, uRvClayEnd: rv.uRvClayEnd,
      uRvGrayEnd: rv.uRvGrayEnd, uRvColorEnd: rv.uRvColorEnd, uRvTime: rv.uRvTime,
      uPlanetDir: planetDirUni, uSunDir: sunDirUni,
    },
  });
  planetMat.userData.noAO = true;
  const planetGeo = new THREE.SphereGeometry(PLANET.radius, 96, 64);
  const planet = new THREE.Mesh(planetGeo, planetMat);
  planet.name = 'gasGiant';
  planet.position.copy(PLANET.center);
  planet.frustumCulled = false;
  planet.renderOrder = -40;
  planet.userData.noAO = true;
  scene.add(planet);

  // ------------------------------------------------ multi-layer ring system
  const ringGroup = new THREE.Group();
  ringGroup.name = 'gasGiantRings';
  ringGroup.position.copy(PLANET.center);
  ringGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), PLANET.ringNormal);
  scene.add(ringGroup);

  const PR = PLANET.radius;
  const layers = [
    { inner: 1.30 * PR, outer: 1.50 * PR, tint: [0.86, 0.66, 0.40], seed: 0.7, alpha: 0.58 },
    { inner: 1.52 * PR, outer: 1.72 * PR, tint: [1.10, 0.92, 0.62], seed: 2.3, alpha: 0.80 },
    { inner: 1.78 * PR, outer: 2.02 * PR, tint: [0.96, 0.86, 0.66], seed: 4.1, alpha: 0.72 },
    { inner: 2.06 * PR, outer: 2.34 * PR, tint: [0.90, 0.72, 0.46], seed: 5.8, alpha: 0.46 },
  ];
  for (let i = 0; i < layers.length; i++) {
    const L = layers[i];
    const g = new THREE.RingGeometry(L.inner, L.outer, 160, 4);
    g.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      fog: false,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uInner: { value: L.inner }, uOuter: { value: L.outer }, uSeed: { value: L.seed },
        uTint: { value: new THREE.Vector3(L.tint[0], L.tint[1], L.tint[2]) },
        uBaseAlpha: { value: L.alpha },
        uRvRadius: rv.uRvRadius, uRvWireEnd: rv.uRvWireEnd, uRvClayEnd: rv.uRvClayEnd,
        uRvGrayEnd: rv.uRvGrayEnd, uRvColorEnd: rv.uRvColorEnd, uRvTime: rv.uRvTime,
        uPlanetDir: planetDirUni,
      },
    });
    mat.userData.noAO = true;
    const m = new THREE.Mesh(g, mat);
    m.name = `gasGiantRing${i}`;
    m.frustumCulled = false;
    m.renderOrder = 12;
    m.userData.noAO = true;
    m.castShadow = false; m.receiveShadow = false;
    ringGroup.add(m);
  }

  // ------------------------------------------------ per-frame update
  updaters.push((t, camera) => {
    if (!camera) return;
    skyMesh.position.copy(camera.position);
    planetDirUni.value.copy(PLANET.center).sub(camera.position).normalize();
    planet.rotation.y = 0.6 + t * 0.011;
  });
  world.sky = { planet, ringGroup, skyMesh, planetDirUni };
}