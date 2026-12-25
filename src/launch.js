import * as THREE from 'three';
import { chamferBox, ringGeom, pipeGeom, addLouver, addBracket, DETAIL_GEOM, mergeGeoms, segmentMatrix } from './hardSurface.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function partsGroup(parts, mats, name = 'grp', cast = true) {
  const byMat = new Map();
  for (const p of parts) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0, 'XYZ'));
    m.setPosition(p.x || 0, p.y || 0, p.z || 0);
    const g = p.geom.clone().applyMatrix4(m);
    if (!byMat.has(p.mat)) byMat.set(p.mat, []);
    byMat.get(p.mat).push(g);
  }
  const grp = new THREE.Group();
  grp.name = name;
  for (const [matName, gs] of byMat) {
    const mat = mats[matName];
    const merged = mergeGeoms(gs);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = cast && !mat.transparent;
    mesh.receiveShadow = true;
    mesh.userData.noAO = !!(mat.userData && mat.userData.noAO);
    grp.add(mesh);
  }
  return grp;
}

// ------------------------------------------------------------------ ROCKET
function buildRocketComplex(world) {
  const { b, inst, mats, scene } = world;
  const R = 'south';
  const PX = -24, PZ = 128;

  // ------------------------------------------------ launch pad & table
  b.addBox(R, 'concrete', 33, 0.85, 33, PX, 0.42, PZ, { bevel: 0.32 });
  const floorDisc = new THREE.CircleGeometry(15.4, 40); floorDisc.rotateX(-Math.PI / 2);
  b.add(R, 'deckDark', floorDisc, PX, 0.88, PZ, { bevelApplied: true });
  b.add(R, 'neonCyanSoft', ringGeom(15.7, 0.24, 0.14, 40), PX, 0.9, PZ, {});
  b.add(R, 'amberPaint', ringGeom(13.4, 0.22, 0.12, 36), PX, 0.9, PZ, {});
  b.addBox(R, 'steelDark', 18.5, 0.4, 18.5, PX, 1.06, PZ, { bevel: 0.22 });
  b.addBox(R, 'keelDark', 7.0, 0.16, 12.0, PX, 1.28, PZ, { bevel: 0.06 });
  b.addBox(R, 'warmLight', 5.0, 0.1, 0.3, PX, 1.38, PZ + 6.3, { bevel: 0.02 });
  // hazard edge strips (restrained vermilion / amber)
  for (const s of [1, -1]) {
    b.addBox(R, 'hazard', 30.0, 0.14, 1.0, PX, 0.88, PZ + s * 15.4, { bevel: 0.02 });
    b.addBox(R, 'hazard', 1.0, 0.14, 30.0, PX + s * 15.4, 0.88, PZ, { bevel: 0.02 });
    b.addBox(R, 'vermilionPaint', 11.0, 0.16, 1.3, PX + s * 8.5, 0.9, PZ - 15.9, { bevel: 0.03 });
    b.addBox(R, 'amberPaint', 11.0, 0.16, 1.3, PX - s * 8.5, 0.9, PZ + 15.9, { bevel: 0.03 });
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + 0.26;
    inst.addAt('launchLamp', DETAIL_GEOM.padLight, 'neonCyanSoft', PX + Math.cos(a) * 16.5, 1.1, PZ + Math.sin(a) * 16.5, { ry: -a });
    inst.addAt('launchLampAmber', DETAIL_GEOM.padLight, 'amberEmissive', PX + Math.cos(a) * 12.0, 1.15, PZ + Math.sin(a) * 12.0, { ry: -a });
  }
  // launch table
  b.addBox(R, 'steelDark', 15.2, 1.3, 15.2, PX, 2.2, PZ, { bevel: 0.4 });
  b.addBox(R, 'ceramicBlue', 15.8, 0.42, 15.8, PX, 3.06, PZ, { bevel: 0.26 });
  b.add(R, 'neonCyanSoft', ringGeom(7.9, 0.18, 0.14, 28), PX, 3.32, PZ, {});
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    b.addTruss(R, 'truss', V3(PX + sx * 6.1, 0.5, PZ + sz * 6.1), V3(PX + sx * 5.0, 3.8, PZ + sz * 5.0), 1.2, 1.2, 3, { chord: 0.24, brace: 0.1 });
    b.addBox(R, 'yellowPaint', 2.0, 0.5, 2.0, PX + sx * 5.4, 3.5, PZ + sz * 5.4, { bevel: 0.14 });
    b.addBox(R, 'amberEmissive', 0.4, 0.3, 0.4, PX + sx * 5.4, 3.95, PZ + sz * 5.4, { bevel: 0.08 });
  }

  // ------------------------------------------------- heavy-lift vehicle
  // engine cluster & nozzles
  b.add(R, 'steelDark', new THREE.CylinderGeometry(3.2, 3.5, 2.2, 24), PX, 5.6, PZ, {});
  b.add(R, 'burntMetal', new THREE.CylinderGeometry(0.78, 1.45, 2.7, 14), PX, 4.55, PZ, {});
  b.add(R, 'amberEmissive', new THREE.CylinderGeometry(0.62, 0.7, 0.3, 14), PX, 3.25, PZ, {});
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    b.add(R, 'burntMetal', new THREE.CylinderGeometry(0.62, 1.15, 2.5, 12), PX + Math.cos(a) * 2.0, 4.6, PZ + Math.sin(a) * 2.0, {});
    b.add(R, 'amberEmissive', new THREE.CylinderGeometry(0.46, 0.56, 0.26, 12), PX + Math.cos(a) * 2.0, 3.35, PZ + Math.sin(a) * 2.0, {});
  }
  // core stage 6.2..42.2
  b.add(R, 'ceramicBright', new THREE.CylinderGeometry(3.0, 3.2, 36, 24), PX, 24.2, PZ, {});
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(3.24, 3.24, 1.0, 24), PX, 9.8, PZ, {});
  b.add(R, 'amberPaint', new THREE.CylinderGeometry(3.2, 3.2, 0.62, 24), PX, 16.4, PZ, {});
  b.add(R, 'yellowPaint', new THREE.CylinderGeometry(3.18, 3.18, 0.4, 24), PX, 27.6, PZ, {});
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(3.22, 3.22, 0.9, 24), PX, 38.2, PZ, {});
  b.addBox(R, 'neonCyan', 0.24, 26, 0.3, PX, 24.0, PZ - 3.12, { bevel: 0.05 });
  b.addBox(R, 'steelDark', 0.5, 9.0, 0.16, PX + 2.2, 24, PZ - 2.55, { bevel: 0.06, rz: 0.0 });
  addLouver(b, R, mats, PX, 12.8, PZ - 3.2, 2.6, 2.4, 0.5, Math.PI, { frame: 'ceramicBlue', slat: 'steel' });
  addLouver(b, R, mats, PX, 31.0, PZ - 3.25, 2.2, 2.0, 0.5, Math.PI, { frame: 'ceramicBlue', slat: 'steel' });
  for (const y of [20, 24, 34]) {
    addBracket(b, R, 'truss', PX - 3.3, y, PZ - 0.2, 1.4, 1.4, 0.24, -Math.PI / 2, 0);
  }
  // strap-on boosters (two)
  for (const sx of [-1, 1]) {
    const bx = PX + sx * 5.9;
    b.add(R, 'ceramicBright', new THREE.CylinderGeometry(1.8, 1.9, 33.0, 18), bx, 22.0, PZ, {});
    b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(1.94, 1.94, 0.9, 18), bx, 9.6, PZ, {});
    b.add(R, 'amberPaint', new THREE.CylinderGeometry(1.9, 1.9, 0.5, 18), bx, 33.2, PZ, {});
    b.add(R, 'ceramicBright', new THREE.ConeGeometry(1.8, 4.4, 16), bx, 40.7, PZ, {});
    b.add(R, 'steelDark', new THREE.CylinderGeometry(1.9, 2.0, 1.3, 18), bx, 5.8, PZ, {});
    b.add(R, 'burntMetal', new THREE.CylinderGeometry(0.95, 1.35, 2.4, 12), bx - sx * 0.1, 4.5, PZ, {});
    b.add(R, 'amberEmissive', new THREE.CylinderGeometry(0.62, 0.72, 0.28, 12), bx - sx * 0.1, 3.3, PZ, {});
    b.addBox(R, 'neonCyanSoft', 0.18, 22.0, 0.24, bx - sx * 0.55, 22.0, PZ - 1.82, { bevel: 0.04 });
    b.addBox(R, 'steelDark', 0.24, 8.0, 0.18, bx, 19.0, PZ - 1.86, { bevel: 0.04 });
    // attach struts to core
    for (const y of [18, 28, 37]) {
      b.addBox(R, 'trussLight', 1.2, 0.34, 0.34, bx + sx * 1.85, y, PZ, { bevel: 0.08 });
    }
    b.add(R, 'vermilionPaint', ringGeom(2.05, 0.18, 0.24, 20), bx, 36.2, PZ, {});
  }
  // upper stage + fairing
  b.add(R, 'steelDark', new THREE.CylinderGeometry(3.1, 3.1, 0.9, 24), PX, 42.6, PZ, {});
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(2.55, 2.8, 8.0, 24), PX, 46.4, PZ, {});
  b.add(R, 'steelDark', new THREE.CylinderGeometry(3.2, 3.2, 0.7, 24), PX, 50.6, PZ, {});
  b.add(R, 'ceramicBright', new THREE.CylinderGeometry(3.55, 3.55, 11.8, 24), PX, 56.8, PZ, {});
  b.add(R, 'amberPaint', new THREE.CylinderGeometry(3.58, 3.58, 0.5, 24), PX, 52.9, PZ, {});
  b.add(R, 'vermilionPaint', new THREE.CylinderGeometry(3.58, 3.58, 0.3, 24), PX, 62.1, PZ, {});
  b.add(R, 'ceramicBright', new THREE.ConeGeometry(3.55, 15.0, 24), PX, 70.2, PZ, {});
  b.addBox(R, 'neonCyanSoft', 0.24, 19.0, 0.3, PX, 58.2, PZ - 3.62, { bevel: 0.05 });
  b.addBox(R, 'amberPaint', 1.0, 1.8, 0.3, PX, 62.8, PZ - 3.42, { bevel: 0.1 });
  addLouver(b, R, mats, PX, 57.0, PZ - 3.65, 2.6, 2.0, 0.5, Math.PI, { frame: 'ceramicBlue', slat: 'steel' });
  b.add(R, 'nodeGlowWarm', new THREE.SphereGeometry(0.42, 12, 10), PX, 77.8, PZ, {});
  // service umbilical tower
  const UX = -8.6;
  b.addBox(R, 'concrete', 6.2, 0.8, 6.2, UX, 0.42, PZ, { bevel: 0.24 });
  b.addBox(R, 'steelDark', 4.8, 0.9, 4.8, UX, 1.28, PZ, { bevel: 0.24 });
  b.addTruss(R, 'trussLight', V3(UX, 0.9, PZ), V3(UX, 60.5, PZ), 3.8, 3.8, 12, { chord: 0.34, brace: 0.14 });
  // tower inner platforms & elevator rail
  for (const y of [10, 20, 30, 40, 50]) {
    b.addBox(R, 'trussLight', 4.4, 0.24, 4.4, UX, y, PZ, { bevel: 0.08 });
    b.addBox(R, 'steelDark', 4.9, 0.3, 4.9, UX, y - 0.25, PZ, { bevel: 0.1 });
  }
  b.addBox(R, 'steelDark', 0.2, 52, 0.2, UX + 1.5, 32.0, PZ + 1.9, { bevel: 0.04 });
  addLouver(b, R, mats, UX, 42.0, PZ - 1.95, 2.4, 3.4, 0.5, Math.PI, { frame: 'ceramicBlue', slat: 'steel' });
  addLouver(b, R, mats, UX, 24.0, PZ + 1.95, 2.4, 3.0, 0.5, 0, { frame: 'ceramicBlue', slat: 'steel' });
  // cyan / amber lighting accents on tower
  for (const y of [6, 28, 44, 58]) {
    b.addBox(R, 'neonCyanSoft', 0.2, 0.16, 0.2, UX + 1.92, y, PZ, { bevel: 0.04 });
    b.addBox(R, 'amberEmissive', 0.42, 0.42, 0.42, UX - 1.92, y, PZ + 1.2, { bevel: 0.1 });
  }
  b.addBox(R, 'warmLight', 0.3, 1.4, 0.3, UX, 12.0, PZ + 2.0, { bevel: 0.06 });
  b.addBox(R, 'warmLight', 0.3, 1.4, 0.3, UX, 34.0, PZ - 2.0, { bevel: 0.06 });
  // lightning mast + crane boom at tower top
  b.addTruss(R, 'truss', V3(UX, 60.5, PZ), V3(UX, 80.0, PZ), 0.95, 0.95, 5, { chord: 0.22, brace: 0.09 });
  b.addBox(R, 'amberEmissive', 0.5, 0.5, 0.5, UX, 80.2, PZ, { bevel: 0.12 });
  b.addBox(R, 'neonCyanSoft', 0.18, 2.2, 0.18, UX, 74.0, PZ - 0.55, { bevel: 0.05 });
  b.addTruss(R, 'truss', V3(UX - 1.2, 60.8, PZ), V3(UX - 10.0, 62.6, PZ), 0.8, 0.8, 3, { chord: 0.2, brace: 0.08 });
  // swing arms to the vehicle at 4 heights
  const armYs = [18, 32, 46, 60];
  for (const y of armYs) {
    b.addTruss(R, 'trussLight', V3(UX + 1.9, y, PZ), V3(PX + 3.1, y, PZ), 1.9, 1.5, 5, { chord: 0.26, brace: 0.12 });
    b.addBox(R, 'steelDark', 2.6, 0.34, 2.2, PX + 2.95, y + 0.88, PZ, { bevel: 0.12 });
    b.addBox(R, 'neonCyanSoft', 0.24, 0.14, 2.6, PX + 2.6, y + 1.08, PZ, { bevel: 0.04, ry: Math.PI / 2 });
    addBracket(b, R, 'truss', UX + 2.3, y - 0.8, PZ, 1.6, 1.4, 0.26, Math.PI / 2, 0);
    // umbilical pipes along arm
    b.addPipe(R, 'steel', [V3(UX - 1.7, y + 0.5, PZ + 1.15), V3(UX - 6, y + 0.25, PZ + 1.25), V3(PX + 3.0, y + 0.15, PZ + 0.95)], 0.17, { tubularSegments: 10, radialSegments: 8, flangeEvery: 3.2 });
    if (y >= 32) {
      world.fx.vapor.push({ x: PX + 3.5, y: y - 0.3, z: PZ - 0.9, rate: y === 60 ? 4.0 : 3.3, size: y === 60 ? 4.4 : 3.5, spread: 1.15, rise: 2.1, color: 0xe2f3f8, life: 4.0 });
    }
  }
  // ground hoses to vehicle base
  b.addPipe(R, 'steel', [V3(UX - 2.2, 2.2, PZ - 2.6), V3(UX - 7.5, 2.4, PZ - 3.0), V3(PX + 3.6, 2.6, PZ - 2.8), V3(PX + 2.8, 4.0, PZ - 2.6)], 0.28, { tubularSegments: 16, radialSegments: 10, flangeEvery: 4.0 });
  b.addPipe(R, 'ceramicBlue', [V3(UX + 2.0, 2.2, PZ + 2.4), V3(UX - 5.5, 2.2, PZ + 2.7), V3(PX + 2.0, 2.6, PZ + 2.2)], 0.2, { tubularSegments: 14, radialSegments: 8, flangeEvery: 4.2 });
  // north-facing complex sign mounted overhead on two posts
  const sZ = 113.2;
  for (const sx of [-1, 1]) {
    b.addTruss(R, 'trussLight', V3(PX + sx * 8.4, 0.5, sZ + 0.2), V3(PX + sx * 8.4, 10.0, sZ + 0.2), 0.6, 0.6, 5, { chord: 0.18, brace: 0.08 });
    b.addBox(R, 'concrete', 2.2, 0.5, 2.2, PX + sx * 8.4, 0.45, sZ + 0.2, { bevel: 0.16 });
    b.addBox(R, 'amberEmissive', 0.44, 0.44, 0.44, PX + sx * 8.4, 10.2, sZ + 0.2, { bevel: 0.1 });
  }
  b.addLabel(R, 'HEAVY-LIFT COMPLEX 01', { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 82, sub: 'ORBITAL LAUNCH VEHICLE  //  PAD 04' }, 13.4, 2.3, PX, 9.2, sZ + 0.05, { ry: Math.PI });
  b.addBox(R, 'steelDark', 13.8, 2.7, 0.24, PX, 9.2, sZ + 0.23, { bevel: 0.09 });
  b.addBox(R, 'neonCyanSoft', 0.3, 2.2, 0.3, PX + 6.9, 9.2, sZ + 0.42, { bevel: 0.06 });
  b.addBox(R, 'amberPaint', 2.4, 0.18, 1.4, PX, 0.9, sZ + 1.5, { bevel: 0.04 });

  world.anchors.rocket = { x: PX, z: PZ, towerX: UX, top: 80 };
  world.anchors.pad04 = { x: PX, z: PZ };
}

