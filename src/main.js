import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createMaterials } from './materials.js';
import { StaticBuilder, Instancer } from './hardSurface.js';
import { buildDeck } from './deck.js';
import { buildControlTower } from './controlTower.js';
import { buildTerminal } from './terminal.js';
import { buildSectors } from './sectors.js';
import { buildLaunch } from './launch.js';
import { buildOrbital } from './orbital.js';
import { buildSky } from './sky.js';
import { buildTraffic } from './traffic.js';
import { buildFx } from './fx.js';
import { revealUniforms, revealRadiusAt, REVEAL, createWireMaterial } from './reveal.js';
import { applyCameraAt, cameraStateAt, CHAPTERS, chapterAt, CAMERA_END } from './camera.js';

const params = new URLSearchParams(location.search);
const HIDE_UI = params.get('ui') === '0';
const FREEZE = params.get('freeze') === '1';
const INITIAL_T = Math.max(0, Math.min(CAMERA_END, parseFloat(params.get('t') || '0')));
const MSAA = Number(params.get('msaa') ?? 4);
const AO_ON = params.get('ao') !== '0';
const BLOOM_ON = params.get('bloom') !== '0';
const DIRECT_ONLY = params.get('direct') === '1';
const NO_UPD = params.get('noupd') === '1';

const canvas = document.getElementById('view');
if (HIDE_UI) document.body.classList.add('hide-ui');

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: params.get('aa') !== '0', stencil: false, powerPreference: 'high-performance',
  preserveDrawingBuffer: true, alpha: false,
});
const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020a10);
scene.fog = new THREE.FogExp2(0x0b2430, 0.00036);

const camera = new THREE.PerspectiveCamera(33.4, window.innerWidth / window.innerHeight, 0.22, 9000);

