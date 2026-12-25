import * as THREE from 'three';
import { chamferBox, wedgeGeom, trussGeom, ringGeom, mergeGeoms, DETAIL_GEOM, addLouver, addBracket } from './hardSurface.js';

// Local-space parts of a streamlined orbital shuttle (nose at -X, tail at +X).
export function shuttleParts() {
  const P = [];
  const add = (mat, geom, x, y, z, rx = 0, ry = 0, rz = 0) => P.push({ mat, geom, x, y, z, rx, ry, rz });

  // nose & cockpit
  add('ceramicBright', chamferBox(7.0, 2.0, 4.0, 0.65), -16.6, 3.15, 0);
  add('ceramicBlue', chamferBox(2.4, 0.6, 3.0, 0.22), -19.6, 2.6, 0);
  add('glassCockpit', chamferBox(3.6, 1.0, 4.4, 0.42), -15.2, 4.25, 0, 0, 0, 0);
  add('ceramicBlue', chamferBox(3.9, 0.28, 4.7, 0.2), -15.1, 4.86, 0);
  add('neonCyanSoft', chamferBox(0.16, 0.18, 2.6, 0.04), -12.6, 4.42, 0);
  // fuselage & belly
  add('ceramicBright', chamferBox(26, 3.3, 6.6, 1.0), 0, 3.55, 0);
  add('ceramicBlue', chamferBox(24, 1.6, 5.8, 0.75), 0, 1.75, 0);
  add('ceramicBright', chamferBox(8.2, 2.3, 5.0, 0.65), 13.6, 3.25, 0);
  add('ceramicBlue', chamferBox(19, 0.70, 1.5, 0.3), 4.5, 5.45, 0);
  add('neonCyanSoft', chamferBox(17.5, 0.14, 0.34, 0.04), 4.5, 5.92, 0);
  // hull cyan strips & dark panel accents
  add('neonCyanSoft', chamferBox(19.5, 0.14, 0.18, 0.03), 0.5, 2.72, 3.34);
  add('neonCyanSoft', chamferBox(19.5, 0.14, 0.18, 0.03), 0.5, 2.72, -3.34);
  add('steelDark', chamferBox(4.0, 0.5, 0.18, 0.08), 1.0, 4.25, 3.36);
  add('steelDark', chamferBox(4.0, 0.5, 0.18, 0.08), 1.0, 4.25, -3.36);
  add('amberPaint', chamferBox(3.2, 0.18, 0.2, 0.05), -7.2, 3.9, 3.4);
  add('amberPaint', chamferBox(3.2, 0.18, 0.2, 0.05), -7.2, 3.9, -3.4);
  // warm passenger windows
  for (const z of [3.36, -3.36]) {
    for (let i = 0; i < 6; i++) {
      add('warmWindow', chamferBox(2.0, 0.52, 0.15, 0.06), -8.5 + i * 2.2, 3.85, z);
    }
  }
  // swept wings
  add('ceramicBright', chamferBox(13.0, 0.34, 8.4, 0.48), 4.0, 2.95, 6.4, 0, -0.46, 0.06);
  add('ceramicBright', chamferBox(13.0, 0.34, 8.4, 0.48), 4.0, 2.95, -6.4, 0, 0.46, -0.06);
  add('ceramicBlue', chamferBox(8.0, 0.45, 2.2, 0.25), 6.2, 3.15, 4.1, 0, -0.32, 0.05);
  add('ceramicBlue', chamferBox(8.0, 0.45, 2.2, 0.25), 6.2, 3.15, -4.1, 0, 0.32, -0.05);
  add('neonCyanSoft', chamferBox(8.6, 0.12, 0.28, 0.03), 4.3, 3.16, 9.9, 0, -0.46, 0.06);
  add('neonCyanSoft', chamferBox(8.6, 0.12, 0.28, 0.03), 4.3, 3.16, -9.9, 0, 0.46, -0.06);
  // winglets / tail fins — warm accents restrained to fins & tips
  add('vermilionPaint', wedgeGeom(5.2, 2.8, 0.34), 13.8, 3.15, 10.7, 0, 0, -0.22);
  add('vermilionPaint', wedgeGeom(5.2, 2.8, 0.34), 13.8, 3.15, -10.7, 0, 0, 0.22);
  add('amberPaint', chamferBox(1.6, 0.32, 0.4, 0.08), 14.9, 5.2, 10.9);
  add('amberPaint', chamferBox(1.6, 0.32, 0.4, 0.08), 14.9, 5.2, -10.9);
  // dorsal fin
  add('vermilionPaint', wedgeGeom(9.5, 5.4, 0.42), 13.2, 5.8, 0, 0, 0, -0.20);
  add('amberPaint', chamferBox(2.4, 0.34, 0.46, 0.08), 13.0, 10.9, 0, 0, 0, -0.20);
  add('steelDark', chamferBox(5.5, 0.3, 0.5, 0.1), 14.0, 5.95, 0);
  // horizontal stabilizers
  add('ceramicBright', chamferBox(4.4, 0.26, 3.8, 0.28), 16.0, 3.55, 5.6, 0, 0.62, 0);
  add('ceramicBright', chamferBox(4.4, 0.26, 3.8, 0.28), 16.0, 3.55, -5.6, 0, -0.62, 0);
  // engine pods with cyan exhaust rings
  for (const z of [2.95, -2.95]) {
    add('ceramicBlue', chamferBox(5.4, 1.8, 1.9, 0.7), 14.6, 3.35, z);
    add('steelDark', chamferBox(1.3, 1.6, 1.7, 0.3), 17.4, 3.3, z);
    const noz = new THREE.CylinderGeometry(0.70, 0.78, 0.7, 12);
    add('steelDark', noz, 18.1, 3.3, z, 0, 0, Math.PI / 2);
    const glow = new THREE.CylinderGeometry(0.56, 0.6, 0.18, 12);
    add('neonCyan', glow, 18.35, 3.3, z, 0, 0, Math.PI / 2);
    add('steelDark', chamferBox(2.0, 0.35, 1.9, 0.1), 2.0, 3.15, z);
  }
  // landing skids & struts
  for (const z of [2.3, -2.3]) {
    add('steelDark', chamferBox(17.0, 0.34, 0.6, 0.1), 0.2, 0.34, z);
    add('trussLight', chamferBox(0.42, 1.25, 0.42, 0.08), -5.8, 1.0, z);
    add('trussLight', chamferBox(0.42, 1.25, 0.42, 0.08), 6.2, 1.0, z);
    add('amberPaint', chamferBox(1.5, 0.2, 0.28, 0.05), -5.8, 1.7, z);
  }
  // docking door frame at nose front (x = -20.15) and trim lines
  add('steelDark', chamferBox(0.42, 2.9, 2.5, 0.28), -20.02, 3.25, 0);
  add('neonCyanSoft', chamferBox(0.1, 3.1, 0.16, 0.02), -20.22, 3.25, 1.32);
  add('neonCyanSoft', chamferBox(0.1, 3.1, 0.16, 0.02), -20.22, 3.25, -1.32);
  add('neonCyanSoft', chamferBox(0.1, 0.16, 2.8, 0.02), -20.22, 4.85, 0);
  add('glassCockpit', chamferBox(0.14, 2.2, 1.9, 0.1), -20.20, 3.2, 0);
  // belly cyan under-glow
  add('neonCyan', chamferBox(9.0, 0.14, 0.4, 0.03), 0, 1.04, 0);
  return P;
}

function addParts(b, region, worldMat, parts) {
  for (const p of parts) {
    const lm = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rx, p.ry, p.rz, 'XYZ'));
    lm.setPosition(p.x, p.y, p.z);
    b.add(region, p.mat, p.geom, 0, 0, 0, {
      matrix: new THREE.Matrix4().multiplyMatrices(worldMat, lm),
      bevelApplied: false,
    });
  }
}

export function shuttleMatrix(cx, cy, cz, ry = 0, scale = 1) {
  const m = new THREE.Matrix4().makeRotationY(ry);
  m.scale(new THREE.Vector3(scale, scale, scale));
  m.setPosition(cx, cy, cz);
  return m;
}