// ------------------------------------------------------------------ SKYNET
function skyRing(world, radius, y, nSpokes, offset, nodeN, mats) {
  const parts = [];
  const add = (mat, geom, x, yy, z, ry = 0) => parts.push({ mat, geom, x, y: yy, z, ry });
  // main steel hoop + soft cyan edge ring
  parts.push({ mat: 'steelDark', geom: ringGeom(radius, 1.15, 0.7, 46), x: 0, y: 0, z: 0 });
  parts.push({ mat: 'ceramicBlue', geom: ringGeom(radius + 0.25, 0.34, 0.28, 46), x: 0, y: 0.42, z: 0 });
  parts.push({ mat: 'neonCyanSoft', geom: ringGeom(radius + 0.62, 0.16, 0.18, 46), x: 0, y: 0.62, z: 0 });
  parts.push({ mat: 'ceramicBright', geom: ringGeom(3.5, 0.5, 0.6, 20), x: 0, y: 0, z: 0 });
  parts.push({ mat: 'neonCyan', geom: ringGeom(3.78, 0.18, 0.2, 20), x: 0, y: 0.5, z: 0 });
  const r0 = 3.6;
  for (let i = 0; i < nSpokes; i++) {
    const a = offset + i * 2 * Math.PI / nSpokes;
    const len = radius - r0 - 0.2;
    const rMid = (radius + r0) / 2;
    parts.push({ mat: 'steel', geom: chamferBox(len, 0.26, 0.32, 0.07), x: Math.cos(a) * rMid, y: 0.1, z: Math.sin(a) * rMid, ry: -a });
    // secondary shorter criss-cross cable at half angle
    const a2 = a + Math.PI / nSpokes;
    const len2 = radius * 0.62 - r0;
    if (len2 > 1.0) {
      parts.push({ mat: 'trussLight', geom: chamferBox(len2, 0.16, 0.2, 0.05), x: Math.cos(a2) * (radius * 0.62 + r0) / 2, y: 0.24, z: Math.sin(a2) * (radius * 0.62 + r0) / 2, ry: -a2 });
    }
    // glowing nodes at the hoop junction
    parts.push({ mat: 'nodeGlow', geom: DETAIL_GEOM.node, x: Math.cos(a) * (radius + 0.05), y: 0.46, z: Math.sin(a) * (radius + 0.05) });
    if (i % 3 === 0) parts.push({ mat: 'nodeGlowWarm', geom: DETAIL_GEOM.node, x: Math.cos(a2) * radius * 0.62, y: 0.38, z: Math.sin(a2) * radius * 0.62 });
    const rr = r0 + (radius - r0) * 0.4;
    parts.push({ mat: 'nodeGlow', geom: DETAIL_GEOM.node, x: Math.cos(a) * rr, y: 0.2, z: Math.sin(a) * rr });
  }
  return partsGroup(parts, mats, 'skynetCableRing');
}