// --------------------------------------------------------------- environment
function makeEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  // sky gradient (dark deep teal above, cool horizon, dark deck below)
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0.0, '#040e15');
  sky.addColorStop(0.30, '#0b2531');
  sky.addColorStop(0.44, '#3c7684');
  sky.addColorStop(0.52, '#6fa5ae');
  sky.addColorStop(0.58, '#2b5360');
  sky.addColorStop(0.78, '#0b2029');
  sky.addColorStop(1.0, '#030d13');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 512);

  // cool cyan-white horizon streaks (reflections on ceramic & metal)
  const streaks = [
    { x: 150, y: 224, w: 260, h: 26, col: 'rgba(180,240,246,0.55)' },
    { x: 530, y: 236, w: 220, h: 18, col: 'rgba(148,226,236,0.45)' },
    { x: 760, y: 218, w: 170, h: 32, col: 'rgba(210,246,250,0.5)' },
    { x: 300, y: 288, w: 380, h: 40, col: 'rgba(44,108,122,0.45)' },
  ];
  for (const s of streaks) {
    const grad = g.createRadialGradient(s.x + s.w / 2, s.y, 4, s.x + s.w / 2, s.y, s.w * 0.62);
    grad.addColorStop(0, s.col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(s.x + s.w / 2, s.y); g.scale(1, s.h / s.w * 1.8);
    g.fillStyle = grad; g.beginPath(); g.arc(0, 0, s.w * 0.62, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // warm golden sun bloom (south-west, matching sun light)
  const sun = g.createRadialGradient(240, 248, 4, 240, 248, 240);
  sun.addColorStop(0, 'rgba(255, 232, 184, 0.95)');
  sun.addColorStop(0.16, 'rgba(255, 206, 128, 0.60)');
  sun.addColorStop(0.42, 'rgba(214, 138, 62, 0.22)');
  sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = sun; g.beginPath(); g.arc(240, 248, 240, 0, Math.PI * 2); g.fill();

  // dark structural silhouette band below horizon
  g.fillStyle = 'rgba(3, 10, 15, 0.65)'; g.fillRect(0, 350, 1024, 162);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose(); pmrem.dispose();
  return rt.texture;
}
scene.environment = makeEnvironment(renderer);
scene.environmentIntensity = 0.86;

// ------------------------------------------------------------------- lights
const SUN_DIR = new THREE.Vector3(-0.45, 0.42, 0.85).normalize();
const sunLight = new THREE.DirectionalLight(0xffe4ba, 2.15);
sunLight.position.copy(SUN_DIR).multiplyScalar(1400).add(new THREE.Vector3(0, 0, 40));
sunLight.target.position.set(0, 0, 0);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(4096, 4096);
sunLight.shadow.camera.left = -380;
sunLight.shadow.camera.right = 380;
sunLight.shadow.camera.top = 360;
sunLight.shadow.camera.bottom = -360;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 3300;
sunLight.shadow.bias = -0.00035;
sunLight.shadow.normalBias = 0.9;
scene.add(sunLight, sunLight.target);

const fillLight = new THREE.DirectionalLight(0x8fd9ea, 0.52);
fillLight.position.set(520, 640, -920);
fillLight.castShadow = false;
scene.add(fillLight);

const hemiLight = new THREE.HemisphereLight(0x6db6c4, 0x122a31, 0.46);
scene.add(hemiLight);

// ------------------------------------------------------------------- build
const mats = createMaterials(renderer);
// Emissive strips, glazing, holo boards and light panes must not contribute
// depth/normals to the GTAO normal pass — they are light sources, not occluders.
for (const k of [
  'glass', 'glassFrost', 'glassDark', 'glassCockpit', 'wireGlass', 'waterCyan',
  'neonCyan', 'neonCyanSoft', 'neonWhite', 'warmWindow', 'warmWindowDim',
  'warmLight', 'warmCeiling', 'amberEmissive', 'vermilionEmissive', 'cafeWarm',
  'warmAccent', 'nodeGlow', 'nodeGlowWarm',
]) {
  if (mats[k]) mats[k].userData.noAO = true;
}

const world = {
  scene, mats, camera,
  anchors: {}, paths: { people: [] }, updaters: [], pointLights: [],
  fx: { vapor: [], sparks: [], beams: [] },
  b: new StaticBuilder(mats),
  inst: new Instancer(),
};

buildDeck(world);
buildControlTower(world);
buildTerminal(world);
buildSectors(world);
buildLaunch(world);
buildOrbital(world);
buildSky(world);
buildTraffic(world);
buildFx(world);

// point lights requested by modules
world._pointLights = [];
for (const p of world.pointLights) {
  const pl = new THREE.PointLight(p.color ?? 0xffc890, p.intensity ?? 10, p.distance ?? 20, p.decay ?? 2);
  pl.position.set(p.x, p.y, p.z);
  pl.castShadow = false;
  scene.add(pl);
  world._pointLights.push(pl);
}

// static merged geometry + single merged wire overlay
const wireMaterial = createWireMaterial();
const { meshes: staticMeshes, wireLines } = world.b.finalize(scene, wireMaterial);
const instancedMeshes = world.inst.finalize(scene, mats);

// shared vapor/spark point scaling follows viewport height and camera FOV
function updateFxPixelScale() {
  const h = renderer.domElement.height;
  const scale = (h / 2) / Math.tan(camera.fov * Math.PI / 360) * 0.82;
  if (world._fxVaporMat && world._fxVaporMat.uniforms.uPixelScale) world._fxVaporMat.uniforms.uPixelScale.value = scale;
  if (world._fxSparkMat && world._fxSparkMat.uniforms.uPixelScale) world._fxSparkMat.uniforms.uPixelScale.value = scale;
}

// ----------------------------------------------------------- postprocessing
const composerRT = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType, samples: MSAA, depthBuffer: true, stencilBuffer: false,
});
const composer = new EffectComposer(renderer, composerRT);
composer.setPixelRatio(pixelRatio);
composer.setSize(window.innerWidth, window.innerHeight);

const renderPass = new RenderPass(scene, camera);
renderPass.clear = true;
composer.addPass(renderPass);