// Build a glass jet bridge along +X at fixed z. deckTop is the floor surface height.
function addJetBridge(world, region, x0, x1, z, opts = {}) {
  const { b, inst } = world;
  const floorTop = opts.floorTop ?? 7.45;
  const L = x1 - x0;
  const cx = (x0 + x1) / 2;
  const tubeH = 6.1, tubeW = 7.6;
  // floor slab
  b.addBox(region, 'ceramic', L, 0.42, tubeW, cx, floorTop - 0.21, z, { bevel: 0.18 });
  // floor surfaces: dark walkway, cyan lane strip, warm border lights
  b.addBox(region, 'deckDark', L - 0.6, 0.07, 3.0, cx, floorTop + 0.04, z, { bevel: 0.02 });
  b.addBox(region, 'neonCyanSoft', L - 0.8, 0.06, 0.28, cx, floorTop + 0.075, z, { bevel: 0.02 });
  b.addBox(region, 'warmLight', L - 1.0, 0.05, 0.24, cx, floorTop + 0.08, z + tubeW / 2 - 0.42, { bevel: 0.02 });
  b.addBox(region, 'warmLight', L - 1.0, 0.05, 0.24, cx, floorTop + 0.08, z - tubeW / 2 + 0.42, { bevel: 0.02 });
  // layered glass side panes (outer + inner) and skylight roof panes
  const paneY = floorTop + tubeH / 2 + 0.15;
  for (const s of [1, -1]) {
    b.addBox(region, 'glass', L - 0.2, tubeH, 0.12, cx, paneY, z + s * (tubeW / 2 + 0.06), { bevel: 0.03 });
    b.addBox(region, 'glassFrost', L - 0.2, tubeH - 0.5, 0.08, cx, paneY, z + s * (tubeW / 2 - 0.16), { bevel: 0.02 });
    // backing structural frame at the lower edge (glass-to-backing depth offset)
    b.addBox(region, 'ceramicBlue', L - 0.1, 0.34, 0.34, cx, floorTop + 0.18, z + s * (tubeW / 2 + 0.14), { bevel: 0.08 });
  }
  const roofY = floorTop + tubeH;
  b.addBox(region, 'glass', L - 0.3, 0.10, tubeW - 0.3, cx, roofY + 0.06, z, { bevel: 0.02 });
  b.addBox(region, 'glass', L - 0.3, 0.06, tubeW - 1.0, cx, roofY - 0.12, z, { bevel: 0.02 });
  // neon roof ridge and edge strips
  b.addBox(region, 'neonCyan', L - 0.6, 0.14, 0.3, cx, roofY + 0.20, z, { bevel: 0.05 });
  b.addBox(region, 'neonCyanSoft', L - 0.4, 0.10, 0.24, cx, roofY + 0.13, z + tubeW / 2 - 0.08, { bevel: 0.03 });
  b.addBox(region, 'neonCyanSoft', L - 0.4, 0.10, 0.24, cx, roofY + 0.13, z - tubeW / 2 + 0.08, { bevel: 0.03 });
  // structural ribs (outside glass, clear of centre camera corridor)
  const ribs = Math.max(4, Math.round(L / 4.2));
  for (let i = 0; i <= ribs; i++) {
    const x = x0 + (L * i) / ribs;
    const mat = i % 2 === 0 ? 'ceramicBlue' : 'trussLight';
    for (const s of [1, -1]) {
      b.addBox(region, mat, 0.36, tubeH + 1.1, 0.42, x, paneY + 0.05, z + s * (tubeW / 2 + 0.36), { bevel: 0.1 });
      b.addBox(region, 'neonCyanSoft', 0.16, tubeH - 1.2, 0.14, x + 0.2, paneY, z + s * (tubeW / 2 + 0.60), { bevel: 0.04 });
      addBracket(b, region, 'truss', x, floorTop - 1.0, z + s * (tubeW / 2 + 0.25), 2.4, 1.6, 0.3, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0.1);
    }
    b.addBox(region, mat, 0.36, 0.38, tubeW + 1.3, x, roofY + 0.30, z, { bevel: 0.1 });
    // arch cross-braces over roof (well above camera)
    b.addBox(region, 'trussLight', 0.18, 0.18, tubeW + 0.9, x, roofY + 0.65, z, { bevel: 0.04 });
    if (i % 2 === 0) {
      b.addBox(region, 'warmLight', 0.9, 0.08, 0.3, x + 0.5, roofY - 0.35, z + 1.9, { bevel: 0.02 });
      b.addBox(region, 'warmLight', 0.9, 0.08, 0.3, x + 0.5, roofY - 0.35, z - 1.9, { bevel: 0.02 });
    }
  }
  // under-deck truss girder + support pier
  const girder = trussGeom(L - 1.0, tubeW - 1.2, 1.5, Math.max(3, Math.round(L / 4.5)), { chord: 0.26, brace: 0.1 });
  b.add(region, 'truss', girder, cx, floorTop - 1.15, z, { bevelApplied: true });
  // bogie wheels for movable jet bridge
  for (const wx of [x0 + L * 0.22, x0 + L * 0.78]) {
    b.addBox(region, 'steelDark', 1.2, 0.5, 0.5, wx, floorTop - 0.95, z + tubeW / 2 - 0.4, { bevel: 0.1 });
    b.addBox(region, 'steelDark', 1.2, 0.5, 0.5, wx, floorTop - 0.95, z - tubeW / 2 + 0.4, { bevel: 0.1 });
  }
  // guide lamps along walkway floor edges (instanced)
  const nLamps = Math.max(3, Math.round(L / 3.6));
  for (let i = 0; i <= nLamps; i++) {
    const x = x0 + 1.0 + (L - 2.0) * i / nLamps;
    inst.addAt('laneLight', DETAIL_GEOM.padLight, 'neonCyanSoft', x, floorTop + 0.12, z + tubeW / 2 - 0.55);
    inst.addAt('laneLight', DETAIL_GEOM.padLight, 'neonCyanSoft', x, floorTop + 0.12, z - tubeW / 2 + 0.55);
  }
  // support column beneath bridge mid-span (outside corridor, below floor)
  if (opts.pier) {
    const px = opts.pier;
    b.addTruss(region, 'truss', new THREE.Vector3(px, floorTop - 2.1, z), new THREE.Vector3(px, 0.1, z), 3.6, 2.8, 4, { chord: 0.34, brace: 0.14 });
    b.addBox(region, 'keelDark', 4.4, 0.6, 4.4, px, 0.35, z, { bevel: 0.2 });
    for (const s of [1, -1]) {
      b.addTruss(region, 'trussLight', new THREE.Vector3(px, floorTop - 1.2, z), new THREE.Vector3(px + 5, floorTop - 1.2, z + s * 3.2), 0.7, 0.7, 2, { chord: 0.2, brace: 0.08 });
    }
  }
}

