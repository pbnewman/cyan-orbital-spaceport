import * as THREE from 'three';
import { revealUniforms } from './reveal.js';

function rndFn(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function hexVec(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

// ------------------------------------------------------------------ VAPOR
const VAPOR_VERT = /* glsl */`
uniform float uTime;
uniform float uPixelScale;
attribute vec3 aAnchor;
attribute vec3 aColor;
attribute vec3 aSeed;
attribute float aPhase;
attribute float aLife;
attribute float aSpread;
attribute float aRise;
attribute float aSize;
attribute float aOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float u = fract(uTime / aLife + aPhase);
  float grow = 0.16 + 0.84 * u;
  vec3 off = vec3(aSeed.x, 0.0, aSeed.y) * aSpread * grow;
  off.x += (aSeed.z * 0.7 + sin(uTime * 0.55 + aPhase * 23.0) * 0.35) * aSpread * u;
  off.z += cos(uTime * 0.42 + aPhase * 17.0) * aSpread * 0.3 * u;
  float rise = aRise * (0.22 * u + 0.78 * u * u);
  vec3 pos = aAnchor + vec3(off.x, rise, off.z);
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float sizePx = aSize * (0.55 + 0.85 * u) * uPixelScale / max(-mv.z, 1.0);
  gl_PointSize = clamp(sizePx, 2.0, 220.0);
  float fadeIn = smoothstep(0.0, 0.14, u);
  float fadeOut = 1.0 - smoothstep(0.52, 1.0, u);
  vAlpha = aOpacity * fadeIn * fadeOut;
  vColor = aColor;
}
`;
const VAPOR_FRAG = /* glsl */`
precision highp float;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  float soft = smoothstep(1.0, 0.18, r);
  float a = vAlpha * soft * soft;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * 1.15, a);
}
`;

function buildVapor(world) {
  const anchors = (world.fx && world.fx.vapor) || [];
  if (!anchors.length) return;
  const rnd = rndFn(7331);
  let total = 0;
  for (const a of anchors) {
    const count = Math.max(3, Math.ceil((a.rate || 2) * (a.life || 3.5)));
    a._count = count; total += count;
  }
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(total * 3);
  const aAnchor = new Float32Array(total * 3);
  const aColor = new Float32Array(total * 3);
  const aSeed = new Float32Array(total * 3);
  const aPhase = new Float32Array(total);
  const aLife = new Float32Array(total);
  const aSpread = new Float32Array(total);
  const aRise = new Float32Array(total);
  const aSize = new Float32Array(total);
  const aOpacity = new Float32Array(total);
  let k = 0;
  for (const a of anchors) {
    const col = hexVec(a.color ?? 0xe4f2f5);
    for (let i = 0; i < a._count; i++) {
      aAnchor[k * 3] = a.x; aAnchor[k * 3 + 1] = a.y; aAnchor[k * 3 + 2] = a.z;
      aSeed[k * 3] = (rnd() - 0.5) * 2.0; aSeed[k * 3 + 1] = (rnd() - 0.5) * 2.0; aSeed[k * 3 + 2] = (rnd() - 0.5);
      aColor[k * 3] = col[0]; aColor[k * 3 + 1] = col[1]; aColor[k * 3 + 2] = col[2];
      aPhase[k] = (i + 0.35 + rnd() * 0.3) / a._count;
      aLife[k] = (a.life ?? 3.5) * (0.9 + rnd() * 0.2);
      aSpread[k] = (a.spread ?? 1.0) * (0.8 + rnd() * 0.4);
      aRise[k] = (a.rise ?? 2.4) * (0.85 + rnd() * 0.3);
      aSize[k] = (a.size ?? 3.0) * (0.8 + rnd() * 0.45);
      aOpacity[k] = 0.40;
      k++;
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAnchor', new THREE.BufferAttribute(aAnchor, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(aLife, 1));
  geo.setAttribute('aSpread', new THREE.BufferAttribute(aSpread, 1));
  geo.setAttribute('aRise', new THREE.BufferAttribute(aRise, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geo.setAttribute('aOpacity', new THREE.BufferAttribute(aOpacity, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 80, 60), 600);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VAPOR_VERT,
    fragmentShader: VAPOR_FRAG,
    uniforms: {
      uTime: revealUniforms.uRvTime,
      uPixelScale: { value: 1500 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    fog: false,
  });
  mat.userData.noAO = true;
  const points = new THREE.Points(geo, mat);
  points.name = 'vaporPlumes';
  points.frustumCulled = false;
  points.renderOrder = 22;
  points.userData.noAO = true;
  world.scene.add(points);
  world._fxVaporMat = mat;
}

// ------------------------------------------------------------------ SPARKS
const SPARK_VERT = /* glsl */`
uniform float uTime;
uniform float uPixelScale;
attribute vec3 aAnchor;
attribute vec3 aSeed;
attribute float aPhase;
attribute float aLife;
attribute float aSize;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
void main() {
  float u = fract(uTime / aLife + aPhase);
  vec3 jitter = aSeed * (0.35 + 1.1 * u);
  jitter.y += 0.9 * u - 1.5 * u * u;
  vec3 pos = aAnchor + jitter;
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float flick = 0.55 + 0.45 * sin(uTime * 21.0 + aPhase * 37.0);
  gl_PointSize = clamp(aSize * uPixelScale / max(-mv.z, 1.0), 1.4, 26.0);
  float fade = (1.0 - u) * (1.0 - u);
  vAlpha = fade * flick;
  vColor = aColor;
}
`;
const SPARK_FRAG = /* glsl */`
precision highp float;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  float core = smoothstep(1.0, 0.15, r);
  float a = vAlpha * core;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * 2.4 * a, a);
}
`;

function buildSparks(world) {
  const anchors = (world.fx && world.fx.sparks) || [];
  if (!anchors.length) return;
  const rnd = rndFn(991);
  let total = 0;
  for (const a of anchors) {
    a._count = Math.max(3, Math.ceil((a.rate || 3) * (a.life || 1.2)));
    total += a._count;
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(total * 3), aAnchor = new Float32Array(total * 3), aSeed = new Float32Array(total * 3);
  const aPhase = new Float32Array(total), aLife = new Float32Array(total), aSize = new Float32Array(total);
  const aColor = new Float32Array(total * 3);
  let k = 0;
  for (const a of anchors) {
    const col = hexVec(a.color ?? 0xffc070);
    for (let i = 0; i < a._count; i++) {
      aAnchor[k * 3] = a.x; aAnchor[k * 3 + 1] = a.y; aAnchor[k * 3 + 2] = a.z;
      aSeed[k * 3] = (rnd() - 0.5) * 2.0; aSeed[k * 3 + 1] = rnd() * 0.7; aSeed[k * 3 + 2] = (rnd() - 0.5) * 2.0;
      aColor[k * 3] = col[0]; aColor[k * 3 + 1] = col[1]; aColor[k * 3 + 2] = col[2];
      aPhase[k] = (i + rnd() * 0.7) / a._count;
      aLife[k] = (a.life ?? 1.2) * (0.7 + rnd() * 0.6);
      aSize[k] = 0.16 + rnd() * 0.14;
      k++;
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aAnchor', new THREE.BufferAttribute(aAnchor, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(aLife, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG,
    uniforms: { uTime: revealUniforms.uRvTime, uPixelScale: { value: 1500 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  mat.userData.noAO = true;
  const p = new THREE.Points(geo, mat);
  p.name = 'welderSparks'; p.frustumCulled = false; p.renderOrder = 24; p.userData.noAO = true;
  world.scene.add(p);
  world._fxSparkMat = mat;
}

// ------------------------------------------------------------------ BEAMS
const BEAM_VERT = /* glsl */`
varying vec3 vWorld;
varying float vH;
uniform float uHeight;
void main() {
  vH = (position.y + uHeight * 0.5) / uHeight;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const BEAM_FRAG = /* glsl */`
precision highp float;
varying vec3 vWorld;
varying float vH;
uniform float uRvRadius;
uniform vec3 uRvOrigin;
uniform float uRvWireEnd;
uniform float uRvClayEnd;
uniform float uRvGrayEnd;
uniform float uRvColorEnd;
uniform float uRvTime;
uniform float uCore;
uniform float uAlpha;
void main() {
  float rvDist = length(vWorld - uRvOrigin);
  float phase = uRvRadius - rvDist;
  if (phase < 0.0) discard;

  float pulse = 0.86 + 0.14 * sin(uRvTime * 2.1 + vH * 9.0);
  float topFade = 1.0 - smoothstep(0.55, 1.0, vH);
  float baseFade = smoothstep(0.0, 0.05, vH);
  float streak = 0.65 + 0.35 * sin(vH * 46.0 - uRvTime * 1.8 + sin(vH * 17.0) * 1.5);

  vec3 full = vec3(0.34, 0.86, 0.98) * (0.85 + 0.55 * uCore) * pulse + vec3(0.6, 0.95, 1.0) * uCore * 0.5;
  float rvClay = smoothstep(uRvWireEnd - 6.0, uRvWireEnd + 6.0, phase);
  float rvGray = smoothstep(uRvClayEnd - 8.0, uRvClayEnd + 8.0, phase);
  float rvColr = smoothstep(uRvGrayEnd - 9.0, uRvColorEnd, phase);

  vec3 wire = vec3(0.50, 0.92, 1.0) * (0.8 + 0.5 * streak) * pulse;
  vec3 clay = vec3(0.82, 0.86, 0.9) * (0.55 + 0.45 * uCore) * (0.6 + 0.4 * streak);
  vec3 gray = vec3(0.46, 0.48, 0.50) * pulse;
  vec3 col = wire;
  col = mix(col, clay, rvClay);
  col = mix(col, gray, rvGray);
  col = mix(col, full, rvColr);

  float alpha = uAlpha * topFade * baseFade * pulse * (0.55 + 0.45 * streak);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col * (0.9 + 1.3 * uCore), alpha);
}
`;

function addBeam(world, x, y, z, height, radiusBottom, radiusTop, core, alpha) {
  const { scene } = world;
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 16, 5, true);
  const mat = new THREE.ShaderMaterial({
    vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
    uniforms: {
      uHeight: { value: height },
      uCore: { value: core }, uAlpha: { value: alpha },
      uRvRadius: revealUniforms.uRvRadius, uRvOrigin: revealUniforms.uRvOrigin,
      uRvWireEnd: revealUniforms.uRvWireEnd, uRvClayEnd: revealUniforms.uRvClayEnd,
      uRvGrayEnd: revealUniforms.uRvGrayEnd, uRvColorEnd: revealUniforms.uRvColorEnd,
      uRvTime: revealUniforms.uRvTime,
    },
    transparent: true, depthWrite: false, depthTest: true,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
  });
  mat.userData.noAO = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y + height / 2, z);
  mesh.name = 'chargingBeam';
  mesh.renderOrder = 21;
  mesh.frustumCulled = false;
  mesh.userData.noAO = true;
  scene.add(mesh);
}

function buildBeams(world) {
  const { fx, scene } = world;
  // SkyNet charging beam: a soft cyan column into the sky with a brighter core
  const sb = fx.skynetBeam || { x: 84, y: 42.4, z: 150 };
  addBeam(world, sb.x, sb.y, sb.z, 236, 1.40, 0.72, 0.14, 0.13);
  addBeam(world, sb.x, sb.y, sb.z, 232, 0.40, 0.24, 0.70, 0.20);
  // faint low halo beam just above emitter
  addBeam(world, sb.x, sb.y, sb.z, 22, 2.0, 1.2, 0.35, 0.10);
  // elevator tether guide: subtle thin beacon column along the cable base
  for (const bm of fx.beams || []) {
    if (bm.kind === 'tetherGuide') {
      addBeam(world, bm.x, bm.y, bm.z, 300, 1.6, 0.8, 0.2, 0.16);
    }
  }
}

export function buildFx(world) {
  if (!world.fx) world.fx = { vapor: [], sparks: [], beams: [] };
  if (!world.fx.beams) world.fx.beams = [];
  buildVapor(world);
  buildSparks(world);
  buildBeams(world);
  // gentle global pulse for glowing nodes / strips
  const { mats, updaters } = world;
  updaters.push((t) => {
    if (mats.nodeGlow) mats.nodeGlow.emissiveIntensity = 3.9 + 0.55 * Math.sin(t * 1.15);
    if (mats.nodeGlowWarm) mats.nodeGlowWarm.emissiveIntensity = 3.3 + 0.45 * Math.sin(t * 0.9 + 1.2);
  });
  world.fxPixelMats = [world._fxVaporMat, world._fxSparkMat].filter(Boolean);
}