function buildSkyNet(world) {
  const { b, inst, mats, scene } = world;
  const R = 'south';
  const SX = 84, SZ = 150;

  // array field disc & concentric ground rings
  const disc = new THREE.CircleGeometry(48, 64); disc.rotateX(-Math.PI / 2);
  b.add(R, 'deckDark', disc, SX, 0.11, SZ, { bevelApplied: true });
  b.add(R, 'ceramicBlue', ringGeom(46, 2.8, 0.85, 64), SX, 0.52, SZ, {});
  b.add(R, 'neonCyan', ringGeom(46.9, 0.16, 0.14, 64), SX, 0.98, SZ, {});
  b.add(R, 'steelDark', ringGeom(36, 1.25, 0.6, 48), SX, 0.44, SZ, {});
  b.add(R, 'neonCyanSoft', ringGeom(34.2, 0.14, 0.14, 48), SX, 0.72, SZ, {});
  b.add(R, 'steelDark', ringGeom(28, 1.05, 0.55, 40), SX, 0.42, SZ, {});
  b.add(R, 'ceramicBlue', ringGeom(24.0, 1.5, 0.64, 36), SX, 0.5, SZ, {});
  b.add(R, 'neonCyanSoft', ringGeom(22.4, 0.12, 0.12, 36), SX, 0.8, SZ, {});
  // radial ground spokes
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + Math.PI / 12;
    b.addBox(R, 'steel', 22, 0.26, 0.6, SX + Math.cos(a) * 35, 0.5, SZ + Math.sin(a) * 35, { ry: -a, bevel: 0.05 });
    inst.addAt('skynetGroundNode', DETAIL_GEOM.node, 'nodeGlow', SX + Math.cos(a) * 44.6, 1.0, SZ + Math.sin(a) * 44.6, { sx: 0.85, sy: 0.85, sz: 0.85 });
    inst.addAt('skynetGroundNode', DETAIL_GEOM.node, 'nodeGlowWarm', SX + Math.cos(a + 0.16) * 24.0, 1.0, SZ + Math.sin(a + 0.16) * 24.0, { sx: 0.55, sy: 0.55, sz: 0.55 });
  }
  // central charging spire
  b.add(R, 'steelDark', new THREE.CylinderGeometry(6.4, 7.0, 0.9, 20), SX, 0.55, SZ, {});
  b.addBox(R, 'ceramicBlue', 11.0, 2.0, 11.0, SX, 1.5, SZ, { bevel: 0.5 });
  b.addBox(R, 'ceramicBright', 11.8, 0.45, 11.8, SX, 2.72, SZ, { bevel: 0.26 });
  b.add(R, 'neonCyan', ringGeom(5.3, 0.2, 0.18, 24), SX, 2.95, SZ, {});
  const shaftGeo = new THREE.CylinderGeometry(1.75, 3.0, 35.5, 10, 4, false).toNonIndexed();
  shaftGeo.computeVertexNormals();
  b.add(R, 'ceramic', shaftGeo, SX, 2.95 + 17.75, SZ, {});
  for (const [yy, rr] of [[8, 2.75], [16, 2.5], [24, 2.25], [32, 2.0]]) {
    b.add(R, 'ceramicBlue', ringGeom(rr + 0.2, 0.34, 0.4, 20), SX, yy, SZ, {});
    b.add(R, 'neonCyanSoft', ringGeom(rr + 0.42, 0.14, 0.16, 20), SX, yy + 0.25, SZ, {});
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      addBracket(b, R, 'truss', SX + Math.cos(a) * (rr + 0.5), yy - 1.2, SZ + Math.sin(a) * (rr + 0.5), 1.7, 1.7, 0.28, -a + Math.PI / 2, 0);
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + 0.5;
    b.addTruss(R, 'trussLight', V3(SX + Math.cos(a) * 4.4, 0.6, SZ + Math.sin(a) * 4.4), V3(SX + Math.cos(a) * 1.5, 30.0, SZ + Math.sin(a) * 1.5), 0.8, 0.8, 8, { chord: 0.2, brace: 0.08 });
    b.addBox(R, 'concrete', 3.2, 0.5, 3.2, SX + Math.cos(a) * 4.4, 0.45, SZ + Math.sin(a) * 4.4, { bevel: 0.16 });
  }
  // emitter head, rings, beam anchor
  b.add(R, 'ceramicBright', new THREE.CylinderGeometry(1.1, 2.1, 3.4, 14), SX, 40.9, SZ, {});
  b.add(R, 'ceramicBlue', ringGeom(2.9, 0.34, 0.32, 24), SX, 41.4, SZ, {});
  b.add(R, 'neonCyan', ringGeom(3.3, 0.16, 0.16, 24), SX, 42.6, SZ, {});
  b.add(R, 'neonCyanSoft', ringGeom(2.1, 0.14, 0.14, 20), SX, 44.2, SZ, {});
  b.add(R, 'nodeGlow', new THREE.SphereGeometry(1.15, 16, 12), SX, 42.15, SZ, {});
  b.add(R, 'amberEmissive', new THREE.SphereGeometry(0.34, 10, 8), SX, 43.5, SZ + 2.3, {});
  world.fx.skynetBeam = { x: SX, y: 42.4, z: SZ };

  // counter-rotating cable mesh assemblies
  const ringA = skyRing(world, 36, 6.6, 10, 0.15, 10, mats);
  ringA.position.set(SX, 6.6, SZ);
  const ringB = skyRing(world, 27.0, 10.8, 8, 0.52, 8, mats);
  ringB.position.set(SX, 10.8, SZ);
  scene.add(ringA, ringB);
  world.updaters.push((t) => {
    ringA.rotation.y = 0.2 + t * 0.058;
    ringA.position.y = 6.6 + Math.sin(t * 0.42) * 0.35;
    ringB.rotation.y = 0.5 - t * 0.047;
    ringB.position.y = 10.8 - Math.sin(t * 0.42 + 1.1) * 0.3;
  });

  // north-facing sign gantry at the array entrance
  const sZ = 102.0;
  for (const sx of [-1, 1]) {
    b.addTruss(R, 'trussLight', V3(SX + sx * 7.0, 0.6, sZ), V3(SX + sx * 7.0, 12.2, sZ), 0.7, 0.7, 5, { chord: 0.2, brace: 0.08 });
    b.addBox(R, 'concrete', 2.4, 0.5, 2.4, SX + sx * 7.0, 0.5, sZ, { bevel: 0.18 });
    b.addBox(R, 'amberEmissive', 0.44, 0.44, 0.44, SX + sx * 7.0, 12.4, sZ, { bevel: 0.1 });
    addBracket(b, R, 'truss', SX + sx * 7.0, 5.4, sZ, 2.2, 1.7, 0.3, Math.PI / 2, 0);
  }
  b.addLabel(R, 'SKYNET  //  EM LAUNCH ARRAY 01', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 86, sub: 'ELECTROMAGNETIC MASS DRIVER  ·  CHARGE BEAM ACTIVE' }, 12.4, 2.2, SX, 11.4, sZ - 0.32, { ry: Math.PI });
  b.addBox(R, 'steelDark', 12.8, 2.6, 0.24, SX, 11.4, sZ - 0.12, { bevel: 0.09 });
  b.addBox(R, 'neonCyan', 0.3, 2.2, 0.3, SX - 6.1, 11.4, sZ - 0.42, { bevel: 0.06 });
  b.addBox(R, 'warmLight', 0.34, 2.2, 0.34, SX + 6.1, 11.4, sZ - 0.42, { bevel: 0.06 });

  world.anchors.skynet = { x: SX, z: SZ, radius: 48, spireTop: 42.4 };
}