const AO_PARAMS = { radius: 3.3, distanceExponent: 1.15, thickness: 2.1, distanceFallOff: 1.0, scale: 1.18, samples: 16, screenSpaceRadius: false };
const PD_PARAMS = { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, radiusExponent: 2, samples: 16 };
const gtaoPass = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight, undefined, AO_PARAMS, PD_PARAMS);
gtaoPass.output = GTAOPass.OUTPUT.Default;
gtaoPass.blendIntensity = 0.92;
// GTAOPass hides only lines/points in its normal+depth override. Also hide
// noAO objects (sky dome, planet, glazing, emissive strips, beams, holo, wires)
// so AO only sees solid architecture and grounded props.
const origOverrideVisibility = gtaoPass._overrideVisibility.bind(gtaoPass);
gtaoPass._overrideVisibility = function () {
  origOverrideVisibility();
  this.scene.traverse((o) => {
    if (o.userData && o.userData.noAO && o.visible) {
      o.visible = false;
      this._visibilityCache.push(o);
    }
  });
};
if (AO_ON) composer.addPass(gtaoPass);

const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.27, 0.26, 1.44);
// soft-threshold high pass: wide smoothWidth instead of hard 0.01 threshold knee
if (bloomPass.highPassUniforms && bloomPass.highPassUniforms.smoothWidth) {
  bloomPass.highPassUniforms.smoothWidth.value = 0.24;
}
if (BLOOM_ON) composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// ------------------------------------------------------------------- state
let tNow = INITIAL_T;
let playing = !FREEZE;
let booted = false;
let lastMs = performance.now();
let fpsAcc = 0, fpsFrames = 0, lastStats = { calls: 0, tris: 0, ms: 0 };

const free = {
  on: false, savedPlaying: false,
  target: new THREE.Vector3(), theta: 0, phi: 1.1, radius: 80,
};

const ui = {
  title: document.getElementById('titleCard'),
  chapId: document.getElementById('chapId'),
  chapTitle: document.getElementById('chapTitle'),
  chapSub: document.getElementById('chapSub'),
  scrub: document.getElementById('scrub'),
  tlFill: document.getElementById('tlFill'),
  ticks: document.getElementById('ticks'),
  timeLabel: document.getElementById('timeLabel'),
  btnPlay: document.getElementById('btnPlay'),
  playIcon: document.getElementById('playIcon'),
  btnPlayTxt: document.getElementById('btnPlayTxt'),
  btnReplay: document.getElementById('btnReplay'),
  btnSkip: document.getElementById('btnSkip'),
  btnFree: document.getElementById('btnFree'),
  btnFull: document.getElementById('btnFull'),
};

// chapter ticks once
for (const c of CHAPTERS) {
  const tick = document.createElement('div');
  tick.className = 'tick major';
  tick.style.left = `${(c.t0 / CAMERA_END) * 100}%`;
  ui.ticks.appendChild(tick);
}