export function buildTerminal(world) {
  const { b, inst, mats, scene, anchors } = world;
  const R = 'terminal';
  const CX = 133, CZ = 0;
  const floorY = 0.12;

  // ---------------------------------------------------------------- base floor
  const slab = chamferBox(94, 0.7, 84, 0.5);
  b.add(R, 'ceramic', slab, CX, 0.15, CZ);
  // interior paved floor (main hall) at y=0.52 top
  const hallFloor = chamferBox(84, 0.12, 54, 0.08);
  b.add(R, 'deckDark', hallFloor, CX, 0.56, 0);
  // warm café floor zone
  b.add(R, 'pavingWarm', chamferBox(35, 0.10, 9.2, 0.06), 145, 0.63, 9.6);
  // centre walkway tile band
  b.add(R, 'deck', chamferBox(84, 0.08, 6.2, 0.04), CX, 0.63, 0);
  b.add(R, 'neonCyanSoft', chamferBox(83, 0.06, 0.26, 0.02), CX, 0.70, 4.6);
  b.add(R, 'neonCyanSoft', chamferBox(83, 0.06, 0.26, 0.02), CX, 0.70, -4.6);
  // floor directional chevrons
  for (const x of [96, 104, 150, 162]) {
    for (const off of [-1.0, 0, 1.0]) {
      b.addBox(R, 'neonCyanSoft', 2.0, 0.06, 0.24, x - off * 0.8, 0.71, off, { ry: off > 0 ? Math.PI / 4 : -Math.PI / 4, bevel: 0.01 });
    }
  }

  // ------------------------------------------------------------ west facade
  // opening: z in [-7.2, 7.2], y up to 14.6 ; wall thickness 1.8 centred x=87
  const FX = 86.0, wallW = 1.8, wallH = 19.4;
  for (const s of [1, -1]) {
    const zc = s * ((42 + 7.6) / 2); // 24.8
    const len = 42 - 7.6;
    b.addBox(R, 'ceramic', wallW, wallH, len, FX, floorY + wallH / 2, zc, { bevel: 0.55 });
    b.addBox(R, 'ceramicBlue', 0.6, 14.0, len - 2.0, FX - 0.72, 10.0, zc, { bevel: 0.35 });
    b.addBox(R, 'neonCyan', 0.18, 12.6, 0.46, FX - 0.95, 8.0, zc + s * 3.0, { bevel: 0.08 });
    // truss brackets at intervals
    for (const dz of [-8, 0, 8]) addBracket(b, R, 'steelDark', FX - 0.9, 5.8, zc + dz, 2.2, 1.8, 0.34, -Math.PI / 2, 0);
    // louver vents on upper facade
    addLouver(b, R, mats, FX - 0.82, 14.6, zc - s * 1.5, 6.0, 3.2, 0.9, -Math.PI / 2, { frame: 'ceramicBlue', slat: 'steel' });
    addBracket(b, R, 'truss', FX - 1.5, 2.0, zc + s * 9, 3.2, 2.2, 0.4, -Math.PI / 2, 0);
  }
  // lintel above west gate
  b.addBox(R, 'ceramic', wallW + 0.3, 5.2, 15.2, FX, 14.9 + 2.6, 0, { bevel: 0.55 });
  b.addBox(R, 'ceramicBlue', 0.6, 3.2, 12.8, FX - 0.78, 16.4, 0, { bevel: 0.35 });
  b.addBox(R, 'neonCyan', 0.18, 0.46, 13.2, FX - 0.98, 18.4, 0, { bevel: 0.08 });
  b.addBox(R, 'neonCyanSoft', 0.14, 1.2, 13.6, FX - 0.96, 15.2, 0, { bevel: 0.06 });
  // gate frame pylons (outside corridor) and header
  for (const s of [1, -1]) {
    b.addBox(R, 'ceramicBright', 1.2, 14.4, 0.62, FX - 1.25, 7.3, s * 7.6, { bevel: 0.2 });
    b.addBox(R, 'neonCyan', 0.14, 12.8, 0.16, FX - 1.2, 7.3, s * 7.42, { bevel: 0.04 });
    b.addBox(R, 'steelDark', 0.5, 1.2, 0.7, FX - 1.25, 0.7, s * 7.6, { bevel: 0.12 });
  }
  b.addBox(R, 'trussLight', 0.9, 0.8, 15.4, FX + 0.35, 14.7, 0, { bevel: 0.18 });
  b.addLabel(R, 'CYAN ORBITAL SPACEPORT', { bg: '#0b1d23', fg: '#f4feff', accent: '#43ecff', size: 76, sub: 'TERMINAL A  //  CONCOURSE 04' }, 9.2, 2.3, FX - 1.15, 17.4, 0, { ry: -Math.PI / 2 });
  // entry portal ceiling glow strip (header interior, above camera path)
  b.addBox(R, 'warmCeiling', 2.2, 0.14, 12.0, FX + 2.0, 14.3, 0, { bevel: 0.06 });
  b.addBox(R, 'neonCyan', 0.26, 0.3, 13.0, FX + 1.0, 14.68, 0, { bevel: 0.08 });

  // ------------------------------------------------------------ east facade
  const EX = 180.0;
  const eastSegs = [
    { z0: -42, z1: -30 }, { z0: -24, z1: -7.6 }, { z0: 7.6, z1: 24 }, { z0: 30, z1: 42 },
  ];
  for (const sg of eastSegs) {
    const len = sg.z1 - sg.z0, zc = (sg.z0 + sg.z1) / 2;
    b.addBox(R, 'ceramic', wallW, wallH, len, EX, floorY + wallH / 2, zc, { bevel: 0.5 });
    b.addBox(R, 'ceramicBlue', 0.6, 12.0, len - 1.6, EX + 0.72, 10.5, zc, { bevel: 0.32 });
    b.addBox(R, 'neonCyan', 0.16, 11.4, 0.42, EX + 0.95, 9.5, zc + 1.8, { bevel: 0.07 });
    if (len > 8) addLouver(b, R, mats, EX + 0.82, 15.0, zc, Math.min(5.6, len - 2), 2.8, 0.85, Math.PI / 2, { frame: 'ceramicBlue', slat: 'steel' });
  }
  // lintels over central gate (z ±7.6) and side gates (z ±27, opening z 24..30, y 6.0..13.2)
  b.addBox(R, 'ceramic', wallW + 0.25, 5.3, 15.2, EX, 14.9 + 2.65, 0, { bevel: 0.55 });
  b.addBox(R, 'neonCyanSoft', 0.14, 1.0, 13.4, EX + 0.95, 15.2, 0, { bevel: 0.06 });
  for (const s of [1, -1]) {
    b.addBox(R, 'ceramic', wallW + 0.2, 7.0, 6.0, EX, 16.9, s * 27, { bevel: 0.45 }); // lintel y 13.4..20.4
    b.addBox(R, 'ceramic', wallW + 0.2, 5.8, 6.0, EX, floorY + 2.9 + 0.1, s * 27, { bevel: 0.4 }); // sill y 0.1..6.0
    b.addBox(R, 'neonCyan', 0.15, 0.34, 5.2, EX + 0.9, 13.3, s * 27, { bevel: 0.06 });
    b.addBox(R, 'neonCyan', 0.15, 0.34, 5.2, EX + 0.9, 6.1, s * 27, { bevel: 0.06 });
  }
  b.addLabel(R, 'GATE 04  →  TRIDENT', { bg: '#0c1d23', fg: '#eafeff', accent: '#ffbf5c', size: 76 }, 6.0, 1.5, EX + 1.05, 17.6, 0, { ry: Math.PI / 2 });

  // ------------------------------------------------- north / south curtain walls
  for (const s of [1, -1]) {
    const Z = s * 42;
    // base wall
    b.addBox(R, 'ceramic', 93, 3.2, 1.8, CX, floorY + 1.6, Z, { bevel: 0.45 });
    b.addBox(R, 'ceramicBlue', 93, 0.5, 2.1, CX, 3.4, Z + s * 0.2, { bevel: 0.2 });
    b.addBox(R, 'neonCyanSoft', 91, 0.12, 0.3, CX, 3.65, Z + s * 0.5, { bevel: 0.04 });
    // layered glass curtain wall (outer, inner pane, backing tint) from y 3.6..19.2
    b.addBox(R, 'glass', 91.5, 15.6, 0.12, CX, 11.4, Z, { bevel: 0.03 });
    b.addBox(R, 'glassFrost', 91.5, 15.0, 0.09, CX, 11.4, Z - s * 0.18, { bevel: 0.03 });
    b.addBox(R, 'glassDark', 91.0, 14.8, 0.10, CX, 11.4, Z - s * 0.34, { bevel: 0.03 });
    // horizontal ceramic bands
    for (const y of [6.2, 11.3, 17.9]) b.addBox(R, 'ceramic', 92.5, 0.52, 0.55, CX, y, Z + s * 0.28, { bevel: 0.16 });
    // mullions
    for (let x = 89.5; x <= 178.5; x += 5.15) {
      b.addBox(R, 'trussLight', 0.34, 15.8, 0.46, x, 11.4, Z + s * 0.34, { bevel: 0.08 });
      b.addBox(R, 'steel', 0.2, 15.8, 0.18, x, 11.4, Z + s * 0.58, { bevel: 0.04 });
      if (Math.round((x - 89.5) / 5.15) % 2 === 1) addBracket(b, R, 'truss', x, 5.0, Z + s * 0.8, 1.6, 1.3, 0.3, s * Math.PI / 2, 0);
    }
    // vertical fins outside facade for streamlined rhythm
    for (let x = 96; x <= 174; x += 13) {
      b.addBox(R, 'ceramicBright', 1.3, 17.0, 1.5, x, 12.6, Z + s * 1.4, { bevel: 0.4 });
      b.addBox(R, 'neonCyan', 0.18, 15.2, 0.32, x, 12.2, Z + s * 2.15, { bevel: 0.06 });
      b.addBox(R, 'truss', 1.8, 0.8, 2.2, x, 3.9, Z + s * 1.6, { bevel: 0.2 });
    }
    // warm banners hanging on the glass curtain wall
    const banners = [
      ['bannerAmber', 103], ['bannerVermilion', 122], ['bannerYellow', 141], ['bannerAmber', 160],
    ];
    for (const [mat, x] of banners) {
      b.add(R, mat, new THREE.PlaneGeometry(2.0, 7.2), x, 13.2, Z + s * 0.95, { ry: s > 0 ? 0 : Math.PI });
      b.addBox(R, 'steelDark', 2.5, 0.16, 0.2, x, 16.95, Z + s * 1.0, { bevel: 0.05 });
      b.addBox(R, 'steelDark', 2.5, 0.16, 0.2, x, 9.45, Z + s * 1.0, { bevel: 0.05 });
      b.addBox(R, 'amberEmissive', 0.2, 0.2, 0.2, x - 1.28, 16.95, Z + s * 1.25, { bevel: 0.05 });
      b.addBox(R, 'neonCyanSoft', 0.16, 7.0, 0.16, x - 1.16, 13.2, Z + s * 1.1, { bevel: 0.04 });
    }
  }

  // ------------------------------------------------------------------ roof
  b.addBox(R, 'ceramicBlue', 97, 1.5, 85, CX, 20.0, 0, { bevel: 0.5 });
  b.addBox(R, 'ceramicBright', 98, 1.7, 86, CX, 21.5, 0, { bevel: 1.1 });
  b.addBox(R, 'ceramicBlue', 90, 0.9, 22, CX, 22.9, 0, { bevel: 0.7 });
  b.addBox(R, 'glass', 84, 0.25, 10, CX, 23.42, 0, { bevel: 0.1 });
  b.addBox(R, 'neonCyan', 84, 0.16, 0.42, CX, 23.66, 5.2, { bevel: 0.06 });
  b.addBox(R, 'neonCyan', 84, 0.16, 0.42, CX, 23.66, -5.2, { bevel: 0.06 });
  b.addBox(R, 'neonCyanSoft', 96, 0.16, 0.36, CX, 20.58, 43.1, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 96, 0.16, 0.36, CX, 20.58, -43.1, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 97, 0.16, 0.36, CX - 48.2, 20.58, 0, { bevel: 0.05, ry: Math.PI / 2 });
  b.addBox(R, 'neonCyanSoft', 97, 0.16, 0.36, CX + 48.2, 20.58, 0, { bevel: 0.05, ry: Math.PI / 2 });
  // aerodynamic roof ribs spanning z
  for (let x = 92; x <= 174; x += 10.2) {
    b.addBox(R, 'trussLight', 0.34, 0.32, 77, x, 22.62, 0, { bevel: 0.08 });
    b.addBox(R, 'ceramicBlue', 2.0, 1.2, 12, x, 23.2, 34.5, { bevel: 0.35, rx: 0.12 });
    b.addBox(R, 'ceramicBlue', 2.0, 1.2, 12, x, 23.2, -34.5, { bevel: 0.35, rx: -0.12 });
  }
  // roof edge mechanical: louver blocks, vents, antenna mast
  addLouver(b, R, mats, 112, 22.9, 33.0, 7.0, 2.4, 1.2, 0, { frame: 'ceramicBlue', slat: 'steel' });
  addLouver(b, R, mats, 155, 22.9, -33.0, 7.0, 2.4, 1.2, 0, { frame: 'ceramicBlue', slat: 'steel' });
  b.addBox(R, 'ceramicBlue', 5.0, 1.0, 4.6, 96, 23.2, 24.0, { bevel: 0.3 });
  b.addBox(R, 'steelDark', 3.6, 0.3, 3.2, 96, 23.85, 24.0, { bevel: 0.1 });
  addLouver(b, R, mats, 96, 23.2, 20.6, 3.6, 1.6, 0.5, 0, { frame: 'steelDark', slat: 'steel' });
  b.addBox(R, 'ceramicBlue', 5.0, 1.0, 4.6, 168, 23.2, -24.0, { bevel: 0.3 });
  // antenna mast & beacon
  b.addTruss(R, 'truss', new THREE.Vector3(172, 23.3, 20), new THREE.Vector3(172, 33.5, 20), 0.7, 0.7, 4, { chord: 0.24, brace: 0.1 });
  b.addBox(R, 'ceramicBright', 1.6, 0.5, 1.6, 172, 33.8, 20, { bevel: 0.16 });
  b.addBox(R, 'vermilionEmissive', 0.5, 0.5, 0.5, 172, 34.25, 20, { bevel: 0.12 });
  b.addBox(R, 'ceramicBlue', 2.6, 1.4, 2.6, 100, 23.3, -22, { bevel: 0.3 });
  b.addBox(R, 'neonCyanSoft', 2.2, 0.12, 0.34, 100, 24.05, -22, { bevel: 0.04 });
  // rooftop "terminal" lettering sign facing south (seen in overview)
  b.addLabel(R, 'CYAN ORBITAL  //  TERMINAL A', { bg: '#0b1d23', fg: '#f4feff', accent: '#45edff', size: 80 }, 14.0, 3.5, 133, 24.0, 41.5, { ry: 0, rx: 0 });

  // -------------------------------------------------------------- interior hall
  const ceilingY = 18.6;
  b.addBox(R, 'deckDark', 85, 0.3, 48, CX, 18.95, 0, { bevel: 0.1 });
  b.addBox(R, 'deckDark', 84, 0.3, 17, CX, 18.95, 33.0, { bevel: 0.1 });
  b.addBox(R, 'deckDark', 84, 0.3, 17, CX, 18.95, -33.0, { bevel: 0.1 });
  // ceiling beams & warm luminous coffers
  for (let x = 91; x <= 176; x += 7.1) {
    b.addBox(R, 'truss', 0.44, 0.7, 36, x, ceilingY + 0.25, 0, { bevel: 0.1 });
    b.addBox(R, 'ceramicBlue', 0.3, 0.3, 34, x, ceilingY - 0.12, 0, { bevel: 0.06 });
  }
  for (const z of [-15.2, 0, 15.2]) {
    b.addBox(R, 'trussLight', 86, 0.5, 0.5, CX, ceilingY + 0.3, z, { bevel: 0.1 });
  }
  for (const [x, w] of [[100, 11], [114, 11], [128, 10], [146, 18], [166, 10]]) {
    b.addBox(R, 'warmCeiling', w, 0.14, 7.4, x, ceilingY - 0.22, 0, { bevel: 0.06 });
    b.addBox(R, 'warmCeiling', w - 1.2, 0.08, 2.0, x, ceilingY - 0.16, 12.2, { bevel: 0.03 });
    b.addBox(R, 'warmCeiling', w - 1.2, 0.08, 2.0, x, ceilingY - 0.16, -12.2, { bevel: 0.03 });
  }
  // side mezzanine floors (two-storey wings)
  for (const s of [1, -1]) {
    b.addBox(R, 'ceramic', 84, 0.45, 17, CX, 9.35, s * 32.0, { bevel: 0.22 });
    b.addBox(R, 'warmCeiling', 80, 0.12, 9.0, CX, 9.62, s * 30.0, { bevel: 0.05 });
    // mezzanine railing & glass balustrade along inner edge
    b.addBox(R, 'glassFrost', 84, 1.1, 0.12, CX, 10.45, s * 23.7, { bevel: 0.03 });
    b.addBox(R, 'steel', 85, 0.16, 0.22, CX, 11.05, s * 23.7, { bevel: 0.05 });
    for (let x = 92; x <= 176; x += 4.2) {
      inst.addAt('railPost', DETAIL_GEOM.railPost, 'whiteTrim', x, 10.45, s * 23.8, { sy: 0.72 });
      inst.addAt('railCap', DETAIL_GEOM.railGlow, 'neonCyanSoft', x, 11.12, s * 23.8, { sy: 0.9 });
    }
    // upper-level shop fronts & warm window bands
    for (let x = 94; x <= 172; x += 13) {
      b.addBox(R, 'ceramicBlue', 8.4, 4.2, 2.0, x, 11.8, s * 38.2, { bevel: 0.4 });
      b.addBox(R, 'warmWindow', 6.4, 2.4, 0.16, x, 11.0, s * 39.25, { bevel: 0.08 });
      b.addBox(R, 'awning', 7.4, 1.1, 1.5, x, 12.8, s * 38.9, { ry: s > 0 ? 0 : 0, rx: s * 0.5, bevel: 0.1 });
      b.addBox(R, 'neonCyanSoft', 6.8, 0.12, 0.2, x, 13.8, s * 39.4, { bevel: 0.04 });
    }
    // escalators from ground to mezzanine near both ends (clear of camera corridor)
    for (const ex of [98, 168]) {
      const g = chamferBox(10.0, 0.35, 2.3, 0.12);
      b.add(R, 'steel', g, ex, 4.6, s * 20.6, { rz: s * 0.74, ry: 0 });
      b.add(R, 'glassFrost', chamferBox(10.0, 0.9, 0.14, 0.03), ex, 5.0, s * 21.8, { rz: s * 0.74 });
      b.addBox(R, 'neonCyanSoft', 0.3, 0.15, 2.4, ex - 4.2, 0.8, s * 20.4, { bevel: 0.04 });
      b.addBox(R, 'trussLight', 10.4, 0.3, 2.6, ex, 4.3, s * 20.6, { rz: s * 0.74, bevel: 0.08 });
    }
  }
  // streamlined columns (outside corridors) with cyan ring accents
  for (let x = 98; x <= 172; x += 14.5) {
    for (const s of [1, -1]) {
      const z = s * 20.4;
      b.addBox(R, 'ceramicBright', 1.55, ceilingY - 0.7, 1.55, x, ceilingY / 2 + 0.3, z, { bevel: 0.45 });
      b.addBox(R, 'ceramicBlue', 1.95, 0.4, 1.95, x, 0.65, z, { bevel: 0.22 });
      b.addBox(R, 'neonCyanSoft', 1.68, 0.16, 1.68, x, 9.2, z, { bevel: 0.06 });
      b.addBox(R, 'steelDark', 1.35, 2.6, 1.35, x, 2.1, z, { bevel: 0.25 });
      addBracket(b, R, 'truss', x, ceilingY - 1.1, z, 2.5, 1.8, 0.3, s > 0 ? 0.4 : -0.4, 0);
    }
    // ceiling truss arches spanning hall at y ~18
    b.addTruss(R, 'trussLight', new THREE.Vector3(x, ceilingY - 0.8, -22.5), new THREE.Vector3(x, ceilingY + 0.2, 22.5), 0.6, 0.6, 6, { chord: 0.2, brace: 0.08 });
  }

  // ------------------------------------------------------------ check-in islands
  const checkRows = ['CHECK-IN 01', 'CHECK-IN 02', 'CHECK-IN 03', 'CHECK-IN 04'];
  const checkZ = 10.7;
  for (const [x, z, n] of [[101, -checkZ, 1], [116, -checkZ, 2], [131, -checkZ, 3], [148, -checkZ, 4], [164, -checkZ, 1], [101, checkZ, 2], [114, checkZ, 3], [164, checkZ, 4]]) {
    // streamline organic counter pod
    b.addBox(R, 'steelDark', 8.8, 0.45, 3.1, x, 0.83, z, { bevel: 0.35 });
    b.addBox(R, 'ceramicBright', 8.2, 0.95, 2.5, x, 1.25, z, { bevel: 0.42 });
    b.addBox(R, 'ceramicBlue', 7.4, 0.16, 2.2, x, 1.82, z, { bevel: 0.18 });
    b.addBox(R, 'warmCeiling', 4.0, 0.12, 1.1, x - 1.2, 1.95, z, { bevel: 0.04 });
    b.addBox(R, 'neonCyanSoft', 8.4, 0.12, 0.24, x, 0.66, z + Math.sign(z) * 1.0, { bevel: 0.04 });
    b.addBox(R, 'amberPaint', 2.2, 0.26, 0.22, x + 2.6, 1.78, z - Math.sign(z) * 0.2, { bevel: 0.08 });
    // desk screen and check-in holo sign
    const back = z - Math.sign(z) * 0.95;
    b.addBox(R, 'steelDark', 1.3, 3.9, 0.24, x + 2.7, 2.3, back, { bevel: 0.12 });
    b.addBox(R, 'ceramicBlue', 2.5, 2.2, 0.26, x - 1.4, 2.8, back, { bevel: 0.18 });
    b.addBox(R, 'steelDark', 4.5, 1.28, 0.22, x - 1.4, 3.3, back, { bevel: 0.12 });
    b.addLabel(R, `CHECK-IN 0${((n - 1) % 4) + 1}`, { bg: '#0c1d23', fg: '#e9feff', accent: '#45edff', size: 86 }, 4.2, 1.05, x - 1.4, 3.3, back - Math.sign(z) * 0.16, { ry: Math.sign(z) > 0 ? Math.PI : 0 });
    b.addHolo(R, 'CHECK-IN', [
      ['GATE', 'FLIGHT', 'STATUS'], ['04', 'CY-204', 'OPEN'], ['07', 'OR-118', 'OPEN'], ['--', 'STANDBY', 'WAIT'],
    ], '#45edff', 2.6, 1.3, x + 2.6, 3.35, back - Math.sign(z) * 0.15, { ry: Math.sign(z) > 0 ? Math.PI : 0 });
    // queue stanchions (instanced cyan caps)
    for (let q = 0; q < 4; q++) {
      const qx = x - 4.8 + q * 2.8;
      inst.addAt('queuePost', DETAIL_GEOM.railPost, 'whiteTrim', qx, 0.72, z + Math.sign(z) * 2.5, { sy: 0.7 });
      inst.addAt('queuePost', DETAIL_GEOM.railPost, 'whiteTrim', qx, 0.72, z - Math.sign(z) * 2.6, { sy: 0.7 });
      inst.addAt('railCap', DETAIL_GEOM.railGlow, 'neonCyanSoft', qx, 1.44, z - Math.sign(z) * 2.6, { sy: 0.8 });
    }
  }

  // ---------------------------------------------------------------- café lounge
  // counter bar faces the concourse aisle; storefront behind it in warm amber light
  const cafeX0 = 128, cafeX1 = 162, cafeZ = 13.8;
  b.addBox(R, 'ceramicBright', 22.0, 1.25, 2.3, 141, 1.02, 10.0, { bevel: 0.35 });
  b.addBox(R, 'warmAccent', 21.0, 0.18, 1.9, 141, 1.76, 10.0, { bevel: 0.14 });
  b.addBox(R, 'cafeWarm', 20.4, 0.12, 1.2, 141, 1.86, 9.8, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 21.6, 0.12, 0.24, 141, 0.48, 10.95, { bevel: 0.04 });
  b.addBox(R, 'amberPaint', 22.2, 0.24, 0.26, 141, 0.38, 8.8, { bevel: 0.08 });
  // back storefront wall with warm windows + menu holo + striped awning
  b.addBox(R, 'ceramicBright', 34.4, 5.4, 1.2, 145, 2.85, cafeZ, { bevel: 0.45 });
  b.addBox(R, 'cafeWarm', 24.0, 2.8, 0.16, 141, 2.6, cafeZ - 0.66, { bevel: 0.1 });
  // glass pastry display on counter facing the aisle
  b.addBox(R, 'glassFrost', 6.4, 1.3, 1.2, 133, 2.42, 10.0, { bevel: 0.25 });
  b.addBox(R, 'amberEmissive', 4.8, 0.12, 0.6, 133, 1.92, 9.96, { bevel: 0.03 });
  // coffee machines & counter clutter
  b.addBox(R, 'steelDark', 2.4, 1.4, 1.0, 146, 2.4, 10.3, { bevel: 0.25 });
  b.addBox(R, 'vermilionPaint', 1.4, 0.8, 0.8, 150, 2.1, 10.3, { bevel: 0.18 });
  b.addBox(R, 'neonCyanSoft', 2.0, 0.1, 0.28, 146, 3.14, 10.1, { bevel: 0.03 });
  // striped awning canopy over counter
  b.addBox(R, 'awning', 22.0, 0.22, 5.6, 141, 4.75, 12.0, { rx: 0.17, bevel: 0.09 });
  b.addBox(R, 'trussLight', 22.2, 0.22, 0.3, 141, 4.94, 9.7, { bevel: 0.06 });
  b.addBox(R, 'neonCyanSoft', 22.0, 0.12, 0.26, 141, 5.1, 14.5, { bevel: 0.04 });
  for (const x of [131, 136, 141, 147, 152]) {
    b.addBox(R, 'steelDark', 0.16, 3.4, 0.16, x, 4.9, cafeZ, { bevel: 0.04 });
    inst.addAt('lamp', DETAIL_GEOM.lamp, 'warmLight', x, 4.1, 12.2);
    inst.addAt('lampCord', chamferBox(0.08, 2.6, 0.08, 0.02), 'steelDark', x, 5.4, 12.2);
  }
  // hanging café sign and menu board above the bar, facing the aisle
  b.addBox(R, 'steelDark', 8.2, 2.2, 0.26, 149, 5.4, 8.65, { bevel: 0.14 });
  b.addBox(R, 'amberEmissive', 0.28, 0.28, 0.28, 145.5, 6.3, 8.52, { bevel: 0.07 });
  b.addBox(R, 'amberEmissive', 0.28, 0.28, 0.28, 152.5, 6.3, 8.52, { bevel: 0.07 });
  for (const hx of [145.4, 152.6]) {
    const rh = ceilingY - 6.55;
    b.addBox(R, 'trussLight', 0.18, rh, 0.18, hx, 6.55 + rh / 2, 8.65, { bevel: 0.04 });
  }
  b.addLabel(R, 'CAFÉ ORBITAL  ·  LOUNGE', { bg: '#2a1409', fg: '#ffe8c6', accent: '#ffb45a', size: 82 }, 7.6, 1.9, 149, 5.4, 8.5, { ry: Math.PI });
  // aisle-facing menu board above the bar (approaching camera sees it head-on)
  b.addBox(R, 'steelDark', 0.34, 3.2, 5.8, 147.85, 8.4, 9.0, { bevel: 0.14 });
  b.addBox(R, 'amberEmissive', 0.24, 0.24, 0.24, 147.64, 9.9, 6.5, { bevel: 0.06 });
  b.addBox(R, 'amberEmissive', 0.24, 0.24, 0.24, 147.64, 9.9, 11.5, { bevel: 0.06 });
  for (const mz of [6.5, 11.5]) {
    const rh2 = ceilingY - 10.0;
    b.addBox(R, 'trussLight', 0.18, rh2, 0.18, 147.85, 10.0 + rh2 / 2, mz, { bevel: 0.04 });
  }
  b.addHolo(R, 'MENU  //  CAFÉ ORBITAL', [
    ['ITEM', 'PAIRING', 'PRICE'], ['ORBITAL ESPRESSO', 'GOLDEN RING', '04'], ['ICY HALO LATTE', 'GLACIER', '05'], ['SOLAR PASTRY', 'CREAM', '03'],
  ], '#ffbf5c', 5.2, 2.6, 147.6, 8.4, 9.0, { ry: -Math.PI / 2 });
  // bar stools along the concourse side of the counter
  for (let sx = 131.0; sx <= 152.0; sx += 2.2) {
    inst.addAt('barstool', DETAIL_GEOM.stool, 'warmAccent', sx, 0.62, 8.15, { sy: 1.18 });
  }
  // pastries inside the glass display
  for (let px = 130.2; px <= 135.6; px += 0.9) {
    inst.addAt('pastry', DETAIL_GEOM.node, 'amberEmissive', px, 2.08, 9.86, { sx: 0.42, sy: 0.34, sz: 0.42 });
  }
  // stocked shelves along the warm back wall under the awning
  b.addBox(R, 'warmAccent', 20.0, 0.12, 0.55, 141, 4.25, 13.15, { bevel: 0.04 });
  b.addBox(R, 'warmAccent', 20.0, 0.12, 0.55, 141, 5.15, 13.15, { bevel: 0.04 });
  for (let jx = 132.2; jx <= 150.2; jx += 2.6) {
    inst.addAt('jar', DETAIL_GEOM.node, 'amberEmissive', jx, 4.42, 13.2, { sx: 0.28, sy: 0.44, sz: 0.28 });
    inst.addAt('jar', DETAIL_GEOM.node, 'vermilionPaint', jx + 0.8, 4.38, 13.2, { sx: 0.24, sy: 0.34, sz: 0.24 });
  }
  const mugGeo = new THREE.CylinderGeometry(0.17, 0.13, 0.28, 10);
  for (let mx2 = 135.0; mx2 <= 147.0; mx2 += 2.0) {
    inst.addAt('mugs', mugGeo, 'ceramicBright', mx2, 5.36, 13.16, {});
  }
  // café tables & stools behind the bar, under the awning
  for (const [tx, tz] of [[132, 11.7], [138, 12.2], [144, 11.8], [150, 12.3], [156, 11.8], [160, 12.0]]) {
    b.add(R, 'warmAccent', new THREE.CylinderGeometry(0.95, 0.95, 0.12, 16), tx, 1.28, tz, {});
    b.add(R, 'steelDark', new THREE.CylinderGeometry(0.12, 0.24, 1.2, 8), tx, 0.8, tz, {});
    inst.addAt('stool', DETAIL_GEOM.stool, 'warmAccent', tx - 1.35, 0.5, tz, {});
    inst.addAt('stool', DETAIL_GEOM.stool, 'warmAccent', tx + 1.35, 0.5, tz, {});
    inst.addAt('stool', DETAIL_GEOM.stool, 'warmAccent', tx, 0.5, tz + 1.25, {});
  }
  // café planter divider
  b.addBox(R, 'ceramicBlue', 1.3, 1.5, 4.6, 162.8, 0.9, 11.4, { bevel: 0.3 });
  addTreeAt(world, 162.8, 1.4, 11.4, 0.7, 'terminal', 0x8cccb3);
  // second planter at the café's west end softens the bar line
  b.addBox(R, 'ceramicBlue', 1.3, 1.4, 3.8, 127.2, 0.88, 11.2, { bevel: 0.3 });
  addTreeAt(world, 127.2, 1.4, 11.2, 0.62, 'terminal', 0x7fc2a8);

  // ---------------------------------------------------- suspended holo displays
  const boardRows = [
    ['FLIGHT', 'VESSEL', 'GATE', 'DEPARTS', 'STATE'],
    ['CY-204', 'TRIDENT', '04', '08:40', 'BOARDING'],
    ['CY-118', 'ORBITAL HAULER', '07', '09:15', 'ON TIME'],
    ['HX-077', 'HELIOS EXPRESS', '12', '09:40', 'ON TIME'],
    ['NX-212', 'SKYLINE', '02', '10:05', 'WAITING'],
  ];
  // hanging flight boards along the aisle, faces toward travellers approaching from the west
  const hangBoard = (x, y, z, title, rows, accent, w, h) => {
    b.addBox(R, 'steelDark', 0.46, h + 0.9, w + 0.72, x, y + 0.05, z, { bevel: 0.16 });
    b.addBox(R, 'ceramicBlue', 0.52, 0.22, w + 0.9, x, y + h / 2 + 0.42, z, { bevel: 0.06 });
    b.addBox(R, 'neonCyanSoft', 0.18, h - 0.2, 0.18, x - 0.28, y, z + w / 2 + 0.36, { bevel: 0.04 });
    b.addBox(R, 'neonCyanSoft', 0.18, h - 0.2, 0.18, x - 0.28, y, z - w / 2 - 0.36, { bevel: 0.04 });
    b.addHolo(R, title, rows, accent, w, h, x - 0.28, y, z, { ry: -Math.PI / 2 });
    for (const dz of [-w * 0.34, w * 0.34]) {
      const top = y + h / 2 + 0.52;
      const rodH = ceilingY - top;
      b.addBox(R, 'trussLight', 0.2, rodH, 0.2, x, top + rodH / 2, z + dz, { bevel: 0.04 });
      b.addBox(R, 'steelDark', 0.55, 0.28, 0.55, x, top + 0.1, z + dz, { bevel: 0.1 });
    }
    b.addBox(R, 'amberEmissive', 0.22, 0.22, 0.22, x + 0.34, y + h / 2 + 0.42, z - w / 2 - 0.2, { bevel: 0.06 });
  };
  hangBoard(118, 9.3, -8.3, 'ORBITAL DEPARTURES', boardRows, '#45edff', 6.8, 3.4);
  hangBoard(134, 9.3, 8.3, 'ARRIVALS  //  GATE 04', boardRows, '#ffc060', 6.8, 3.4);
  hangBoard(150, 9.3, -8.3, 'SPACEPORT NETWORK', boardRows, '#45edff', 6.4, 3.4);
  hangBoard(165, 9.3, 8.3, 'GATE 04  //  TRIDENT  //  DEPARTING', boardRows.slice(0, 4), '#ffc060', 6.4, 3.2);

  // big side-wall display on the north wall, facing the aisle
  b.addBox(R, 'steelDark', 6.6, 4.0, 0.5, 126, 8.4, -21.6, { bevel: 0.2 });
  b.addHolo(R, 'SPACEPORT NETWORK', boardRows, '#45edff', 6.2, 3.6, 126, 8.4, -21.2, { ry: 0 });
  b.addBox(R, 'neonCyanSoft', 6.6, 0.14, 0.3, 126, 6.4, -21.0, { bevel: 0.04 });

  // -------------------------------------------------- boarding mezzanine & gate
  // elevated boarding floor just before east gate (top y ~7.45, clear around z=0)
  b.addBox(R, 'ceramic', 11.5, 0.5, 22.0, 171.8, 7.2, 0, { bevel: 0.26 });
  b.addBox(R, 'deckDark', 10.6, 0.08, 10.6, 171.8, 7.48, 0, { bevel: 0.03 });
  b.addBox(R, 'neonCyanSoft', 10.6, 0.07, 0.28, 171.8, 7.52, 4.4, { bevel: 0.02 });
  b.addBox(R, 'neonCyanSoft', 10.6, 0.07, 0.28, 171.8, 7.52, -4.4, { bevel: 0.02 });
  b.addBox(R, 'warmLight', 10.4, 0.06, 0.3, 171.8, 7.54, 7.6, { bevel: 0.02 });
  b.addBox(R, 'warmLight', 10.4, 0.06, 0.3, 171.8, 7.54, -7.6, { bevel: 0.02 });
  for (const s of [1, -1]) {
    b.addBox(R, 'ceramicBright', 1.2, 7.6, 1.4, 171.8, 4.0, s * 9.4, { bevel: 0.32 });
    b.addBox(R, 'neonCyanSoft', 0.16, 6.4, 0.16, 171.8, 4.0, s * 8.65, { bevel: 0.04 });
    b.addBox(R, 'glassFrost', 10.8, 1.15, 0.12, 171.8, 8.1, s * 10.2, { bevel: 0.03 });
    b.addBox(R, 'steel', 10.9, 0.16, 0.22, 171.8, 8.72, s * 10.2, { bevel: 0.05 });
    // gate pylon flanking the corridor (z >= 8.4)
    b.addBox(R, 'ceramic', 1.4, 6.8, 1.0, 178.6, 4.0 + 13.0, s * 8.5, { bevel: 0.3 });
    b.addBox(R, 'neonCyan', 0.16, 5.2, 0.18, 178.0, 13.0, s * 8.1, { bevel: 0.04 });
    // escalator from concourse floor up to boarding floor (outside corridor)
    b.add(R, 'steel', chamferBox(11.5, 0.34, 2.2, 0.12), 168, 4.2, s * 12.2, { rz: s * 0.68 });
    b.add(R, 'glassFrost', chamferBox(11.5, 0.9, 0.14, 0.03), 168, 4.55, s * 13.4, { rz: s * 0.68 });
    b.addBox(R, 'neonCyanSoft', 0.3, 0.15, 2.4, 163.2, 0.8, s * 12.0, { bevel: 0.04 });
    b.addBox(R, 'trussLight', 11.8, 0.3, 2.6, 168, 4.0, s * 12.2, { rz: s * 0.68, bevel: 0.08 });
  }
  b.addBox(R, 'trussLight', 0.9, 0.8, 17.2, 178.6, 14.7, 0, { bevel: 0.18 });
  b.addBox(R, 'neonCyan', 0.22, 0.26, 15.8, 178.0, 14.9, 0, { bevel: 0.06 });
  b.addBox(R, 'steelDark', 0.26, 1.4, 4.4, 177.0, 11.6, 0, { bevel: 0.1 });
  b.addBox(R, 'steelDark', 0.26, 1.6, 5.6, 177.0, 10.1, 0, { bevel: 0.1 });
  b.addLabel(R, 'GATE 04', { bg: '#0c1d23', fg: '#e9feff', accent: '#ffc060', size: 90 }, 3.8, 0.95, 176.82, 11.6, 0, { ry: -Math.PI / 2 });
  b.addLabel(R, 'BOARDING  →  TRIDENT', { bg: '#2a1409', fg: '#ffe9c8', accent: '#ffb45a', size: 80 }, 5.0, 1.25, 176.82, 10.1, 0, { ry: -Math.PI / 2 });

  // ---------------------------------------------------------- jet bridges + shuttles
  // central jet bridge: camera corridor (ends at x=205.3 so the pull-up stays clear)
  addJetBridge(world, R, 178.6, 205.3, 0, { floorTop: 7.45, pier: 191.0 });
  // side bridges to docked shuttles at z = ±27 (no camera route; full glass roof)
  addJetBridge(world, R, 179.4, 214.2, 27.0, { floorTop: 7.45, pier: 196.0 });
  addJetBridge(world, R, 179.4, 214.2, -27.0, { floorTop: 7.45, pier: 196.0 });

  // ---- bridge-end portal, open accordion docking collar, and dock signage ----
  // portal frame at the bridge mouth (open in the centre so the shuttle nose reads)
  b.addBox(R, 'ceramicBright', 0.55, 0.5, 7.4, 205.6, 13.3, 0, { bevel: 0.16 });
  for (const sg of [1, -1]) b.addBox(R, 'ceramicBright', 0.55, 6.0, 0.44, 205.6, 10.35, sg * 3.5, { bevel: 0.14 });
  b.addBox(R, 'neonCyan', 0.2, 0.22, 7.0, 205.44, 13.48, 0, { bevel: 0.05 });
  for (const sg of [1, -1]) b.addBox(R, 'neonCyanSoft', 0.16, 5.6, 0.16, 205.44, 10.35, sg * 3.3, { bevel: 0.04 });
  // connector floor sill between bridge mouth and shuttle door
  b.addBox(R, 'deckDark', 8.8, 0.22, 5.6, 209.8, 7.4, 0, { bevel: 0.1 });
  for (const sg of [1, -1]) b.addBox(R, 'neonCyanSoft', 8.6, 0.08, 0.24, 209.8, 7.54, sg * 2.25, { bevel: 0.02 });
  b.addBox(R, 'amberPaint', 7.0, 0.06, 0.24, 209.8, 7.54, 0, { bevel: 0.02 });
  // accordion bellows ribs: alternating dark steel + ceramic frames, open centre
  for (let i = 0; i < 7; i++) {
    const x = 206.6 + i * 1.1;
    const mat = i % 2 === 0 ? 'steelDark' : 'ceramicBright';
    b.addBox(R, mat, 0.46, 0.36 + (i % 2 ? 0.14 : 0), 7.0, x, 12.9, 0, { bevel: 0.10 });
    for (const sg of [1, -1]) b.addBox(R, mat, 0.46, 5.2, 0.34, x, 9.9, sg * 3.42, { bevel: 0.10 });
    if (i % 2 === 1) {
      b.addBox(R, 'neonCyanSoft', 0.16, 0.14, 6.2, x - 0.28, 12.62, 0, { bevel: 0.03 });
      for (const sg of [1, -1]) b.addBox(R, 'amberEmissive', 0.16, 0.5, 0.16, x - 0.28, 9.0, sg * 3.58, { bevel: 0.04 });
    }
  }
  // cyan + amber guide lamps along the accordion tunnel
  for (const sg of [1, -1]) {
    b.addBox(R, 'neonCyanSoft', 7.0, 0.1, 0.16, 210.1, 11.6, sg * 3.62, { bevel: 0.03 });
    b.addBox(R, 'amberEmissive', 0.3, 0.3, 0.3, 209.4, 8.6, sg * 2.5, { bevel: 0.08 });
  }
  // docking rim around the shuttle nose door (door centred y=7.41)
  b.addBox(R, 'ceramicBright', 0.55, 0.5, 5.6, 214.25, 8.98, 0, { bevel: 0.16 });
  for (const sg of [1, -1]) b.addBox(R, 'ceramicBright', 0.55, 3.2, 0.44, 214.25, 7.45, sg * 2.5, { bevel: 0.14 });
  b.addBox(R, 'neonCyan', 0.16, 0.2, 5.2, 214.1, 9.16, 0, { bevel: 0.05 });
  for (const sg of [1, -1]) {
    b.addBox(R, 'neonCyanSoft', 0.16, 2.8, 0.16, 214.1, 7.45, sg * 2.34, { bevel: 0.04 });
    b.addBox(R, 'steelDark', 0.62, 0.62, 0.62, 214.05, 6.15, sg * 1.3, { bevel: 0.12 });
  }
  // dock signage above the shuttle nose, facing the approaching bridge camera
  b.addBox(R, 'steelDark', 0.26, 1.5, 5.6, 214.62, 11.0, 0, { bevel: 0.12 });
  b.addBox(R, 'neonCyanSoft', 0.16, 0.14, 5.0, 214.58, 11.78, 0, { bevel: 0.04 });
  b.addLabel(R, 'NX-204  TRIDENT', { bg: '#0c1d23', fg: '#f4feff', accent: '#45edff', size: 80 }, 4.8, 1.2, 214.4, 11.0, 0, { ry: -Math.PI / 2 });

  // ---- elevated docking berths (shuttle door height aligns with jet bridge floor) ----
  for (const bz of [0, 27, -27]) {
    b.addBox(R, 'ceramicBlue', 24, 0.7, 10.4, 234, 3.85, bz, { bevel: 0.42 });
    b.addBox(R, 'deckDark', 23, 0.1, 8.6, 234, 4.27, bz, { bevel: 0.06 });
    for (const sg of [1, -1]) {
      b.addBox(R, 'neonCyanSoft', 22.8, 0.08, 0.26, 234, 4.31, bz + sg * 3.3, { bevel: 0.02 });
      b.addBox(R, 'warmLight', 12.0, 0.08, 0.26, 234, 4.32, bz + sg * 3.95, { bevel: 0.02 });
    }
    b.addBox(R, 'amberPaint', 18.0, 0.08, 0.3, 234, 4.32, bz, { bevel: 0.02 });
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const px = 234 + sx * 8.6, pz = bz + sz * 4.0;
      b.addTruss(R, 'truss', new THREE.Vector3(px, 0.2, pz), new THREE.Vector3(px, 3.65, pz), 1.7, 1.5, 4, { chord: 0.28, brace: 0.11 });
      b.addBox(R, 'concrete', 2.2, 0.5, 2.2, px, 0.25, pz, { bevel: 0.14 });
      b.addBox(R, 'amberEmissive', 0.28, 0.36, 0.28, px, 2.7, pz + sz * 0.95, { bevel: 0.06 });
    }
    // service lift / umbilical post at the tail-side corner of the berth
    b.addTruss(R, 'trussLight', new THREE.Vector3(247.2, 0.2, bz + 2.2), new THREE.Vector3(247.2, 4.6, bz + 2.2), 0.8, 0.8, 3, { chord: 0.16, brace: 0.06 });
    b.addBox(R, 'steelDark', 1.5, 1.0, 1.1, 247.2, 5.2, bz + 2.2, { bevel: 0.18 });
    b.addBox(R, 'neonCyanSoft', 1.0, 0.1, 0.16, 247.15, 5.8, bz + 2.2, { bevel: 0.03 });
  }

  // ---- docked shuttles (nose door at y=7.41, aligned with jet bridge floor) ----
  const parts = shuttleParts();
  addParts(b, R, shuttleMatrix(234.8, 4.16, 0, 0, 1.0), parts);
  addParts(b, R, shuttleMatrix(235.0, 4.16, 27.0, 0, 1.0), parts);
  addParts(b, R, shuttleMatrix(235.0, 4.16, -27.0, 0, 1.0), parts);
  // parked shuttle on landing pad L-01 (rotated nose-inward)
  addParts(b, R, shuttleMatrix(-47, 0.14, -33, Math.PI * 0.72, 0.78), parts);
  // shuttle ground equipment standing on the deck beside the raised berths
  for (const [x, z, ry] of [[222, 10.5, 0.1], [247, -10.2, Math.PI / 2], [221, 36, 0.2], [223, -17, Math.PI]]) {
    const parts2 = [];
    parts2.push({ mat: 'ceramicBlue', geom: chamferBox(3.0, 0.8, 1.7, 0.16), x: 0, y: 0.85, z: 0 });
    parts2.push({ mat: 'amberPaint', geom: chamferBox(1.0, 0.8, 1.5, 0.14), x: 1.0, y: 1.3, z: 0 });
    parts2.push({ mat: 'neonCyanSoft', geom: chamferBox(1.4, 0.1, 0.24, 0.02), x: -0.4, y: 1.3, z: 0.6 });
    addParts(b, 'terminal', shuttleMatrix(x, 0.16, z, ry, 1), parts2);
  }

  // ------------------------------------------------ warm point lights + people
  world.pointLights.push(
    { x: 132, y: 15.0, z: 0, color: 0xffd2a4, intensity: 95, distance: 64, decay: 2 },
    { x: 145, y: 6.2, z: 12.6, color: 0xffb070, intensity: 30, distance: 26, decay: 2 },
    { x: 171, y: 11.0, z: 0, color: 0xbfe9f0, intensity: 24, distance: 26, decay: 2 },
  );
  world.paths.people.push(
    { points: [{ x: 92, z: 6.1 }, { x: 174, z: 6.1 }], closed: false, speed: 1.15, count: 7, y: 0.68, bob: 0.05, region: 'terminal' },
    { points: [{ x: 92, z: -6.1 }, { x: 174, z: -6.1 }], closed: false, speed: 1.2, count: 7, y: 0.68, bob: 0.05, region: 'terminal' },
    { points: [{ x: 92, z: 7.6 }, { x: 174, z: 7.6 }], closed: false, speed: 0.95, count: 4, y: 0.68, bob: 0.05, region: 'terminal' },
    { points: [{ x: 98, z: -8.0 }, { x: 170, z: -8.0 }], closed: false, speed: 0.9, count: 4, y: 0.68, bob: 0.05, region: 'terminal' },
    { points: [{ x: 98, z: 8.15 }, { x: 158, z: 8.15 }], closed: false, speed: 0.95, count: 4, y: 0.68, bob: 0.04, region: 'terminal' },
    { points: [{ x: 96, z: 7.0 }, { x: 96, z: -7.0 }, { x: 100, z: -6.8 }], closed: false, speed: 0.9, count: 3, y: 0.68, bob: 0.05, region: 'terminal' },
    { points: [{ x: 95, z: 30.5 }, { x: 175, z: 30.5 }], closed: false, speed: 0.85, count: 5, y: 9.62, bob: 0.05, region: 'terminal' },
    { points: [{ x: 95, z: -30.5 }, { x: 175, z: -30.5 }], closed: false, speed: 0.85, count: 5, y: 9.62, bob: 0.05, region: 'terminal' },
    { points: [{ x: 172, z: -7 }, { x: 172, z: 7 }], closed: false, speed: 0.8, count: 2, y: 7.54, bob: 0.04, region: 'terminal' },
  );
  // concourse benches along the aisle edges (leave the centre lane clear)
  for (const bx of [113, 127, 141, 155, 167]) {
    for (const sg of [1, -1]) {
      inst.addAt('benchSeat', DETAIL_GEOM.bench, 'warmAccent', bx, 0.64, sg * 4.75, { ry: sg > 0 ? Math.PI : 0 });
      b.addBox(R, 'steelDark', 0.5, 0.36, 1.6, bx - 1.4, 0.5, sg * 5.3, { bevel: 0.08 });
      b.addBox(R, 'steelDark', 0.5, 0.36, 1.6, bx + 1.4, 0.5, sg * 5.3, { bevel: 0.08 });
    }
  }
  // illuminated floor guides / info pylons at the concourse entries
  for (const px of [94, 176]) {
    for (const sg of [1, -1]) {
      b.addBox(R, 'steelDark', 0.9, 2.6, 0.6, px, 1.3, sg * 4.55, { bevel: 0.16 });
      b.addBox(R, 'neonCyanSoft', 0.75, 0.14, 0.5, px, 2.64, sg * 4.55, { bevel: 0.04 });
      b.addBox(R, 'amberEmissive', 0.4, 0.4, 0.14, px, 1.9, sg * 4.24, { bevel: 0.06 });
    }
  }
  anchors.terminal = { x0: 86, x1: 182, zHalf: 42, centerX: 133, floorY, cafe: { x: 145, z: 12.6 }, gateWest: 87, gateEast: 180 };
  anchors.jetBridge = { x0: 178.6, x1: 205.3, floorTop: 7.45, shuttleNose: 214.5 };
}

function addTreeAt(world, x, y, z, s, region, color) {
  const { inst } = world;
  const col = new THREE.Color(color);
  const tm = new THREE.Matrix4().compose(new THREE.Vector3(x, y + 1.0 * s, z), new THREE.Quaternion(), new THREE.Vector3(0.45 * s, 2.2 * s, 0.45 * s));
  inst.add('treeTrunk', DETAIL_GEOM.trunk, 'trunk', tm);
  const mm = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y + 2.9 * s, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.6, 0.1)),
    new THREE.Vector3(1.1 * s, 1.0 * s, 1.1 * s)
  );
  inst.add('treeLeaf', DETAIL_GEOM.foliage, 'leaf', mm, col);
}