// ------------------------------------------------------- FLOATING ANCHORAGES
function stackContainers(world, cx, rows, cols, topY) {
  const colors = ['containerAmber', 'containerVermilion', 'containerYellow', 'containerTeal', 'containerWhite'];
  let k = 0;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < cols.length; c++) {
      for (let t = 0; t < 2; t++) {
        if (t === 1 && ((r + c) % 3 === 2)) continue; // open top slots for variety
        const mat = colors[(r * 2 + c * 3 + t * 4 + k) % colors.length];
        world.inst.addAt('frtContainers', DETAIL_GEOM.container, mat,
          cx + cols[c] + (t === 1 ? 0.08 : 0), topY + 1.3 + t * 2.72, rows[r] + (t === 1 ? -0.05 : 0));
        k++;
      }
    }
  }
}

function addJibCrane(world, R, cx, cz, topY, ry, colMat = 'yellowPaint') {
  const { b, mats, scene } = world;
  b.addBox(R, 'steelDark', 3.2, 0.7, 3.2, cx, topY + 0.35, cz, { bevel: 0.2 });
  b.addBox(R, colMat, 2.4, 13.0, 2.4, cx, topY + 7.0, cz, { bevel: 0.4 });
  b.addBox(R, 'amberPaint', 2.8, 0.6, 2.8, cx, topY + 11.4, cz, { bevel: 0.2 });
  // boom rotated by ry
  const L = 17.0, reach = 8.2, lift = 8.4;
  const dx = Math.sin(ry) * reach, dz = Math.cos(ry) * reach;
  const bx = cx + dx, bz = cz + dz, by = topY + lift;
  const bx2 = cx + Math.sin(ry) * L, bz2 = cz + Math.cos(ry) * L, by2 = topY + lift - 1.6;
  // boom truss between tower top and tip
  b.addTruss(R, colMat, V3(cx, topY + 10.2, cz), V3(bx2, by2, bz2), 0.9, 0.8, 5, { chord: 0.22, brace: 0.09 });
  b.addBox(R, 'steelDark', 0.3, 3.6, 0.3, bx, by + 0.8, bz, { bevel: 0.05 });
  b.addBox(R, colMat, 2.0, 1.0, 1.4, bx, by - 1.0, bz, { bevel: 0.24, ry });
  b.addBox(R, 'neonCyanSoft', 1.6, 0.12, 0.24, bx, by - 0.45, bz, { bevel: 0.03, ry });
  b.addBox(R, 'amberEmissive', 0.44, 0.44, 0.44, cx, topY + 13.7, cz, { bevel: 0.1 });
  b.addBox(R, 'amberEmissive', 0.4, 0.4, 0.4, bx2, by2 + 0.5, bz2, { bevel: 0.1 });
}