function fmtTime(t) {
  const s = Math.max(0, Math.floor(t));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function updatePlayBtn() {
  if (playing || free.on) {
    ui.playIcon.innerHTML = '<path d="M7 5h3.2v14H7zM13.8 5H17v14h-3.2z"/>';
    ui.btnPlayTxt.textContent = 'Pause';
  } else {
    ui.playIcon.innerHTML = '<path d="M8 5v14l11-7z"/>';
    ui.btnPlayTxt.textContent = 'Play';
  }
}

function updateUI() {
  const c = chapterAt(tNow);
  ui.chapId.textContent = c.id;
  ui.chapTitle.textContent = c.title;
  ui.chapSub.textContent = c.sub;
  ui.scrub.value = tNow.toFixed(2);
  const p = `${(tNow / CAMERA_END) * 100}%`;
  ui.scrub.style.setProperty('--p', p);
  ui.tlFill.style.width = p;
  ui.timeLabel.textContent = `${fmtTime(tNow)} / ${fmtTime(CAMERA_END)}`;
  // title card on opening push
  if (ui.title) {
    let op = 0;
    if (tNow < 2.7) op = 1;
    else if (tNow < 5.8) {
      const k = 1 - (tNow - 2.7) / 3.1;
      op = k * k * (3 - 2 * k);
    }
    ui.title.style.opacity = op.toFixed(3);
  }
  updatePlayBtn();
}

function applyTimelineAt(t, doRender = true) {
  tNow = THREE.MathUtils.clamp(t, 0, CAMERA_END);
  if (!free.on) {
    applyCameraAt(camera, tNow);
  }
  revealUniforms.uRvTime.value = tNow;
  revealUniforms.uRvRadius.value = revealRadiusAt(tNow);
  revealUniforms.uRvCam.value.copy(camera.position);
  if (!NO_UPD) for (const fn of world.updaters) fn(tNow, camera);
  updateFxPixelScale();
  const wireGone = tNow >= 10.5;
  for (const w of wireLines) w.visible = !wireGone;
  if (doRender) renderFrame();
  updateUI();
}

function applyFreeCamera() {
  const cp = Math.cos(free.phi), sp = Math.sin(free.phi);
  const x = free.radius * sp * Math.sin(free.theta);
  const y = free.radius * cp;
  const z = free.radius * sp * Math.cos(free.theta);
  camera.position.set(free.target.x + x, free.target.y + y, free.target.z + z);
  camera.lookAt(free.target);
  camera.updateMatrixWorld(true);
  revealUniforms.uRvCam.value.copy(camera.position);
}

function renderFrame() {
  renderer.info.reset();
  const t0 = performance.now();
  if (DIRECT_ONLY) {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  } else {
    composer.render();
  }
  lastStats.calls = renderer.info.render.calls;
  lastStats.tris = renderer.info.render.triangles;
  lastStats.ms = performance.now() - t0;
}

function enterFreeLook() {
  if (free.on) return;
  const s = cameraStateAt(tNow);
  free.on = true;
  free.savedPlaying = playing;
  playing = false;
  free.target.copy(s.target);
  const off = s.pos.clone().sub(s.target);
  free.radius = off.length();
  free.theta = Math.atan2(off.x, off.z);
  free.phi = Math.acos(THREE.MathUtils.clamp(off.y / free.radius, -1, 1));
  document.body.classList.add('free-look');
  ui.btnFree.classList.add('active');
  updatePlayBtn();
  applyFreeCamera();
  renderFrame();
}

function exitFreeLook() {
  if (!free.on) return;
  free.on = false;
  document.body.classList.remove('free-look');
  ui.btnFree.classList.remove('active');
  playing = free.savedPlaying && tNow < CAMERA_END;
  applyTimelineAt(tNow, true);
  updatePlayBtn();
}

function setFreeFromTimeline() {
  if (!free.on) return;
  exitFreeLook(); enterFreeLook();
}

// ------------------------------------------------------------------ events
ui.btnPlay.addEventListener('click', () => {
  if (free.on) exitFreeLook();
  if (tNow >= CAMERA_END - 0.01) { tNow = 0; }
  playing = !playing;
  updatePlayBtn();
  if (playing) { lastMs = performance.now(); applyTimelineAt(tNow, true); }
  else renderFrame();
});
ui.btnReplay.addEventListener('click', () => {
  if (free.on) exitFreeLook();
  playing = true; tNow = 0; lastMs = performance.now();
  applyTimelineAt(0, true); updatePlayBtn();
});
ui.btnSkip.addEventListener('click', () => {
  if (free.on) exitFreeLook();
  playing = true; tNow = 14.2; lastMs = performance.now();
  applyTimelineAt(tNow, true); updatePlayBtn();
});
ui.btnFree.addEventListener('click', () => { free.on ? exitFreeLook() : enterFreeLook(); });
ui.btnFull.addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
});
ui.scrub.addEventListener('input', () => {
  if (free.on) exitFreeLook();
  playing = false;
  applyTimelineAt(parseFloat(ui.scrub.value), true);
  updatePlayBtn();
});