function addBuoy(world, R, x, z, id, topY = 2.9, r = 6.8) {
  const { b, inst, mats } = world;
  b.add(R, 'steelDark', new THREE.CylinderGeometry(r * 1.03, r * 1.18, 1.8, 14), x, topY - 0.9, z, {});
  const deck = new THREE.CircleGeometry(r, 24); deck.rotateX(-Math.PI / 2);
  b.add(R, 'deckDark', deck, x, topY + 0.04, z, { bevelApplied: true });
  b.add(R, 'ceramicBlue', ringGeom(r + 0.15, 0.55, 0.46, 28), x, topY + 0.28, z, {});
  b.add(R, 'neonCyanSoft', ringGeom(r - 0.55, 0.18, 0.16, 28), x, topY + 0.62, z, {});
  b.add(R, 'neonCyan', ringGeom(r * 0.52, 0.14, 0.14, 20), x, topY + 0.14, z, {});
  // mooring bollards
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    b.addBox(R, 'yellowPaint', 1.0, 1.0, 1.0, x + Math.cos(a) * r * 0.7, topY + 0.5, z + Math.sin(a) * r * 0.7, { bevel: 0.22 });
    b.addBox(R, 'neonCyanSoft', 0.3, 0.12, 0.3, x + Math.cos(a) * r * 0.7, topY + 1.06, z + Math.sin(a) * r * 0.7, { bevel: 0.04 });
  }
  // mooring mast with beacon & cross arm
  b.addTruss(R, 'truss', V3(x, topY + 0.2, z), V3(x, topY + 9.2, z), 1.1, 1.1, 4, { chord: 0.24, brace: 0.1 });
  b.addBox(R, 'ceramicBlue', 1.8, 0.8, 1.8, x, topY + 8.6, z, { bevel: 0.24 });
  b.addBox(R, 'amberEmissive', 0.5, 0.5, 0.5, x, topY + 9.45, z, { bevel: 0.12 });
  b.addBox(R, 'ceramicBright', 4.4, 0.3, 0.3, x, topY + 6.4, z, { bevel: 0.08 });
  b.addBox(R, 'neonCyanSoft', 1.2, 0.14, 0.14, x - 1.4, topY + 6.6, z, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 1.2, 0.14, 0.14, x + 1.4, topY + 6.6, z, { bevel: 0.04 });
  // small cargo pods on deck
  b.addBox(R, 'containerYellow', 4.6, 2.2, 2.2, x - r * 0.42, topY + 1.22, z + r * 0.3, { bevel: 0.12 });
  b.addBox(R, 'containerTeal', 4.2, 2.1, 2.1, x - r * 0.28, topY + 1.17, z - r * 0.34, { bevel: 0.12 });
  b.addBox(R, 'neonCyanSoft', 1.4, 0.12, 0.3, x, topY + 3.4, z + r * 0.55, { bevel: 0.03 });
  // label on the mast facing north
  b.addLabel(R, id, { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 110 }, 3.0, 0.8, x, topY + 5.0, z - 0.65, { ry: Math.PI });
  b.addBox(R, 'steelDark', 3.2, 1.0, 0.16, x, topY + 5.0, z - 0.5, { bevel: 0.06 });
  inst.addAt('buoyBeacon', DETAIL_GEOM.padLight, 'amberEmissive', x, topY + 9.8, z);
}

function addPerimeterLights(world) {
  const { inst } = world;
  const ledges = [];
  // east platform edges
  for (let z = -96; z <= 96; z += 16) ledges.push([343, z]);
  for (let x = 162; x <= 336; x += 17) { ledges.push([x, 103]); ledges.push([x, -103]); }
  // north platform
  for (let x = -144; x <= 144; x += 22) ledges.push([x, -203]);
  // south platform
  for (let x = -36; x <= 148; x += 21) ledges.push([x, 203]);
  for (let z = 86; z <= 200; z += 21) ledges.push([150, z]);
  // southwest platform
  for (let x = -166; x <= -46; x += 22) ledges.push([x, 166]);
  for (let z = 92; z <= 164; z += 22) ledges.push([-168, z]);
  // west platform
  for (let z = -92; z <= 80; z += 21) ledges.push([-203, z]);
  for (let z = -90; z <= 80; z += 24) ledges.push([-128, z]);
  let i = 0;
  for (const [x, z] of ledges) {
    inst.addAt('perimLights', DETAIL_GEOM.padLight, 'neonCyanSoft', x, 0.26, z);
    if (i % 4 === 0) inst.addAt('perimAmber', DETAIL_GEOM.padLight, 'amberEmissive', x + 1.2, 0.26, z + 1.2);
    i++;
  }
}