canvas.addEventListener('pointerdown', (e) => {
  if (!free.on) return;
  canvas.setPointerCapture(e.pointerId);
  canvas.dataset.drag = '1';
  canvas.dataset.lx = String(e.clientX); canvas.dataset.ly = String(e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
  if (!free.on || canvas.dataset.drag !== '1') return;
  const lx = parseFloat(canvas.dataset.lx || String(e.clientX));
  const ly = parseFloat(canvas.dataset.ly || String(e.clientY));
  const dx = e.clientX - lx, dy = e.clientY - ly;
  canvas.dataset.lx = String(e.clientX); canvas.dataset.ly = String(e.clientY);
  free.theta -= dx * 0.0052;
  free.phi = THREE.MathUtils.clamp(free.phi - dy * 0.0052, 0.10, 2.86);
  applyFreeCamera(); renderFrame();
});
canvas.addEventListener('pointerup', (e) => {
  canvas.dataset.drag = '0';
  if (canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
});
canvas.addEventListener('wheel', (e) => {
  if (!free.on) return;
  e.preventDefault();
  free.radius = THREE.MathUtils.clamp(free.radius * Math.exp(e.deltaY * 0.0011), 4, 2600);
  applyFreeCamera(); renderFrame();
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase();
  if (k === ' ') {
    e.preventDefault();
    ui.btnPlay.click();
  } else if (k === 'r') {
    ui.btnReplay.click();
  } else if (k === 'f') {
    ui.btnFree.click();
  } else if (free.on && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'q', 'e'].includes(k)) {
    e.preventDefault();
    const fw = new THREE.Vector3().subVectors(free.target, camera.position); fw.y = 0;
    if (fw.lengthSq() < 1e-6) fw.set(0, 0, -1);
    fw.normalize();
    const rt = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 1, 0)).normalize();
    const step = e.shiftKey ? 9 : 3.2;
    if (k === 'arrowup' || k === 'w') free.target.addScaledVector(fw, step);
    if (k === 'arrowdown' || k === 's') free.target.addScaledVector(fw, -step);
    if (k === 'arrowright' || k === 'd') free.target.addScaledVector(rt, step);
    if (k === 'arrowleft' || k === 'a') free.target.addScaledVector(rt, -step);
    if (k === 'q') free.target.y -= step;
    if (k === 'e') free.target.y += step;
    applyFreeCamera(); renderFrame();
  } else if (k === 's') {
    ui.btnSkip.click();
  }
});

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  updateFxPixelScale();
  renderFrame();
}
window.addEventListener('resize', onResize);

// -------------------------------------------------------------------- loop
function tickFrame(now) {
  const dt = Math.min((now - lastMs) / 1000, 0.05);
  lastMs = now;
  if (playing && !free.on) {
    tNow += dt;
    if (tNow >= CAMERA_END) {
      tNow = CAMERA_END;
      playing = false;
    }
    applyTimelineAt(tNow, true);
  } else if (free.on) {
    applyFreeCamera();
    renderFrame();
  }
  requestAnimationFrame(tickFrame);
}

// ---------------------------------------------------------------- boot / API
async function boot() {
  // initial evaluation + a first render to compile every shader before revealing
  applyTimelineAt(tNow, false);
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  } catch (err) {
    console.warn('compileAsync failed (continuing):', err?.message || err);
  }
  renderFrame();
  booted = true;
  document.body.classList.add('ready');
  updateUI();
  window.__spaceport.ready = true;

  // performance sampling over 12 frames for diagnostics (non-blocking)
  setTimeout(() => {
    let frames = 0; const start = performance.now();
    const sampler = () => {
      frames++;
      if (frames < 12) requestAnimationFrame(sampler);
      else {
        const ms = performance.now() - start;
        window.__spaceport.stats = { ...lastStats, avgFrameMs: ms / frames, fps: 1000 * frames / ms };
      }
    };
    requestAnimationFrame(sampler);
  }, 60);
  requestAnimationFrame(tickFrame);
}

window.__spaceport = {
  ready: false,
  stats: null,
  scene, camera, renderer, composer, world,
  setTime(t) {
    if (free.on) exitFreeLook();
    playing = false;
    applyTimelineAt(parseFloat(t), true);
    updatePlayBtn();
  },
  setFree(on) { on ? enterFreeLook() : exitFreeLook(); },
  render() { renderFrame(); },
  getTime() { return tNow; },
  revealUniforms,
  cameraStateAt,
};

boot();