export function buildLaunch(world) {
  if (!world.fx) world.fx = { vapor: [], sparks: [], beams: [] };
  if (!world.fx.vapor) world.fx.vapor = [];
  buildRocketComplex(world);
  buildSkyNet(world);

  const R = 'perimeter';
  const { b, inst, mats } = world;

  // --- floating cargo terminal A (east-south platform) -------------------
  stackContainers(world, 245, [115.4, 122.1, 128.8, 135.5], [230.8, 237.1, 243.4, 249.7, 256.0], 2.6);
  addJibCrane(world, R, 263, 138, 2.6, -0.5, 'yellowPaint');
  for (let i = 0; i < 6; i++) {
    inst.addAt('floatLamp', DETAIL_GEOM.padLight, 'neonCyanSoft', 224 + i * 8, 2.82, 144.4);
  }
  b.addLabel(R, 'FLOATING CARGO TERMINAL  //  ANNEX A', { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 72 }, 10.2, 1.9, 248, 7.6, 110.6, { ry: Math.PI });
  b.addBox(R, 'trussLight', 0.6, 7.2, 0.6, 236.5, 4.1, 110.8, { bevel: 0.12 });
  b.addBox(R, 'trussLight', 0.6, 7.2, 0.6, 260.5, 4.1, 110.8, { bevel: 0.12 });
  b.addBox(R, 'steelDark', 11.6, 2.2, 0.22, 248, 7.6, 110.8, { bevel: 0.08 });

  // --- floating cargo terminal B (west-north platform) -------------------
  stackContainers(world, -212, [107.6, 114.3, 121.0, 127.7], [-226.2, -220.0, -213.8, -207.6], 2.6);
  addJibCrane(world, R, -197.5, 130.5, 2.6, 2.35, 'amberPaint');
  for (let i = 0; i < 5; i++) {
    inst.addAt('floatLamp', DETAIL_GEOM.padLight, 'neonCyanSoft', -231 + i * 9, 2.82, 136.4);
  }
  b.addLabel(R, 'FLOATING CARGO TERMINAL  //  ANNEX B', { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 72 }, 10.2, 1.9, -214, 7.4, 100.4, { ry: Math.PI });
  b.addBox(R, 'trussLight', 0.6, 7.0, 0.6, -225.5, 4.0, 100.8, { bevel: 0.12 });
  b.addBox(R, 'trussLight', 0.6, 7.0, 0.6, -202.5, 4.0, 100.8, { bevel: 0.12 });
  b.addBox(R, 'steelDark', 11.6, 2.2, 0.22, -214, 7.4, 100.8, { bevel: 0.08 });

  // --- floating cargo terminal C (north-east platform) -------------------
  stackContainers(world, 205, [-143.4, -136.7], [192.0, 198.3, 204.6, 210.9], 2.6);
  addJibCrane(world, R, 218.6, -119.5, 2.6, 0.5, 'yellowPaint');
  b.addLabel(R, 'CARGO  //  ANNEX C', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 84 }, 5.0, 1.3, 205, 6.2, -156.2, { ry: Math.PI });
  b.addBox(R, 'trussLight', 0.5, 5.8, 0.5, 195.5, 3.2, -156.4, { bevel: 0.1 });
  b.addBox(R, 'trussLight', 0.5, 5.8, 0.5, 214.5, 3.2, -156.4, { bevel: 0.1 });
  b.addBox(R, 'steelDark', 6.4, 1.8, 0.2, 205, 6.2, -156.0, { bevel: 0.07 });

  // --- outer mooring buoys -----------------------------------------------
  addBuoy(world, R, 282, 160, 'MOORING BUOY  B-01', 2.9, 6.8);
  addBuoy(world, R, -242, 152, 'MOORING BUOY  B-02', 2.9, 6.6);
  addBuoy(world, R, 232, -160, 'MOORING BUOY  B-03', 2.9, 6.8);
  addBuoy(world, R, 175, -176, 'MOORING BUOY  B-04', 2.9, 6.0);
  addBuoy(world, R, -165, -182, 'MOORING BUOY  B-05', 2.9, 6.2);
  addBuoy(world, R, -118, 184, 'MOORING BUOY  B-06', 2.9, 6.4);

  addPerimeterLights(world);
  world.anchors.perimeter = { platforms: [[245, 127], [-212, 118], [205, -133]], buoys: [[282, 160], [-242, 152], [232, -160], [175, -176], [-165, -182], [-118, 184]] };
}
