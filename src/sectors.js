import * as THREE from 'three';
import { chamferBox, wedgeGeom, ringGeom, pipeGeom, addLouver, addBracket, DETAIL_GEOM, mergeGeoms, segmentMatrix, basisX } from './hardSurface.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function partsGroup(parts, mats, name = 'animated', cast = true) {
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

function shrub(world, name, x, y, z, sx, sy, sz, color) {
  world.inst.add(name, DETAIL_GEOM.foliage, 'leaf',
    new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, x * 0.3, z * 0.2)), V3(sx, sy, sz)),
    new THREE.Color(color));
}

function smallTree(world, x, y, z, s, color = 0x82c8ad) {
  const { inst } = world;
  inst.add('treeTrunk', DETAIL_GEOM.trunk, 'trunk',
    new THREE.Matrix4().compose(V3(x, y + 1.0 * s, z), new THREE.Quaternion(), V3(0.45 * s, 2.2 * s, 0.45 * s)));
  inst.add('treeLeaf', DETAIL_GEOM.foliage, 'leaf',
    new THREE.Matrix4().compose(V3(x, y + 2.8 * s, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.7, 0.1)), V3(1.05 * s, 0.95 * s, 1.05 * s)),
    new THREE.Color(color));
}

function addBar(world, name, p0, p1, matName, geom) {
  const { matrix, length } = segmentMatrix(p0, p1);
  const m = matrix.clone().multiply(new THREE.Matrix4().makeScale(length, 1, 1));
  world.inst.add(name, geom, matName, m);
}
let _strutBar = null;
function strutBar() { if (!_strutBar) _strutBar = chamferBox(1, 0.18, 0.18, 0.03); return _strutBar; }

// ---------------------------------------------------------------------- NORTH
function stationHall(world, region, cx, cz, w, h, d, title, sub) {
  const { b, mats } = world;
  const y0 = 0.12;
  b.addBox(region, 'ceramic', w + 5, 0.6, d + 5, cx, 0.3, cz, { bevel: 0.28 });
  b.addBox(region, 'ceramicBlue', w, h, d, cx, y0 + h / 2, cz, { bevel: 0.6 });
  // south face curtain wall (toward the main deck)
  const zf = cz + d / 2;
  b.addBox(region, 'warmWindowDim', w - 8, 3.2, 0.1, cx, y0 + 3.4, zf + 0.05, { bevel: 0.03 });
  b.addBox(region, 'glass', w - 8, 3.4, 0.1, cx, y0 + 3.4, zf + 0.16, { bevel: 0.03 });
  b.addBox(region, 'glassFrost', w - 8, 3.2, 0.08, cx, y0 + 3.4, zf + 0.10, { bevel: 0.03 });
  for (let x = cx - w / 2 + 3; x <= cx + w / 2 - 3; x += 4.4) {
    b.addBox(region, 'trussLight', 0.28, 3.8, 0.34, x, y0 + 3.4, zf + 0.25, { bevel: 0.07 });
  }
  b.addBox(region, 'ceramic', w + 1.0, 0.42, 0.6, cx, y0 + 5.5, zf + 0.2, { bevel: 0.14 });
  b.addBox(region, 'neonCyanSoft', w - 1.0, 0.12, 0.3, cx, y0 + 5.72, zf + 0.42, { bevel: 0.04 });
  // roof overhang
  b.addBox(region, 'ceramicBright', w + 9, 0.7, d + 8, cx, y0 + h + 0.32, cz, { bevel: 0.42 });
  b.addBox(region, 'neonCyan', w + 8, 0.15, 0.34, cx, y0 + h + 0.74, cz + d / 2 + 3.8, { bevel: 0.05 });
  b.addBox(region, 'neonCyan', w + 8, 0.15, 0.34, cx, y0 + h + 0.74, cz - d / 2 - 3.8, { bevel: 0.05 });
  for (let x = cx - w / 2 + 4; x <= cx + w / 2 - 4; x += 6.5) {
    b.addBox(region, 'trussLight', 0.3, 0.24, d + 6, x, y0 + h + 0.76, cz, { bevel: 0.06 });
  }
  // entrance canopy (south side) with columns & warm soffit
  b.addBox(region, 'ceramicBlue', w * 0.6, 0.34, 4.2, cx, y0 + 6.2, zf + 3.0, { bevel: 0.16 });
  b.addBox(region, 'warmCeiling', w * 0.5, 0.1, 2.4, cx, y0 + 5.96, zf + 3.0, { bevel: 0.04 });
  for (const sx of [-1, 1]) {
    b.addBox(region, 'trussLight', 0.42, 6.0, 0.42, cx + sx * (w * 0.5 - 1.2), y0 + 3.1, zf + 4.6, { bevel: 0.1 });
  }
  addLouver(b, region, mats, cx + w / 2 - 8, y0 + h + 1.0, cz - 2, 5.2, 2.2, 1.1, 0, { frame: 'ceramicBlue', slat: 'steel' });
  addLouver(b, region, mats, cx - w / 2 + 8, y0 + h + 1.0, cz + 2, 4.4, 2.0, 1.1, 0, { frame: 'ceramicBlue', slat: 'steel' });
  const sw = Math.min(12, w * 0.42), sy = y0 + h + 1.86, sz = zf + 4.0 + 0.34;
  b.addLabel(region, title, { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 74, sub }, sw, 1.9, cx, sy, sz, { ry: 0 });
  b.addBox(region, 'steelDark', sw + 0.4, 2.3, 0.22, cx, sy, sz - 0.16, { bevel: 0.08 });
  for (const sx of [-1, 1]) b.addBox(region, 'trussLight', 0.3, 1.0, 0.3, cx + sx * (sw * 0.42), y0 + h + 1.0, sz - 0.2, { bevel: 0.06 });
}

function buildNorth(world) {
  const { b, inst, mats, scene } = world;
  const R = 'north';

  // --- elevated maglev guideway at z = -112 ---------------------------
  const MZ = -112, MY = 7.5;
  b.addBox(R, 'ceramicBright', 268, 0.5, 6.2, 0, MY + 0.25, MZ, { bevel: 0.22 });
  b.addBox(R, 'deckDark', 264, 0.08, 2.2, 0, MY + 0.54, MZ, { bevel: 0.03 });
  b.addBox(R, 'neonCyanSoft', 264, 0.12, 0.3, 0, MY + 0.60, MZ + 2.65, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 264, 0.12, 0.3, 0, MY + 0.60, MZ - 2.65, { bevel: 0.04 });
  b.addBox(R, 'amberPaint', 250, 0.08, 0.22, 0, MY + 0.58, MZ, { bevel: 0.02 });
  b.addTruss(R, 'truss', V3(-134, MY - 1.0, MZ), V3(134, MY - 1.0, MZ), 4.6, 1.6, 26, { chord: 0.28, brace: 0.12 });
  for (let i = 0; i < 13; i++) {
    const x = -126 + i * 21;
    b.addTruss(R, 'truss', V3(x, 0.2, MZ), V3(x, MY - 1.0, MZ), 2.8, 2.6, 3, { chord: 0.3, brace: 0.13 });
    b.addBox(R, 'concrete', 4.6, 0.5, 4.6, x, 0.35, MZ, { bevel: 0.18 });
    b.addBox(R, 'neonCyanSoft', 0.3, 0.14, 0.3, x, 4.8, MZ + 1.6, { bevel: 0.05 });
  }
  for (const x of [-136, 136]) {
    b.addBox(R, 'ceramicBlue', 4.4, 3.2, 8.0, x, MY + 1.8, MZ, { bevel: 0.5 });
    b.addBox(R, 'vermilionEmissive', 0.6, 0.5, 0.6, x, MY + 3.6, MZ, { bevel: 0.12 });
  }
  // stairs/escalators from ground up to the platforms near both stops
  for (const [ex, s] of [[-106, 1], [108, -1]]) {
    const g = chamferBox(3.8, 0.34, 16.0, 0.12);
    b.add(R, 'steel', g, ex, 4.0, MZ + 8.6, { rx: Math.atan2(MY, 16), ry: 0 });
    b.add(R, 'glassFrost', chamferBox(3.8, 0.9, 0.14, 0.03), ex, 4.4, MZ + 8.6, { rx: Math.atan2(MY, 16) });
    b.addBox(R, 'neonCyanSoft', 0.3, 0.15, 3.4, ex, 0.8, MZ + 1.2, { bevel: 0.04 });
  }
  // small stop shelters along the guideway
  for (const [sx, s] of [[-102, 1], [104, -1]]) {
    b.addBox(R, 'ceramicBlue', 18, 3.8, 2.2, sx, MY + 2.2, MZ + s * 4.6, { bevel: 0.35 });
    b.addBox(R, 'ceramicBright', 20, 0.4, 4.6, sx, MY + 4.4, MZ + s * 5.2, { bevel: 0.2 });
    b.addBox(R, 'warmCeiling', 16, 0.1, 1.6, sx, MY + 4.14, MZ + s * 5.0, { bevel: 0.04 });
    b.addBox(R, 'neonCyan', 18, 0.14, 0.3, sx, MY + 4.56, MZ + s * 7.4, { bevel: 0.04 });
  }

  // --- two maglev trains gliding in opposite directions ----------------
  function trainParts(cars = 4) {
    const P = [];
    const add = (mat, geom, x, y, z, rx, ry, rz) => P.push({ mat, geom, x, y, z, rx: rx || 0, ry: ry || 0, rz: rz || 0 });
    for (let i = 0; i < cars; i++) {
      const x = (i - (cars - 1) / 2) * 16.2;
      add('ceramicBright', chamferBox(15.4, 2.6, 3.5, 0.85), x, 1.25, 0);
      add('ceramicBlue', chamferBox(15.0, 0.9, 3.3, 0.42), x, 0.15, 0);
      add('ceramicBright', chamferBox(7.5, 0.9, 2.9, 0.4), x + 6.0, 2.55, 0);
      add('neonCyanSoft', chamferBox(14.6, 0.12, 0.22, 0.03), x, 1.55, 1.76);
      add('neonCyanSoft', chamferBox(14.6, 0.12, 0.22, 0.03), x, 1.55, -1.76);
      add('amberPaint', chamferBox(2.0, 0.2, 0.2, 0.05), x - 5.0, 2.1, 1.82);
      for (const z of [1.74, -1.74]) {
        for (let w = 0; w < 4; w++) add('warmWindow', chamferBox(2.0, 0.58, 0.12, 0.05), x - 4.8 + w * 3.0, 2.15, z);
      }
      add('steelDark', chamferBox(1.0, 0.8, 3.3, 0.18), x - (cars / 2 - 1) * 16.2 + 0.6, 0.72, 0);
      add('steelDark', chamferBox(1.1, 0.45, 1.1, 0.12), x - 5.4, 0.25, 1.15);
      add('steelDark', chamferBox(1.1, 0.45, 1.1, 0.12), x + 5.4, 0.25, -1.15);
    }
    add('ceramicBlue', chamferBox(1.6, 2.2, 2.8, 0.4), -(cars - 1) / 2 * 16.2 - 8.0, 1.5, 0);
    add('ceramicBlue', chamferBox(1.6, 2.2, 2.8, 0.36), (cars - 1) / 2 * 16.2 + 8.0, 0.5, 1.5);
    add('neonCyan', chamferBox(0.2, 0.34, 2.2, 0.04), (cars - 1) / 2 * 16.2 + 8.9, 1.4, 0);
    add('neonCyan', chamferBox(0.2, 0.34, 2.2, 0.04), -(cars - 1) / 2 * 16.2 - 8.9, 1.4, 0);
    return P;
  }
  const trainA = partsGroup(trainParts(4), mats, 'maglevTrainA');
  trainA.position.set(-60, MY + 0.95, MZ);
  const trainB = partsGroup(trainParts(3), mats, 'maglevTrainB');
  trainB.position.set(110, MY + 0.95, MZ);
  trainB.rotation.y = Math.PI;
  scene.add(trainA, trainB);
  world.updaters.push((t) => {
    trainA.position.x = -112 + ((t * 15.5 + 40) % 224);
    trainB.position.x = 112 - ((t * 13.5 + 150) % 224);
  });

  // --- low-profile station halls framing the planet ---------------------
  stationHall(world, R, -104, -139, 48, 7.4, 19, 'ORBITAL MAGLEV  //  NORTH TERMINAL', 'NORTH LINE  ·  PLATFORM 01');
  stationHall(world, R, 112, -139, 40, 6.4, 17, 'ORBITAL MAGLEV  //  STATION 02', 'NORTH LINE  ·  PLATFORM 02');

  // --- twin-tower arch bridge at z = -176 ------------------------------
  const BZ = -176, DY = 9.65;
  b.addBox(R, 'ceramic', 186, 0.7, 11, 0, DY, BZ, { bevel: 0.3 });
  b.addBox(R, 'deckDark', 178, 0.08, 4.6, 0, DY + 0.42, BZ, { bevel: 0.03 });
  b.addBox(R, 'neonCyanSoft', 178, 0.12, 0.32, 0, DY + 0.48, BZ + 4.7, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 178, 0.12, 0.32, 0, DY + 0.48, BZ - 4.7, { bevel: 0.04 });
  b.addBox(R, 'amberPaint', 176, 0.07, 0.22, 0, DY + 0.47, BZ, { bevel: 0.02 });
  b.addTruss(R, 'truss', V3(-88, DY - 0.85, BZ), V3(88, DY - 0.85, BZ), 9.0, 1.5, 26, { chord: 0.26, brace: 0.11 });
  for (let x = -84; x <= 84; x += 12) {
    inst.addAt('bridgeLamp', DETAIL_GEOM.padLight, 'neonCyanSoft', x, DY + 0.56, BZ + 4.2);
    inst.addAt('bridgeLamp', DETAIL_GEOM.padLight, 'neonCyanSoft', x, DY + 0.56, BZ - 4.2);
  }
  // twin towers
  for (const sx of [-1, 1]) {
    const TX = sx * 70;
    b.addBox(R, 'steelDark', 8.0, 1.4, 9.5, TX, 1.0, BZ, { bevel: 0.35 });
    b.addBox(R, 'ceramicBright', 4.8, 58, 6.2, TX, 30, BZ, { bevel: 0.85 });
    b.addBox(R, 'ceramicBlue', 5.6, 8.0, 7.0, TX, 8.0, BZ, { bevel: 0.5 });
    b.addBox(R, 'ceramicBlue', 5.6, 3.0, 7.0, TX, 57.0, BZ, { bevel: 0.5 });
    b.addBox(R, 'ceramicBlue', 6.6, 0.5, 7.6, TX, 59.2, BZ, { bevel: 0.24 });
    b.addBox(R, 'neonCyan', 0.18, 44, 0.36, TX, 31, BZ + 3.2, { bevel: 0.05 });
    b.addBox(R, 'neonCyanSoft', 0.18, 44, 0.36, TX, 31, BZ - 3.2, { bevel: 0.05 });
    b.addBox(R, 'amberEmissive', 0.6, 0.6, 0.6, TX, 60.0, BZ, { bevel: 0.15 });
    addLouver(b, R, mats, TX, 24, BZ + 3.0, 2.2, 4.4, 0.7, 0, { frame: 'ceramicBlue', slat: 'steel' });
    // vertical warm window slot bands
    for (const y of [16, 28, 40, 50]) {
      for (const s of [1, -1]) {
        inst.addAt('bridgeWin', DETAIL_GEOM.window, 'warmWindow', TX, y, BZ + s * 3.16, { ry: s > 0 ? 0 : Math.PI, sx: 2.0, sy: 1.6 });
      }
    }
  }
  // arch ribs (two planes) + hangers
  const archY = (x) => 33 + 23 * (1 - (x / 70) * (x / 70));
  for (const zr of [BZ - 3.1, BZ + 3.1]) {
    const N = 18;
    for (let i = 0; i < N; i++) {
      const x0 = -70 + (140 * i) / N, x1 = -70 + (140 * (i + 1)) / N;
      const xm = (x0 + x1) / 2, y0 = archY(x0), y1 = archY(x1), ym = (y0 + y1) / 2;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const rz = Math.atan2(y1 - y0, x1 - x0);
      b.add(R, i % 2 ? 'trussLight' : 'ceramic', chamferBox(len + 0.25, 1.15, 1.45, 0.22), xm, ym, zr, { rz });
    }
    for (let x = -56; x <= 56; x += 8) {
      const top = archY(x) - 0.6, bottom = DY + 0.2;
      const hgt = top - bottom;
      if (hgt > 0.5) b.addBox(R, 'steel', 0.28, hgt, 0.28, x, bottom + hgt / 2, zr, { bevel: 0.05 });
    }
  }
  b.addBox(R, 'neonCyanSoft', 140, 0.14, 0.34, 0, archY(0) + 0.72, BZ, { bevel: 0.05 });
  b.addLabel(R, 'ORBITAL LINK BRIDGE', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 78 }, 10.0, 1.6, 0, DY + 2.6, BZ + 6.2, { ry: 0 });
  b.addBox(R, 'steelDark', 10.4, 1.95, 0.22, 0, DY + 2.6, BZ + 5.95, { bevel: 0.08 });
  world.anchors.north = { maglevZ: MZ, archBridgeZ: BZ };
}

// ----------------------------------------------------------------------- EAST
function addGeodesicDome(world, region, cx, cz, r, detail, baseY = 0.42) {
  const { b, inst, mats, scene } = world;
  // base ring & floor
  b.addBox(region, 'ceramicBlue', r * 2.25, 0.45, r * 2.25, cx, 0.35, cz, { bevel: 0.3 });
  b.addBox(region, 'deckDark', r * 1.9, 0.12, r * 1.9, cx, 0.58, cz, { bevel: 0.05 });
  b.add(region, 'neonCyan', ringGeom(r * 0.98, 0.26, 0.16, 36), cx, 0.40, cz, {});
  b.add(region, 'neonCyanSoft', ringGeom(r * 0.55, 0.2, 0.14, 28), cx, baseY + 0.1, cz, {});
  // interior console pods, lab pedestals & warm glow ring
  b.addBox(region, 'ceramic', 2.2, 2.0, 2.2, cx, 1.6, cz, { bevel: 0.3 });
  b.addBox(region, 'nodeGlow', 1.1, 0.5, 1.1, cx, 2.7, cz, { bevel: 0.14 });
  b.addBox(region, 'warmCeiling', r * 0.5, 0.1, r * 0.5, cx - r * 0.35, 1.2, cz + r * 0.18, { bevel: 0.04 });
  b.addBox(region, 'steelDark', r * 0.5, 1.8, 1.4, cx + r * 0.35, 1.2, cz - r * 0.15, { bevel: 0.24 });
  b.addBox(region, 'neonCyanSoft', r * 0.44, 0.1, 0.3, cx + r * 0.35, 2.2, cz - r * 0.85, { bevel: 0.04 });
  // geodesic upper shell: clipped icosahedron triangles (glass panes)
  const ico = new THREE.IcosahedronGeometry(r, detail).toNonIndexed();
  const pos = ico.attributes.position;
  const tris = [];
  const edges = new Map();
  const keyOf = (v) => `${Math.round(v[0] * 50)},${Math.round(v[1] * 50)},${Math.round(v[2] * 50)}`;
  const compress = (v) => [v[0], Math.max(v[1], 0) * 0.8, v[2]];
  for (let i = 0; i < pos.count; i += 3) {
    const a = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const b2 = [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)];
    const c = [pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)];
    const cy = (a[1] + b2[1] + c[1]) / 3;
    if (cy < 0.06 * r) continue;
    const aa = compress(a), bb = compress(b2), cc = compress(c);
    tris.push(...aa, ...bb, ...cc);
    for (const [p, q] of [[aa, bb], [bb, cc], [cc, aa]]) {
      const k1 = keyOf(p), k2 = keyOf(q);
      const k = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      if (!edges.has(k)) edges.set(k, [p, q]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mats.glassFrost);
  mesh.position.set(cx, baseY, cz);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.noAO = true;
  scene.add(mesh);
  for (const [, [p0, p1]] of edges) {
    addBar(world, 'domeStrut', V3(cx + p0[0], baseY + p0[1], cz + p0[2]), V3(cx + p1[0], baseY + p1[1], cz + p1[2]), 'ceramicBlue', strutBar());
  }
  // hub cap & radial node ring at the apex
  b.add(region, 'ceramicBright', ringGeom(0.9, 0.28, 0.3, 12), cx, baseY + r * 0.8 + 0.15, cz, {});
  inst.addAt('domeNode', DETAIL_GEOM.node, 'nodeGlow', cx, baseY + r * 0.8 + 0.4, cz, { sx: 0.8, sy: 0.8, sz: 0.8 });
}

function addResidence(world, region, cx, cz, tiers, title) {
  const { b, inst, mats } = world;
  const winBrights = [];
  for (let ti = 0; ti < tiers.length; ti++) {
    const T = tiers[ti];
    const yc = T.y0 + T.h / 2;
    b.addBox(region, 'ceramic', T.w + 2.4, 2.6, T.d + 2.4, cx, T.y0 + 1.3, cz, { bevel: 0.4 });
    b.addBox(region, 'ceramic', T.w, T.h - 2.6, T.d, cx, T.y0 + 2.6 + (T.h - 2.6) / 2, cz, { bevel: 0.62 });
    b.addBox(region, 'ceramicBlue', T.w + 1.6, 0.34, T.d + 1.6, cx, T.y0 + 0.35, cz, { bevel: 0.16 });
    b.addBox(region, 'neonCyanSoft', T.w + 1.2, 0.14, 0.3, cx, T.y0 + 2.75, cz + T.d / 2 + 0.9, { bevel: 0.04 });
    b.addBox(region, 'neonCyanSoft', T.w + 1.2, 0.14, 0.3, cx, T.y0 + 2.75, cz - T.d / 2 - 0.9, { bevel: 0.04 });
    b.addBox(region, 'neonCyanSoft', 0.3, 0.14, T.d + 1.2, cx + T.w / 2 + 0.9, T.y0 + 2.75, cz, { bevel: 0.04 });
    b.addBox(region, 'neonCyanSoft', 0.3, 0.14, T.d + 1.2, cx - T.w / 2 - 0.9, T.y0 + 2.75, cz, { bevel: 0.04 });
    // balconies & warm windows on 2 levels per tier
    const levels = T.h > 14 ? [T.y0 + 2.4, T.y0 + T.h * 0.60] : [T.y0 + 2.2];
    for (const lv of levels) {
      for (const s of [1, -1]) {
        // Z faces
        const slabW = T.w * 0.62;
        b.addBox(region, 'ceramicBright', slabW, 0.18, 1.9, cx, lv, cz + s * (T.d / 2 + 0.95), { bevel: 0.07 });
        b.addBox(region, 'glassFrost', slabW, 1.05, 0.12, cx, lv + 0.62, cz + s * (T.d / 2 + 1.82), { bevel: 0.03 });
        b.addBox(region, 'steel', slabW + 0.1, 0.14, 0.18, cx, lv + 1.18, cz + s * (T.d / 2 + 1.82), { bevel: 0.04 });
        for (let p = -2; p <= 2; p++) {
          inst.addAt('resPost', DETAIL_GEOM.railPost, 'trussLight', cx + slabW * 0.5 * p / 2 * 0.92, lv + 0.62, cz + s * (T.d / 2 + 1.84), { sy: 0.78 });
        }
        // awning over some balconies (warm accent)
        if ((ti + (s > 0 ? 0 : 1)) % 2 === 0) {
          b.addBox(region, 'awning', 3.2, 0.14, 1.25, cx - slabW * 0.24, lv + 2.55, cz + s * (T.d / 2 + 0.4), { rx: s > 0 ? 0.26 : -0.26, bevel: 0.05 });
        }
        b.addBox(region, s > 0 ? 'warmWindow' : 'warmWindowDim', 0.16, 0.65, slabW * 0.86, cx, lv + 1.2, cz + s * (T.d / 2 + 0.02), { bevel: 0.03 });
        for (const wx of [-T.w * 0.24, T.w * 0.2]) {
          inst.addAt((ti + lv > 30) ? 'resWinDim' : 'resWin', DETAIL_GEOM.window, (ti + lv > 30) ? 'warmWindowDim' : 'warmWindow',
            cx + wx, lv + 2.8, cz + s * (T.d / 2 + 0.09), { ry: s > 0 ? 0 : Math.PI, sx: 2.1, sy: 0.95 });
        }
        // X faces
        const slabD = T.d * 0.62;
        b.addBox(region, 'ceramicBright', 1.9, 0.18, slabD, cx + s * (T.w / 2 + 0.95), lv, cz, { bevel: 0.07 });
        b.addBox(region, 'glassFrost', 0.12, 1.05, slabD, cx + s * (T.w / 2 + 1.82), lv + 0.62, cz, { bevel: 0.03 });
        b.addBox(region, 'steel', 0.18, 0.14, slabD + 0.1, cx + s * (T.w / 2 + 1.82), lv + 1.18, cz, { bevel: 0.04 });
        for (let p = -2; p <= 2; p++) {
          inst.addAt('resPost', DETAIL_GEOM.railPost, 'trussLight', cx + s * (T.w / 2 + 1.84), lv + 0.62, cz + slabD * 0.5 * p / 2 * 0.92, { sy: 0.78 });
        }
        if ((ti + (s > 0 ? 1 : 0)) % 2 === 1) {
          b.addBox(region, 'awning', 1.25, 0.14, 3.2, cx + s * (T.w / 2 + 0.4), lv + 2.55, cz + slabD * 0.2, { rz: s > 0 ? -0.26 : 0.26, bevel: 0.05 });
        }
        for (const wz of [-T.d * 0.24, T.d * 0.2]) {
          inst.addAt((ti + lv) > 32 ? 'resWinDim' : 'resWin', DETAIL_GEOM.window, (ti + lv) > 32 ? 'warmWindowDim' : 'warmWindow',
            cx + s * (T.w / 2 + 0.09), lv + 2.8, cz + wz, { ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, sx: 2.1, sy: 0.95 });
        }
      }
    }
    // a few balcony shrubs / garden boxes
    if (ti % 2 === 0) {
      shrub(world, 'balconyShrub', cx + T.w * 0.24, lv_of_last(levels) + 0.9, cz + T.d / 2 + 1.65, 0.42, 0.32, 0.42, 0x6fb894);
      shrub(world, 'balconyShrub', cx - T.w * 0.22, lv_of_last(levels) + 0.9, cz - T.d / 2 - 1.65, 0.42, 0.32, 0.42, 0x7cc4a6);
      b.addBox(region, 'ceramicBlue', 2.4, 0.4, 0.5, cx + T.w * 0.24, lv_of_last(levels) + 0.3, cz + T.d / 2 + 1.6, { bevel: 0.12 });
    }
  }
  // rooftop garden on the last tier
  const top = tiers[tiers.length - 1];
  const roofY = top.y0 + top.h;
  const tw = top.w;
  b.addBox(region, 'ceramicBlue', tw * 0.85, 0.4, tw * 0.85, cx, roofY + 0.2, cz, { bevel: 0.16 });
  b.addBox(region, 'soil', tw * 0.76, 0.12, tw * 0.76, cx, roofY + 0.44, cz, { bevel: 0.04 });
  smallTree(world, cx - tw * 0.24, roofY + 0.5, cz + tw * 0.18, 0.75, 0x84caad);
  smallTree(world, cx + tw * 0.22, roofY + 0.5, cz - tw * 0.2, 0.62, 0x6fb796);
  shrub(world, 'roofShrub', cx + tw * 0.15, roofY + 0.95, cz + tw * 0.24, 0.55, 0.4, 0.55, 0x8fd2b0);
  shrub(world, 'roofShrub', cx - tw * 0.3, roofY + 0.9, cz - tw * 0.16, 0.5, 0.38, 0.5, 0x74bf9e);
  b.addBox(region, 'neonCyan', tw + 2.0, 0.14, 0.32, cx, top.y0 + 2.5, cz - top.d / 2 - 0.95, { bevel: 0.04 });
  b.addBox(region, 'neonCyan', tw + 2.0, 0.14, 0.32, cx, top.y0 + 2.5, cz + top.d / 2 + 0.95, { bevel: 0.04 });
  if (title) {
    const tw2 = tiers[0];
    b.addLabel(region, title, { bg: '#2a1409', fg: '#ffe8c6', accent: '#ffb45a', size: 76 }, 5.4, 1.2, cx - tw2.w / 2 - 1.3, 5.4, cz, { ry: -Math.PI / 2 });
    b.addBox(region, 'steelDark', 5.8, 1.5, 0.22, cx - tw2.w / 2 - 1.15, 5.4, cz, { bevel: 0.08 });
  }
}
function lv_of_last(levels) { return levels[levels.length - 1]; }

function addDishStatic(world, region, x, z, yTop, rad, yaw, tilt, id) {
  const { b, mats } = world;
  const pts = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(rad * 0.16, rad * 0.02), new THREE.Vector2(rad * 0.42, rad * 0.06),
    new THREE.Vector2(rad * 0.7, rad * 0.13), new THREE.Vector2(rad * 0.94, rad * 0.24), new THREE.Vector2(rad, rad * 0.3), new THREE.Vector2(rad * 0.95, rad * 0.26),
  ];
  const bowl = new THREE.LatheGeometry(pts, 30);
  b.add(region, 'dishShell', bowl, x, yTop, z, { rx: tilt, ry: yaw });
  // pedestal truss tower & base
  b.addBox(region, 'steelDark', 4.2, 0.5, 4.2, x, 0.35, z, { bevel: 0.16 });
  b.addTruss(region, 'trussLight', V3(x, 0.5, z), V3(x, yTop - 1.0, z), 1.7, 1.7, 4, { chord: 0.24, brace: 0.1 });
  b.addBox(region, 'ceramicBlue', 2.6, 0.7, 2.6, x, yTop - 0.8, z, { bevel: 0.2 });
  b.addBox(region, 'ceramicBlue', 2.6, 0.7, 2.6, x, yTop - 0.2, z, { bevel: 0.2 });
  // feed mast & receivers (tilted with bowl approx)
  b.addBox(region, 'trussLight', 0.26, rad * 0.55, 0.26, x, yTop + rad * 0.2, z, { bevel: 0.05, rx: tilt * 0.6 });
  b.addBox(region, 'ceramicBright', 0.7, 0.5, 0.7, x, yTop + rad * 0.32, z, { bevel: 0.12 });
  b.addBox(region, 'neonCyanSoft', 0.5, 0.14, 0.5, x, yTop + rad * 0.4 + 0.2, z, { bevel: 0.03 });
  // radiating rib boxes under the bowl (flattened backside)
  const backY = yTop + rad * 0.06;
  b.addBox(region, 'steelDark', rad * 1.5, 0.32, rad * 0.42, x, backY, z, { bevel: 0.1, rx: tilt, ry: yaw });
  b.addBox(region, 'ceramic', rad * 0.7, 0.4, rad * 0.55, x, backY - 0.25, z, { bevel: 0.12, rx: tilt, ry: yaw });
}

function addDishAnimated(world, region, x, z, yTop, rad, tilt, speed, phase) {
  const { b, mats, scene } = world;
  b.addBox(region, 'steelDark', 4.2, 0.5, 4.2, x, 0.35, z, { bevel: 0.16 });
  b.addBox(region, 'ceramicBlue', 2.6, 0.7, 2.6, x, yTop - 0.8, z, { bevel: 0.2 });
  const grp = new THREE.Group();
  grp.position.set(x, yTop, z);
  const pts = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(rad * 0.16, rad * 0.02), new THREE.Vector2(rad * 0.42, rad * 0.06),
    new THREE.Vector2(rad * 0.7, rad * 0.13), new THREE.Vector2(rad * 0.94, rad * 0.24), new THREE.Vector2(rad, rad * 0.3), new THREE.Vector2(rad * 0.95, rad * 0.26),
  ];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mats.dishShell);
  bowl.rotation.x = tilt; bowl.castShadow = false; bowl.receiveShadow = true; bowl.userData.noAO = true;
  const back = new THREE.Mesh(chamferBox(rad * 1.45, 0.28, rad * 0.4, 0.08), mats.steelDark);
  back.position.y = rad * 0.06; back.rotation.x = tilt; grp.add(bowl, back);
  const feed = new THREE.Mesh(chamferBox(0.24, rad * 0.55, 0.24, 0.05), mats.trussLight);
  feed.position.set(0, rad * 0.22, 0); feed.rotation.x = tilt * 0.6; grp.add(feed);
  const feedHead = new THREE.Mesh(chamferBox(0.6, 0.45, 0.6, 0.1), mats.ceramicBright);
  feedHead.position.y = rad * 0.34; grp.add(feedHead);
  const glow = new THREE.Mesh(chamferBox(0.42, 0.12, 0.42, 0.03), mats.neonCyanSoft);
  glow.position.y = rad * 0.42 + 0.15; grp.add(glow);
  // pedestal truss as merged group child
  const ped = partsGroup([
    { mat: 'trussLight', geom: chamferBox(1.15, yTop - 1.0, 1.15, 0.2), x: 0, y: -((yTop - 1.0) / 2 + 0.7), z: 0 },
    { mat: 'ceramicBlue', geom: chamferBox(2.3, 0.5, 2.3, 0.16), x: 0, y: -(0.9), z: 0 },
  ], mats, 'dishPed');
  grp.add(ped);
  scene.add(grp);
  world.updaters.push((t) => { grp.rotation.y = phase + t * speed; });
}

function buildEast(world) {
  const { b, inst, mats, scene } = world;
  const R = 'east';

  // --- supertall research spire at (232, -58) ---------------------------
  const SX = 232, SZ = -58;
  b.addBox(R, 'steelDark', 30, 1.1, 30, SX, 0.62, SZ, { bevel: 0.4 });
  b.addBox(R, 'ceramic', 28, 8.4, 28, SX, 4.7, SZ, { bevel: 0.8 });
  b.addBox(R, 'neonCyanSoft', 27, 0.14, 0.34, SX, 9.0, SZ + 14.2, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 27, 0.14, 0.34, SX, 9.0, SZ - 14.2, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 0.34, 0.14, 27, SX + 14.2, 9.0, SZ, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 0.34, 0.14, 27, SX - 14.2, 9.0, SZ, { bevel: 0.05 });
  // podium glass curtain wall on the west face (facing the main deck)
  b.addBox(R, 'warmWindowDim', 0.08, 4.2, 15.0, SX - 14.08, 4.8, SZ, { bevel: 0.03 });
  b.addBox(R, 'glassFrost', 0.08, 4.4, 15.2, SX - 14.18, 4.8, SZ, { bevel: 0.03 });
  b.addBox(R, 'glass', 0.1, 4.6, 15.4, SX - 14.28, 4.8, SZ, { bevel: 0.03 });
  for (const z of [-6.2, -2.1, 2.1, 6.2]) b.addBox(R, 'trussLight', 0.34, 5.0, 0.34, SX - 14.36, 4.8, SZ + z, { bevel: 0.08 });
  b.addBox(R, 'ceramicBright', 2.6, 0.4, 18.0, SX - 16.2, 7.2, SZ, { bevel: 0.16 });
  b.addBox(R, 'warmLight', 0.4, 0.1, 16.8, SX - 17.2, 6.98, SZ, { bevel: 0.03 });
  for (const z of [-8.2, 8.2]) b.addBox(R, 'trussLight', 0.4, 7.0, 0.4, SX - 16.9, 3.7, SZ + z, { bevel: 0.1 });
  b.addLabel(R, 'RESEARCH SPIRE 07', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 88, sub: 'ORBITAL SCIENCES  //  LEVEL 2 TERRACE' }, 7.4, 1.8, SX - 14.5, 8.3, SZ, { ry: -Math.PI / 2 });
  b.addBox(R, 'steelDark', 0.24, 2.2, 7.8, SX - 14.32, 8.3, SZ, { bevel: 0.08 });
  // tier 1
  b.addBox(R, 'ceramic', 16, 34, 16, SX, 9 + 17, SZ, { bevel: 0.72 });
  const t1y = 9 + 17;
  for (const s of [1, -1]) {
    // Z faces glass curtain wall layered
    b.addBox(R, 'warmWindowDim', 14.4, 13.4, 0.08, SX, t1y, SZ + s * 8.05, { bevel: 0.03 });
    b.addBox(R, 'glassFrost', 14.6, 13.8, 0.08, SX, t1y, SZ + s * 8.15, { bevel: 0.03 });
    b.addBox(R, 'glass', 14.8, 14.2, 0.1, SX, t1y, SZ + s * 8.25, { bevel: 0.03 });
    for (const mx of [-5.6, -1.9, 1.9, 5.6]) b.addBox(R, 'trussLight', 0.3, 14.6, 0.34, SX + mx, t1y, SZ + s * 8.35, { bevel: 0.07 });
    b.addBox(R, 'ceramicBlue', 15.6, 0.5, 0.5, SX, t1y - 7.2, SZ + s * 8.26, { bevel: 0.14 });
    // X faces
    b.addBox(R, 'warmWindowDim', 0.08, 13.4, 14.4, SX + s * 8.05, t1y, SZ, { bevel: 0.03 });
    b.addBox(R, 'glassFrost', 0.08, 13.8, 14.6, SX + s * 8.15, t1y, SZ, { bevel: 0.03 });
    b.addBox(R, 'glass', 0.1, 14.2, 14.8, SX + s * 8.25, t1y, SZ, { bevel: 0.03 });
    for (const mz of [-5.6, -1.9, 1.9, 5.6]) b.addBox(R, 'trussLight', 0.34, 14.6, 0.3, SX + s * 8.35, t1y, SZ + mz, { bevel: 0.07 });
    b.addBox(R, 'ceramicBlue', 0.5, 0.5, 15.6, SX + s * 8.26, t1y - 7.2, SZ, { bevel: 0.14 });
  }
  addLouver(b, R, mats, SX - 8.1, 15.5, SZ, 4.0, 3.6, 0.9, -Math.PI / 2, { frame: 'ceramicBlue', slat: 'steel' });
  addLouver(b, R, mats, SX + 6.4, 12.5, SZ + 8.0, 4.2, 2.6, 0.9, 0, { frame: 'ceramicBlue', slat: 'steel' });
  // tier 2
  const t2y0 = 42.9;
  b.addBox(R, 'ceramicBlue', 13, 30, 13, SX, t2y0 + 15, SZ, { bevel: 0.6 });
  b.addBox(R, 'neonCyan', 13.6, 0.18, 0.34, SX, t2y0 + 3, SZ + 6.7, { bevel: 0.04 });
  b.addBox(R, 'neonCyan', 13.6, 0.18, 0.34, SX, t2y0 + 3, SZ - 6.7, { bevel: 0.04 });
  // tier 3
  const t3y0 = 72.9;
  b.addBox(R, 'ceramic', 10, 28, 10, SX, t3y0 + 14, SZ, { bevel: 0.55 });
  b.addBox(R, 'neonCyanSoft', 10.6, 0.15, 0.34, SX, t3y0 + 2.6, SZ + 5.2, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 10.6, 0.15, 0.34, SX, t3y0 + 2.6, SZ - 5.2, { bevel: 0.04 });
  // tier 4 + crown spire
  const t4y0 = 100.9;
  b.addBox(R, 'ceramicBright', 8, 18, 8, SX, t4y0 + 9, SZ, { bevel: 0.5 });
  b.add(R, 'ceramicBright', new THREE.ConeGeometry(3.3, 15, 16), SX, t4y0 + 18 + 7.4, SZ, {});
  b.add(R, 'neonCyan', ringGeom(3.6, 0.22, 0.26, 20), SX, t4y0 + 18.4, SZ, {});
  b.add(R, 'neonCyanSoft', ringGeom(2.4, 0.16, 0.2, 16), SX, 125.5, SZ, {});
  b.add(R, 'amberEmissive', new THREE.SphereGeometry(0.5, 12, 10), SX, 133.4, SZ, {});
  b.addTruss(R, 'truss', V3(SX, 132.2, SZ), V3(SX, 151.0, SZ), 0.9, 0.9, 5, { chord: 0.2, brace: 0.08 });
  b.addBox(R, 'amberEmissive', 0.5, 0.5, 0.5, SX, 151.2, SZ, { bevel: 0.12 });
  b.addBox(R, 'neonCyanSoft', 0.2, 2.4, 0.2, SX, 145.6, SZ, { bevel: 0.05 });
  // windows on upper tiers (instanced)
  for (const [w, y0, h] of [[13, t2y0, 30], [10, t3y0, 28], [8, t4y0, 18]]) {
    for (let lv = 0; lv < 4; lv++) {
      const y = y0 + 4.2 + lv * (h - 8.4) / 3;
      for (const s of [1, -1]) {
        for (const o of [-0.27, 0.27]) {
          inst.addAt('spireWin', DETAIL_GEOM.window, 'warmWindowDim', SX + o * w, y, SZ + s * (w / 2 + 0.06), { ry: s > 0 ? 0 : Math.PI, sx: 2.0, sy: 1.0 });
          inst.addAt('spireWin', DETAIL_GEOM.window, 'warmWindow', SX + s * (w / 2 + 0.06), y, SZ + o * w, { ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, sx: 2.0, sy: 1.0 });
        }
      }
    }
  }
  // second-level terrace at y ~43.2
  b.addBox(R, 'ceramic', 30, 0.7, 30, SX, 43.35, SZ, { bevel: 0.32 });
  b.addBox(R, 'warmCeiling', 24, 0.1, 5.0, SX, 43.74, SZ, { bevel: 0.04 });
  for (const s of [1, -1]) {
    b.addBox(R, 'glassFrost', 29.0, 1.05, 0.12, SX, 44.4, SZ + s * 14.7, { bevel: 0.03 });
    b.addBox(R, 'steel', 29.2, 0.16, 0.22, SX, 44.98, SZ + s * 14.7, { bevel: 0.05 });
    b.addBox(R, 'glassFrost', 0.12, 1.05, 29.0, SX + s * 14.7, 44.4, SZ, { bevel: 0.03 });
    b.addBox(R, 'steel', 0.22, 0.16, 29.2, SX + s * 14.7, 44.98, SZ, { bevel: 0.05 });
  }
  for (let i = 0; i < 8; i++) {
    const f = i / 8;
    for (const s of [1, -1]) {
      inst.addAt('railPost', DETAIL_GEOM.railPost, 'whiteTrim', SX - 14 + 28 * f, 44.4, SZ + s * 14.75, { sy: 0.85 });
      inst.addAt('railPost', DETAIL_GEOM.railPost, 'whiteTrim', SX + s * 14.75, 44.4, SZ - 14 + 28 * f, { sy: 0.85 });
    }
  }
  for (const [px, pz] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) {
    b.addBox(R, 'ceramicBlue', 3.0, 0.45, 3.0, SX + px, 43.94, SZ + pz, { bevel: 0.16 });
    b.addBox(R, 'soil', 2.5, 0.12, 2.5, SX + px, 44.15, SZ + pz, { bevel: 0.04 });
    smallTree(world, SX + px, 44.2, SZ + pz, 0.78, 0x86cbae);
  }
  b.addBox(R, 'glassFrost', 14.0, 1.05, 0.12, SX, 44.0, SZ - 12.2, { bevel: 0.03 });
  b.addBox(R, 'steel', 14.2, 0.16, 0.22, SX, 44.58, SZ - 12.2, { bevel: 0.05 });
  b.addLabel(R, 'LEVEL 2  //  SCIENCE TERRACE', { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 76 }, 7.0, 1.5, SX, 45.2, SZ - 14.88, { ry: Math.PI });
  // upper terrace at tier3
  b.addBox(R, 'ceramicBlue', 22, 0.6, 22, SX, 73.3, SZ, { bevel: 0.3 });
  for (const s of [1, -1]) {
    b.addBox(R, 'glassFrost', 21, 1.0, 0.12, SX, 74.1, SZ + s * 10.7, { bevel: 0.03 });
    b.addBox(R, 'glassFrost', 0.12, 1.0, 21, SX + s * 10.7, 74.1, SZ, { bevel: 0.03 });
  }
  smallTree(world, SX - 8.2, 73.9, SZ - 8.2, 0.62, 0x79c29f);
  smallTree(world, SX + 8.2, 73.9, SZ + 8.2, 0.58, 0x8fd0b5);

  // --- geodesic science domes -------------------------------------------
  addGeodesicDome(world, R, 202, 46, 8.6, 2);
  addGeodesicDome(world, R, 220, 62, 6.6, 1);
  addGeodesicDome(world, R, 203, 68, 5.8, 1);
  for (const [dx, dz, id] of [[202, 46, 'SCIENCE DOME 01'], [220, 62, 'SCIENCE DOME 02'], [203, 68, 'SCIENCE DOME 03']]) {
    const px = dx, pz = dz + 0; const sxp = px - 1.8, szp = pz + 10.5;
    b.addBox(R, 'trussLight', 0.3, 3.4, 0.3, sxp, 2.4, szp, { bevel: 0.06 });
    b.addBox(R, 'ceramicBlue', 4.4, 0.4, 4.4, sxp, 0.35, szp, { bevel: 0.16 });
    b.addLabel(R, id, { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 100 }, 4.2, 0.9, sxp, 4.4, szp + 0.25, { ry: 0 });
  }

  // --- terraced residential towers with warm balconies ------------------
  addResidence(world, R, 310, -66, [
    { w: 17, d: 17, h: 18, y0: 0.3 }, { w: 14, d: 14, h: 16, y0: 18.3 }, { w: 11, d: 11, h: 14, y0: 34.3 }, { w: 8, d: 8, h: 10, y0: 48.3 },
  ], 'ARCADIA RESIDENCES');
  addResidence(world, R, 306, 4, [
    { w: 18, d: 18, h: 20, y0: 0.3 }, { w: 15, d: 15, h: 18, y0: 20.3 }, { w: 12, d: 12, h: 16, y0: 38.3 },
  ], 'HELIX HABITATS');
  addResidence(world, R, 312, 78, [
    { w: 16, d: 16, h: 16, y0: 0.3 }, { w: 13, d: 13, h: 14, y0: 16.3 }, { w: 10, d: 10, h: 10, y0: 30.3 },
  ], null);

  // --- data center -------------------------------------------------------
  const DCX = 204, DCZ = 89;
  b.addBox(R, 'steelDark', 30, 1.0, 20, DCX, 0.6, DCZ, { bevel: 0.35 });
  b.addBox(R, 'ceramicBlue', 28, 6.4, 18, DCX, 3.5, DCZ, { bevel: 0.6 });
  b.addBox(R, 'ceramicBright', 30, 0.5, 20, DCX, 7.0, DCZ, { bevel: 0.26 });
  b.addBox(R, 'neonCyan', 29, 0.14, 0.3, DCX, 7.32, DCZ + 9.8, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 29, 0.14, 0.3, DCX, 7.32, DCZ - 9.8, { bevel: 0.04 });
  for (let i = 0; i < 3; i++) {
    addLouver(b, R, mats, DCX - 9 + i * 9, 8.0, DCZ - 3, 6.6, 2.3, 1.4, 0, { frame: 'ceramicBlue', slat: 'steel' });
    b.addBox(R, 'steelDark', 5.2, 1.7, 4.6, DCX - 8 + i * 9, 8.0, DCZ + 4.2, { bevel: 0.3 });
    b.addBox(R, 'warmLight', 3.6, 0.12, 0.3, DCX - 8 + i * 9, 8.9, DCZ + 5.6, { bevel: 0.03 });
    b.addBox(R, 'neonCyanSoft', 3.0, 0.14, 0.3, DCX - 8 + i * 9, 8.9, DCZ + 6.1, { bevel: 0.03 });
  }
  // west face glass entrance & server-bay light slits (facing main deck)
  b.addBox(R, 'warmWindowDim', 0.08, 3.6, 12.0, DCX - 14.08, 3.7, DCZ, { bevel: 0.03 });
  b.addBox(R, 'glass', 0.1, 3.8, 12.2, DCX - 14.2, 3.7, DCZ, { bevel: 0.03 });
  for (const z of [-5.2, -1.8, 1.8, 5.2]) b.addBox(R, 'trussLight', 0.32, 4.0, 0.3, DCX - 14.28, 3.7, DCZ + z, { bevel: 0.07 });
  inst.addAt('dcWin', DETAIL_GEOM.window, 'warmWindowDim', DCX - 14.15, 3.2, DCZ + 7.6, { ry: -Math.PI / 2, sx: 1.1, sy: 2.0 });
  inst.addAt('dcWin', DETAIL_GEOM.window, 'warmWindowDim', DCX - 14.15, 3.2, DCZ - 7.6, { ry: -Math.PI / 2, sx: 1.1, sy: 2.0 });
  b.addLabel(R, 'DATA CENTER 03  //  ORBITAL NET', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 78 }, 7.6, 1.6, DCX - 14.25, 5.8, DCZ, { ry: -Math.PI / 2 });
  b.addBox(R, 'steelDark', 0.24, 2.0, 8.0, DCX - 14.08, 5.8, DCZ, { bevel: 0.08 });
  b.addBox(R, 'neonCyanSoft', 0.2, 1.8, 0.2, DCX + 12.2, 9.4, DCZ - 7.2, { bevel: 0.05 });
  b.addTruss(R, 'trussLight', V3(DCX + 12.2, 7.2, DCZ - 7.2), V3(DCX + 12.2, 10.8, DCZ - 7.2), 0.5, 0.5, 3, { chord: 0.14, brace: 0.06 });
  b.addTruss(R, 'trussLight', V3(DCX + 12.2, 7.2, DCZ + 2.0), V3(DCX + 12.2, 10.4, DCZ + 2.0), 0.5, 0.5, 3, { chord: 0.14, brace: 0.06 });

  // --- radio observatory dish array --------------------------------------
  addDishStatic(world, R, 292, 40, 17.0, 4.6, 0.2, -0.66, null);
  addDishStatic(world, R, 306, 48, 18.0, 5.0, 0.4, -0.7, null);
  addDishStatic(world, R, 286, 54, 15.5, 3.8, 0.1, -0.6, null);
  addDishStatic(world, R, 296, 88, 16.0, 4.2, 0.5, -0.68, null);
  addDishAnimated(world, R, 316, 34, 16.5, 3.6, -0.62, 0.28, 0.4);
  addDishAnimated(world, R, 322, 62, 17.5, 4.2, -0.68, 0.22, 2.1);
  b.addLabel(R, 'DEEP SPACE OBSERVATORY', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 78 }, 8.2, 1.7, 322, 7.0, 62, { ry: 0 });
  b.addBox(R, 'trussLight', 0.4, 6.6, 0.4, 322, 3.8, 62.8, { bevel: 0.08 });

  world.anchors.east = { spire: { x: SX, z: SZ }, dataCenter: { x: DCX, z: DCZ } };
}

// ------------------------------------------------------------------------ WEST
function addGantry(world, R, spec) {
  const { b, mats, scene } = world;
  const { x, z, w, d, h, cable = 16, amp = 15, speed = 0.32, phase = 0 } = spec;
  const legMat = 'trussLight';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = x + sx * (w / 2), pz = z + sz * (d / 2);
    b.addTruss(R, legMat, V3(px, 0.3, pz), V3(px, h, pz), 1.5, 1.5, 8, { chord: 0.26, brace: 0.11 });
    b.addBox(R, 'concrete', 3.6, 0.6, 3.6, px, 0.35, pz, { bevel: 0.2 });
    b.addBox(R, 'amberPaint', 2.2, 0.5, 2.2, px, 0.85, pz, { bevel: 0.14 });
  }
  // rails along z and top girder spanning x
  for (const sx of [-1, 1]) {
    b.addBox(R, 'steelDark', 1.3, 0.5, d + 2, x + sx * (w / 2), h + 0.25, z, { bevel: 0.16 });
    b.addBox(R, 'neonCyanSoft', 0.24, 0.14, d, x + sx * (w / 2) + 0.8, h + 0.5, z, { bevel: 0.04 });
  }
  b.addBox(R, 'yellowPaint', w + 3.0, 1.35, 2.1, x, h + 0.85, z, { bevel: 0.34 });
  b.addBox(R, 'amberPaint', w + 2.4, 0.32, 1.3, x, h + 1.6, z, { bevel: 0.2 });
  b.addBox(R, 'steelDark', w + 2.2, 0.4, 0.5, x, h + 0.2, z + 1.2, { bevel: 0.12 });
  b.addBox(R, 'neonCyan', 0.34, 0.14, 0.34, x - w / 2 - 1.4, h + 1.9, z, { bevel: 0.05 });
  b.addBox(R, 'amberEmissive', 0.4, 0.4, 0.4, x + w / 2 + 1.4, h + 1.9, z, { bevel: 0.1 });
  // moving trolley + cable + hook
  const trolley = partsGroup([
    { mat: 'yellowPaint', geom: chamferBox(4.8, 1.5, 3.0, 0.3), x: 0, y: -0.95, z: 0 },
    { mat: 'ceramicBlue', geom: chamferBox(3.2, 0.5, 2.6, 0.16), x: 0, y: -0.1, z: 0 },
    { mat: 'amberEmissive', geom: chamferBox(0.42, 0.42, 0.42, 0.1), x: -1.6, y: -0.85, z: 1.5 },
    { mat: 'steelDark', geom: chamferBox(0.14, cable, 0.14, 0.03), x: 0, y: -1.9 - cable / 2, z: 0 },
    { mat: 'steelDark', geom: chamferBox(1.3, 0.6, 1.6, 0.16), x: 0, y: -1.9 - cable, z: 0 },
    { mat: 'amberPaint', geom: chamferBox(1.1, 0.5, 0.9, 0.16), x: 0, y: -2.35 - cable, z: 0 },
    { mat: 'neonCyanSoft', geom: chamferBox(0.3, 0.12, 1.2, 0.04), x: 0, y: -1.78 - cable, z: 0 },
  ], mats, 'gantryTrolley');
  trolley.position.set(x, h, z);
  scene.add(trolley);
  world.updaters.push((t) => { trolley.position.x = x + amp * Math.sin(t * speed + phase); });
}

function addCoolingTower(world, R, cx, cz, baseY, scale, fanSpeed, phase) {
  const { b, inst, mats, scene } = world;
  const h = 36 * scale, r0 = 9.2 * scale;
  const pts = [
    new THREE.Vector2(r0, 0.25), new THREE.Vector2(r0 * 1.06, 2.0 * scale), new THREE.Vector2(r0 * 0.97, 9 * scale),
    new THREE.Vector2(r0 * 0.78, 18 * scale), new THREE.Vector2(r0 * 0.70, 24 * scale), new THREE.Vector2(r0 * 0.78, 29 * scale),
    new THREE.Vector2(r0 * 0.93, 33 * scale), new THREE.Vector2(r0, 36 * scale),
  ];
  b.add(R, 'coolingShell', new THREE.LatheGeometry(pts, 40), cx, baseY, cz, {});
  b.addBox(R, 'ceramicBlue', r0 * 2.3, 0.6, r0 * 2.3, cx, baseY + 0.3, cz, { bevel: 0.3 });
  // profile rings + external steel cage ribs
  for (const [ry, rr] of [[10, r0 * 0.94], [24, r0 * 0.72], [34.5, r0 * 0.96]]) {
    b.add(R, 'ceramicBlue', ringGeom(rr, 0.44 * scale, 0.5 * scale, 32), cx, baseY + ry * scale, cz, {});
    b.add(R, 'neonCyanSoft', ringGeom(rr + 0.32 * scale, 0.14 * scale, 0.16 * scale, 32), cx, baseY + ry * scale + 0.12, cz, {});
  }
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + Math.PI / 10;
    const px = cx + Math.cos(a) * r0 * 1.2, pz = cz + Math.sin(a) * r0 * 1.2;
    b.addTruss(R, 'trussLight', V3(px, baseY + 0.5, pz), V3(cx + Math.cos(a) * r0 * 1.02, baseY + h - 0.2, cz + Math.sin(a) * r0 * 1.02), 0.42 * scale, 0.42 * scale, 6, { chord: 0.12 * scale, brace: 0.05 * scale });
    b.addBox(R, 'steelDark', 0.7 * scale, 0.5 * scale, 0.7 * scale, px, baseY + 4.0 * scale, pz, { bevel: 0.1 });
  }
  // top rim glow + big fan assembly
  b.add(R, 'neonCyan', ringGeom(r0 + 0.15, 0.24 * scale, 0.22 * scale, 36), cx, baseY + h + 0.15, cz, {});
  b.add(R, 'warmLight', ringGeom(r0 * 0.8, 0.16 * scale, 0.14 * scale, 28), cx, baseY + h - 0.4, cz, {});
  const fanParts = [];
  fanParts.push({ mat: 'steelDark', geom: new THREE.CylinderGeometry(0.75 * scale, 1.05 * scale, 0.9 * scale, 12), x: 0, y: 0.1, z: 0 });
  fanParts.push({ mat: 'ceramicBright', geom: chamferBox(2.4 * scale, 0.34 * scale, 2.4 * scale, 0.12), x: 0, y: 0.38, z: 0 });
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    fanParts.push({ mat: 'steel', geom: chamferBox(4.8 * scale, 0.24 * scale, 0.9 * scale, 0.12), x: Math.cos(a) * 3.1 * scale, y: 0.38, z: Math.sin(a) * 3.1 * scale, ry: -a });
    fanParts.push({ mat: 'neonCyanSoft', geom: chamferBox(4.2 * scale, 0.08 * scale, 0.16 * scale, 0.02), x: Math.cos(a) * 3.0 * scale, y: 0.6, z: Math.sin(a) * 3.0 * scale, ry: -a });
  }
  const fan = partsGroup(fanParts, mats, 'coolingFan');
  fan.position.set(cx, baseY + h - 0.15, cz);
  scene.add(fan);
  world.updaters.push((t) => { fan.rotation.y = phase + t * fanSpeed; });
  world.fx.vapor.push({ x: cx, y: baseY + h + 0.6, z: cz, rate: 5.2 * scale, size: 5.2 * scale, spread: r0 * 0.55, rise: 3.6, color: 0xe7f3f6, life: 7.0 });
  /*** instanced louver bolts on base ring ***/
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.2;
    inst.addAt('ctBolts', DETAIL_GEOM.bolt, 'steel', cx + Math.cos(a) * r0 * 1.18, baseY + 1.6 * scale, cz + Math.sin(a) * r0 * 1.18, { ry: -a, sx: 1.0 * scale, sy: 0.8 * scale, sz: 1.0 * scale });
  }
}

function buildWest(world) {
  const { b, inst, mats, scene } = world;
  const R = 'west';

  // --- giant drydock arch housing cruiser CS-77 -------------------------
  const DX = -170, DZ = -52, DW = 44, DH = 31;
  b.addBox(R, 'steelDark', DW + 6, 1.0, 64, DX, 0.6, DZ, { bevel: 0.4 });
  b.addBox(R, 'deckDark', 20, 0.12, 52, DX, 1.24, DZ, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 22, 0.12, 0.34, DX, 1.34, DZ + 14, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 22, 0.12, 0.34, DX, 1.34, DZ - 14, { bevel: 0.04 });
  // arch ribs along Z (elliptical cross-section in X-Y)
  const archPos = (t, zr) => V3(DX + DW / 2 * Math.cos(t), 5.4 + DH * Math.sin(t), zr);
  for (let k = 0; k < 10; k++) {
    const zr = DZ - 30 + k * 6.4;
    const mat = k % 2 === 0 ? 'ceramic' : 'ceramicBlue';
    const N = 14;
    for (let i = 0; i < N; i++) {
      const t0 = (Math.PI * i) / N, t1 = (Math.PI * (i + 1)) / N;
      const p0 = archPos(t0, zr), p1 = archPos(t1, zr);
      const dir = p1.clone().sub(p0);
      const len = dir.length(); dir.normalize();
      const m = basisX(dir);
      m.setPosition(p0.clone().add(p1).multiplyScalar(0.5));
      b.add(R, mat, chamferBox(len + 0.16, 1.45, 1.6, 0.24), 0, 0, 0, { matrix: m });
      if (i === 0 || i === N - 1) {
        b.addBox(R, 'steelDark', 2.0, 4.6, 2.2, p0.x, 4.2, p0.z, { bevel: 0.25 });
      }
    }
    b.addBox(R, 'neonCyanSoft', 0.3, 0.16, 0.32, DX, 5.4 + DH + 1.15, zr, { bevel: 0.05 });
    addBracket(b, R, 'truss', DX - DW / 2 - 0.6, 12.0, zr, 2.6, 2.2, 0.34, -Math.PI / 2, 0);
    addBracket(b, R, 'truss', DX + DW / 2 + 0.6, 12.0, zr, 2.6, 2.2, 0.34, Math.PI / 2, 0);
  }
  // longitudinal spine beams over the arch top & side trusses
  for (const [ex, ey] of [[0, 5.4 + DH + 0.8], [-DW / 2, 5.4], [DW / 2, 5.4]]) {
    b.addBox(R, ex === 0 ? 'ceramicBlue' : 'concrete', ex === 0 ? 2.4 : 3.0, 1.3, 62, DX + ex, ey + 0.5, DZ, { bevel: 0.3 });
  }
  b.addBox(R, 'neonCyan', 0.34, 0.16, 58, DX, 5.4 + DH + 1.75, DZ, { bevel: 0.05 });
  // base side supports / hydraulic buttresses
  for (const zr of [DZ - 26, DZ + 26]) {
    for (const sx of [-1, 1]) {
      b.addTruss(R, 'trussLight', V3(DX + sx * (DW / 2 + 2.2), 0.4, zr), V3(DX + sx * (DW / 2 + 0.5), 9.4, zr), 2.0, 1.6, 4, { chord: 0.28, brace: 0.12 });
      b.addBox(R, 'concrete', 4.2, 0.5, 4.2, DX + sx * (DW / 2 + 2.2), 0.5, zr, { bevel: 0.18 });
    }
  }
  // gantry crane spanning the drydock (animated trolley over cruiser)
  addGantry(world, R, { x: DX, z: DZ, w: 40, d: 24, h: 42, cable: 21, amp: 14, speed: 0.28, phase: 1.2 });

  // --- cruiser CS-77 under maintenance ----------------------------------
  const CX = DX, CZ = DZ, CY = 8.4;
  b.addBox(R, 'ceramicBlue', 11.4, 6.4, 34, CX, CY, CZ - 1, { bevel: 1.25 });
  b.addBox(R, 'ceramic', 10.0, 2.6, 30, CX, CY + 4.4, CZ - 1, { bevel: 0.9 });
  // prow wedge at south (+Z)
  b.add(R, 'ceramicBright', wedgeGeom(10.5, 8.0, 12.0), CX, CY + 0.2, CZ + 19.5, { ry: -Math.PI / 2 });
  b.addBox(R, 'steelDark', 6.4, 1.2, 3.0, CX, CY - 2.6, CZ + 16.5, { bevel: 0.3 });
  // superstructure & bridge tower
  b.addBox(R, 'ceramic', 8.4, 3.6, 20, CX, CY + 4.0, CZ - 5, { bevel: 0.9 });
  b.addBox(R, 'ceramicBright', 4.8, 5.0, 6.2, CX, CY + 8.2, CZ - 10.5, { bevel: 0.8 });
  b.addBox(R, 'glassCockpit', 4.2, 1.1, 5.4, CX, CY + 9.6, CZ - 10.5, { bevel: 0.25 });
  b.addBox(R, 'ceramicBlue', 5.2, 0.6, 6.6, CX, CY + 10.9, CZ - 10.5, { bevel: 0.22 });
  b.addTruss(R, 'trussLight', V3(CX, CY + 11.4, CZ - 13.5), V3(CX, CY + 17.5, CZ - 13.5), 0.8, 0.8, 4, { chord: 0.2, brace: 0.08 });
  b.addBox(R, 'amberEmissive', 0.5, 0.5, 0.5, CX, CY + 17.8, CZ - 13.5, { bevel: 0.12 });
  // armor sponsons
  for (const sx of [-1, 1]) {
    b.addBox(R, 'ceramicBlue', 3.6, 3.0, 6.6, CX + sx * 6.8, CY + 0.6, CZ - 4, { bevel: 0.7 });
    b.addBox(R, 'ceramicBlue', 3.0, 2.4, 5.4, CX + sx * 6.6, CY + 0.6, CZ - 15, { bevel: 0.6 });
    // side windows & cyan trim
    b.addBox(R, sx < 0 ? 'warmWindow' : 'warmWindowDim', 0.14, 0.58, 2.2, CX + sx * 5.78, CY + 2.6, CZ + 6.5, { bevel: 0.04 });
    b.addBox(R, sx < 0 ? 'warmWindowDim' : 'warmWindow', 0.14, 0.58, 2.2, CX + sx * 5.78, CY + 2.6, CZ - 2.2, { bevel: 0.04 });
    b.addBox(R, 'neonCyanSoft', 0.18, 1.6, 0.34, CX + sx * 5.86, CY + 1.2, CZ - 16.8, { bevel: 0.05 });
    // hull louver vent + pipes
    addLouver(b, R, mats, CX + sx * 5.92, CY + 4.1, CZ - 9.5, 4.6, 2.0, 0.7, sx * Math.PI / 2, { frame: 'ceramicBlue', slat: 'steel' });
    b.addPipe(R, 'steel', [V3(CX + sx * 6.2, CY + 2.8, CZ - 14), V3(CX + sx * 6.2, CY + 3.2, CZ - 4), V3(CX + sx * 6.0, CY + 4.6, CZ + 6)], 0.22, { tubularSegments: 14, radialSegments: 8, flangeEvery: 4 });
    // scaffold decks & columns
    b.addBox(R, 'warmAccent', 1.7, 0.16, 15.0, CX + sx * 7.6, 5.6, CZ - 2, { bevel: 0.06 });
    b.addBox(R, 'warmAccent', 1.7, 0.16, 12.0, CX + sx * 7.6, 10.8, CZ - 6, { bevel: 0.06 });
    for (const zr of [CZ + 4.8, CZ + 0.2, CZ - 4.6, CZ - 9.2]) {
      b.addTruss(R, 'trussLight', V3(CX + sx * 7.7, 1.1, zr), V3(CX + sx * 7.7, 11.6, zr), 0.6, 0.6, 6, { chord: 0.16, brace: 0.07 });
      inst.addAt('scaffBolt', DETAIL_GEOM.bolt, 'steel', CX + sx * 7.9, 11.7, zr, { sx: 0.8, sy: 0.6, sz: 0.8 });
    }
    b.add(R, sx < 0 ? 'glassFrost' : 'glass', chamferBox(0.12, 1.2, 14.0, 0.03), CX + sx * 8.3, 6.2, CZ - 2, {});
    // ladder
    b.add(R, 'steel', chamferBox(0.4, 6.0, 0.12, 0.04), CX + sx * 7.2, 4.0, CZ + 6.2, { rz: sx * 0.12 });
  }
  // missing armor panel area (maintenance opening) + truss ribs
  b.addBox(R, 'keelDark', 0.2, 3.2, 5.0, CX - 5.86, CY + 1.6, CZ + 2.2, { bevel: 0.1 });
  b.addBox(R, 'trussLight', 0.3, 3.4, 0.3, CX - 5.96, CY + 1.6, CZ + 0.4, { bevel: 0.06 });
  b.addBox(R, 'trussLight', 0.3, 3.4, 0.3, CX - 5.96, CY + 1.6, CZ + 4.0, { bevel: 0.06 });
  b.addBox(R, 'warmLight', 0.2, 0.3, 3.2, CX - 5.92, CY + 2.9, CZ + 2.2, { bevel: 0.05 });
  world.fx.sparks.push({ x: CX - 6.4, y: CY + 3.0, z: CZ + 2.0, rate: 3.0, color: 0xffc070, life: 1.2 });
  // engine nozzles at the tail
  for (const [ex, ez] of [[-2.6, -18.6], [2.6, -18.6], [-2.6, -16.2], [2.6, -16.2]]) {
    b.add(R, 'steelDark', new THREE.CylinderGeometry(1.25, 1.55, 3.6, 14), CX + ex, CY + 0.4, CZ + ez - 2.0, { rx: Math.PI / 2 });
    b.add(R, 'neonCyan', new THREE.CylinderGeometry(0.95, 1.1, 0.5, 14), CX + ex, CY + 0.4, CZ + ez - 4.0, { rx: Math.PI / 2 });
    b.addBox(R, 'ceramicBlue', 2.4, 2.2, 3.6, CX + ex, CY + 1.5, CZ + ez + 0.6, { bevel: 0.5 });
  }
  // fins near tail — warm accents
  for (const sx of [-1, 1]) {
    b.add(R, 'vermilionPaint', wedgeGeom(5.6, 4.6, 0.42), CX + sx * 3.8, CY + 6.0, CZ - 16, { ry: -Math.PI / 2, rz: sx * 0.14 });
    b.addBox(R, 'amberPaint', 0.6, 0.4, 2.2, CX + sx * 3.8, CY + 9.4, CZ - 17.5, { bevel: 0.12 });
  }
  // keel & cyan glow lines
  b.addBox(R, 'steelDark', 8.4, 1.0, 30, CX, CY - 3.6, CZ - 1, { bevel: 0.3 });
  b.addBox(R, 'neonCyan', 0.2, 0.18, 31, CX, CY - 4.25, CZ - 1, { bevel: 0.05 });
  for (let i = 0; i < 5; i++) {
    b.addBox(R, 'warmWindowDim', 1.6, 0.5, 0.14, CX, CY + 6.6, CZ - 4 + i * 3.4, { bevel: 0.04 });
  }
  b.addLabel(R, 'CS-77  AEGIS', { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 86 }, 5.6, 1.3, CX, CY + 3.1, CZ + 27.2, { ry: 0 });
  b.addBox(R, 'steelDark', 6.0, 1.55, 0.22, CX, CY + 3.1, CZ + 27.0, { bevel: 0.08 });
  // drydock sign on west side facing the main deck
  b.addLabel(R, 'DRYDOCK 02  //  CRUISER CS-77 AEGIS', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 70 }, 11.0, 2.0, DX - 23.4, 15.5, DZ, { ry: -Math.PI / 2 });
  b.addBox(R, 'steelDark', 0.24, 2.3, 11.4, DX - 23.2, 15.5, DZ, { bevel: 0.09 });

  // --- maintenance hangars ----------------------------------------------
  function hangar(cx, cz, w, h, d, title, sub) {
    b.addBox(R, 'concrete', w + 4, 0.6, d + 4, cx, 0.35, cz, { bevel: 0.26 });
    b.addBox(R, 'ceramicBlue', w, h, d, cx, 0.35 + h / 2, cz, { bevel: 0.7 });
    b.addBox(R, 'ceramicBright', w + 5, 0.8, d + 5, cx, 0.35 + h + 0.25, cz, { bevel: 0.45 });
    b.addBox(R, 'neonCyan', w + 4, 0.15, 0.34, cx, 0.35 + h + 0.68, cz + d / 2 + 3.4, { bevel: 0.05 });
    b.addBox(R, 'neonCyan', w + 4, 0.15, 0.34, cx, 0.35 + h + 0.68, cz - d / 2 - 3.4, { bevel: 0.05 });
    // south-facing door opening frame (dark hangar mouth with warm interior glow)
    const zf = cz + d / 2;
    b.addBox(R, 'keelDark', w * 0.72, h * 0.72, 0.4, cx, 0.4 + h * 0.36, zf + 0.08, { bevel: 0.16 });
    b.addBox(R, 'warmCeiling', w * 0.62, 0.14, 0.3, cx, 0.4 + h * 0.7, zf + 0.28, { bevel: 0.05 });
    b.addBox(R, 'warmWindowDim', w * 0.6, h * 0.32, 0.12, cx, 0.5 + h * 0.2, zf + 0.16, { bevel: 0.04 });
    b.addBox(R, 'neonCyanSoft', w * 0.7, 0.14, 0.3, cx, 0.9, zf + 0.32, { bevel: 0.04 });
    for (const sx of [-1, 1]) b.addBox(R, 'trussLight', 0.5, h * 0.78, 0.6, cx + sx * (w * 0.37), 0.42 + h * 0.36, zf + 0.35, { bevel: 0.12 });
    b.addBox(R, 'ceramic', w * 0.8, 0.5, 0.6, cx, 0.4 + h * 0.78, zf + 0.35, { bevel: 0.14 });
    addLouver(b, R, mats, cx - w / 2 + 8, 0.35 + h + 1.1, cz - 2, 5.0, 2.0, 1.1, 0, { frame: 'ceramicBlue', slat: 'steel' });
    addLouver(b, R, mats, cx + w / 2 - 8, 0.35 + h + 1.1, cz + 2, 4.2, 2.0, 1.1, 0, { frame: 'ceramicBlue', slat: 'steel' });
    b.addLabel(R, title, { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 90, sub }, 5.6, 1.5, cx, 0.4 + h * 0.8, zf + 0.72, { ry: 0 });
    b.addBox(R, 'steelDark', 6.0, 1.8, 0.22, cx, 0.4 + h * 0.8, zf + 0.52, { bevel: 0.08 });
    b.addPipe(R, 'steel', [V3(cx - w / 2 - 0.8, 1.0, cz + 4), V3(cx - w / 2 - 0.8, h * 0.7, cz - 2), V3(cx - w / 2 + 1.5, h * 0.7, cz - 2)], 0.24, { tubularSegments: 12, radialSegments: 8, flangeEvery: 3.5 });
    b.addTruss(R, 'trussLight', V3(cx + w / 2 - 2, 0.35 + h + 1.2, cz - 6), V3(cx + w / 2 - 2, 0.35 + h + 7.5, cz - 6), 0.6, 0.6, 3, { chord: 0.16, brace: 0.06 });
    b.addBox(R, 'amberEmissive', 0.44, 0.44, 0.44, cx + w / 2 - 2, 0.35 + h + 7.8, cz - 6, { bevel: 0.1 });
    inst.addAt('hangarLamp', DETAIL_GEOM.padLight, 'amberEmissive', cx, 0.55, zf + 1.8);
  }
  hangar(-166, 38, 42, 14, 23, 'HANGAR 02', 'SHUTTLE & TUG SERVICE');
  hangar(-168, 68, 36, 12, 20, 'HANGAR 03', 'FABRICATION BAY');
  // small service tugs parked outside hangar
  for (const [tx, tz, ry] of [[-148, 26, 0.4], [-146, 52, 0.1], [-147, 76, -0.2]]) {
    b.addBox(R, 'ceramicBlue', 2.6, 0.9, 1.9, tx, 1.0, tz, { bevel: 0.24, ry });
    b.addBox(R, 'amberPaint', 1.4, 0.8, 1.7, tx + 1.2, 1.55, tz, { bevel: 0.18, ry });
    b.addBox(R, 'neonCyanSoft', 0.16, 0.14, 1.4, tx - 1.2, 1.55, tz, { bevel: 0.04, ry });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.addBox(R, 'steelDark', 0.42, 0.42, 0.42, tx + sx * 1.1, 0.48, tz + sz * 0.85, { bevel: 0.1 });
    }
  }

  // --- shipyard with gantry crane, hull sections & scaffolding -----------
  addGantry(world, R, { x: -178, z: 12, w: 40, d: 22, h: 31, cable: 15, amp: 15, speed: 0.34, phase: 0.3 });
  const HX = -178, HZ = 14;
  // hull under construction on keel blocks
  for (const zr of [4, 9, 14, 19, 24]) {
    b.addBox(R, 'concrete', 8.0, 0.8, 2.4, HX, 0.65, zr, { bevel: 0.22 });
    b.addBox(R, 'amberPaint', 1.2, 0.2, 2.4, HX - 3.4, 1.05, zr, { bevel: 0.06 });
  }
  b.addBox(R, 'ceramicBlue', 9.2, 1.5, 24.0, HX, 1.85, HZ, { bevel: 0.5 });
  b.addBox(R, 'neonCyanSoft', 9.6, 0.14, 0.34, HX, 2.35, HZ + 12.2, { bevel: 0.04 });
  // curved hull frames (rings segments) & partial plating
  for (let k = 0; k < 4; k++) {
    const zr = 5.0 + k * 6.0;
    const rx = 4.6 - k * 0.25;
    for (let i = 0; i <= 10; i++) {
      const a0 = (Math.PI * i) / 11, a1 = (Math.PI * (i + 1)) / 11;
      if (i === 3 || i === 6) continue; // incomplete plating gap
      const p0 = V3(HX + rx * Math.cos(a0), 3.2 + 6.2 * Math.sin(a0), zr);
      const p1 = V3(HX + rx * Math.cos(a1), 3.2 + 6.2 * Math.sin(a1), zr);
      const dir = p1.clone().sub(p0); const len = dir.length(); dir.normalize();
      const m = basisX(dir); m.setPosition(p0.clone().add(p1).multiplyScalar(0.5));
      b.add(R, (k + i) % 3 === 0 ? 'ceramic' : 'ceramicBlue', chamferBox(len + 0.1, 0.9, 0.5, 0.16), 0, 0, 0, { matrix: m, ry: 0 });
    }
    b.addBox(R, 'truss', 1.8, 2.6, 0.5, HX, 1.2, zr, { bevel: 0.1 });
  }
  // upper deck plate & bow section block
  b.addBox(R, 'ceramic', 11.0, 0.6, 15.0, HX, 8.7, HZ - 2.0, { bevel: 0.28 });
  b.addBox(R, 'neonCyan', 0.24, 0.14, 13.0, HX, 9.08, HZ - 2.0, { bevel: 0.05 });
  b.addBox(R, 'glassFrost', 0.3, 4.2, 5.0, HX - 4.2, 6.2, HZ + 7.2, { bevel: 0.06, ry: 0.1 });
  addLouver(b, R, mats, HX, 3.6, HZ + 12.2, 4.4, 1.6, 0.6, 0, { frame: 'ceramicBlue', slat: 'steel' });
  // scaffolding posts & planks around hull (instanced posts)
  for (const sx of [-1, 1]) {
    for (let z = 2; z <= 26; z += 2.6) {
      inst.addAt('scaffPost', DETAIL_GEOM.railPost, 'trussLight', HX + sx * 6.6, 4.0, z, { sx: 1.0, sy: 2.6, sz: 1.0 });
      inst.addAt('scaffPost', DETAIL_GEOM.railPost, 'trussLight', HX + sx * 7.4, 2.4, z, { sx: 0.8, sy: 1.6, sz: 0.8 });
      if (Math.round(z / 2.6) % 2 === 0) {
        b.addBox(R, 'warmAccent', 1.5, 0.16, 2.2, HX + sx * 6.6, 6.4, z + 1.2, { bevel: 0.06 });
        b.addBox(R, 'warmAccent', 1.1, 0.14, 2.0, HX + sx * 7.4, 4.2, z + 0.8, { bevel: 0.06 });
      }
    }
  }
  // hull bow block being lifted / resting separately
  b.addBox(R, 'ceramicBright', 6.0, 4.8, 8.0, HX + 8.4, 2.6, 21.0, { bevel: 1.0 });
  b.addBox(R, 'ceramicBlue', 5.2, 1.6, 6.4, HX + 8.4, 5.8, 21.0, { bevel: 0.7 });
  b.addBox(R, 'neonCyanSoft', 0.2, 0.5, 0.3, HX + 8.4, 4.7, 25.2, { bevel: 0.05 });
  b.addBox(R, 'steelDark', 7.2, 0.6, 3.2, HX + 8.4, 0.8, 21.0, { bevel: 0.24 });
  world.fx.sparks.push({ x: HX - 3.8, y: 8.6, z: HZ - 1.4, rate: 3.5, color: 0xffb45c, life: 1.3 });
  // welding arc glow patches
  b.addBox(R, 'warmLight', 0.5, 0.12, 0.5, HX - 4.1, 8.4, HZ - 1.6, { bevel: 0.08 });
  b.addLabel(R, 'SHIPYARD 03  //  HULL ASSEMBLY', { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 72 }, 9.6, 1.8, HX, 10.8, HZ + 18.6, { ry: 0 });
  b.addBox(R, 'trussLight', 0.4, 10.5, 0.4, HX - 5.8, 5.7, HZ + 18.4, { bevel: 0.08 });
  b.addBox(R, 'trussLight', 0.4, 10.5, 0.4, HX + 2.6, 5.7, HZ + 18.4, { bevel: 0.08 });
  b.addBox(R, 'steelDark', 9.8, 2.1, 0.22, HX, 10.8, HZ + 18.2, { bevel: 0.08 });

  world.anchors.west = { drydock: { x: DX, z: DZ }, hangars: [38, 68], shipyard: { x: HX, z: HZ } };
}

// ---------------------------------------------------------------------- SOUTHWEST
function addEnergyTower(world, R, cx, cz, h) {
  const { b, inst, mats } = world;
  b.addBox(R, 'steelDark', 9.0, 0.9, 9.0, cx, 0.6, cz, { bevel: 0.28 });
  b.addBox(R, 'ceramicBlue', 7.6, 2.4, 7.6, cx, 1.6, cz, { bevel: 0.42 });
  const t1h = h * 0.52;
  b.addBox(R, 'ceramicBlue', 6.4, t1h, 6.4, cx, 3.0 + t1h / 2, cz, { bevel: 0.62 });
  const t2h = h * 0.30;
  const t2y = 3.0 + t1h;
  b.addBox(R, 'ceramic', 5.0, t2h, 5.0, cx, t2y + t2h / 2, cz, { bevel: 0.5 });
  const t3h = h * 0.18;
  const t3y = t2y + t2h;
  b.addBox(R, 'ceramicBright', 3.6, t3h, 3.6, cx, t3y + t3h / 2, cz, { bevel: 0.4 });
  b.add(R, 'ceramicBright', new THREE.ConeGeometry(2.0, h * 0.16, 12), cx, t3y + t3h + h * 0.04, cz, {});
  const topY = t3y + t3h + h * 0.12;
  // glowing cyan energy hoops & warm glass bands
  for (const [yy, w] of [[3.1 + t1h * 0.35, 6.8], [3.1 + t1h * 0.8, 6.6], [t2y + t2h * 0.45, 5.4], [t3y + t3h * 0.5, 3.9]]) {
    b.add(R, 'neonCyanSoft', ringGeom(w, 0.2, 0.18, 24), cx, yy, cz, {});
    b.add(R, 'neonCyan', ringGeom(w, 0.12, 0.12, 20), cx, yy + 0.3, cz, {});
  }
  // fins & energy coils on four faces
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 2 + Math.PI / 4;
    const r = 4.0;
    addBracket(b, R, 'truss', cx + Math.cos(ang) * r, 6.2, cz + Math.sin(ang) * r, 1.8, 2.6, 0.26, -ang + Math.PI / 2, 0);
    b.addBox(R, 'amberPaint', 0.24, t1h * 0.5, 0.5, cx + Math.cos(ang) * 4.1, 3.0 + t1h * 0.45, cz + Math.sin(ang) * 4.1, { bevel: 0.06, ry: -ang });
    b.addBox(R, 'neonCyan', 0.3, 0.18, 0.3, cx + Math.cos(ang) * 4.2, 4.2, cz + Math.sin(ang) * 4.2, { bevel: 0.05 });
  }
  // windows (instanced) facing north and west
  const lvls = [5.2, 9.4, 13.6, t2y + 5.0, t2y + 10.0, t3y + 3.0, t3y + 7.0];
  for (let i = 0; i < lvls.length; i++) {
    const yy = lvls[i]; const w = yy < t2y ? 6.4 : (yy < t3y ? 5.0 : 3.6);
    if (yy > topY - 1) continue;
    inst.addAt('etWin', DETAIL_GEOM.window, i % 2 ? 'warmWindowDim' : 'warmWindow', cx, yy, cz - w / 2 - 0.07, { ry: Math.PI, sx: 1.9, sy: 0.95 });
    inst.addAt('etWin', DETAIL_GEOM.window, i % 3 ? 'warmWindow' : 'warmWindowDim', cx - w / 2 - 0.07, yy, cz, { ry: -Math.PI / 2, sx: 1.8, sy: 0.95 });
  }
  // lightning mast / research spire tip
  b.addTruss(R, 'truss', V3(cx, topY, cz), V3(cx, topY + 11.0, cz), 0.8, 0.8, 4, { chord: 0.2, brace: 0.08 });
  b.addBox(R, 'nodeGlowWarm', 0.5, 0.5, 0.5, cx, topY + 11.2, cz, { bevel: 0.12 });
  b.add(R, 'neonCyanSoft', ringGeom(1.3, 0.14, 0.14, 12), cx, topY + 4.5, cz, {});
  // energy pipe coil along one face
  b.addPipe(R, 'steel', [V3(cx + 3.1, 2.0, cz + 2.6), V3(cx + 3.1, 3.0 + t1h * 0.6, cz + 2.6), V3(cx + 2.6, t2y + t2h * 0.6, cz + 2.4), V3(cx + 1.9, t3y + t3h * 0.6, cz + 1.8)], 0.18, { tubularSegments: 14, radialSegments: 8, flangeEvery: 4 });
  inst.addAt('etCore', DETAIL_GEOM.node, 'nodeGlow', cx, topY + 0.8, cz, { sx: 0.9, sy: 0.9, sz: 0.9 });
}

function buildSouthwest(world) {
  const { b, inst, mats, scene } = world;
  const R = 'southwest';

  // --- fusion power station hall ----------------------------------------
  const FX = -95, FZ = 112;
  b.addBox(R, 'concrete', 48, 0.8, 27, FX, 0.4, FZ, { bevel: 0.3 });
  b.addBox(R, 'ceramicBlue', 43, 11.5, 21, FX, 6.35, FZ, { bevel: 0.75 });
  b.addBox(R, 'ceramicBright', 46, 0.7, 24, FX, 12.35, FZ, { bevel: 0.36 });
  b.addBox(R, 'neonCyan', 44, 0.15, 0.34, FX, 12.74, FZ - 11.8, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 44, 0.15, 0.34, FX, 12.74, FZ + 11.8, { bevel: 0.05 });
  // north face (toward final overlook) layered glass curtain wall with warm backing
  const zfN = FZ - 10.5;
  b.addBox(R, 'warmWindowDim', 33.0, 5.4, 0.08, FX, 6.0, zfN - 0.06, { bevel: 0.03 });
  b.addBox(R, 'glassFrost', 33.4, 5.6, 0.08, FX, 6.0, zfN - 0.16, { bevel: 0.03 });
  b.addBox(R, 'glass', 33.8, 5.9, 0.1, FX, 6.0, zfN - 0.26, { bevel: 0.03 });
  for (const mx of [-14.5, -8.6, -2.9, 2.9, 8.6, 14.5]) b.addBox(R, 'trussLight', 0.32, 6.1, 0.34, FX + mx, 6.0, zfN - 0.34, { bevel: 0.07 });
  b.addBox(R, 'ceramic', 34.5, 0.5, 0.6, FX, 3.1, zfN - 0.4, { bevel: 0.14 });
  b.addBox(R, 'neonCyanSoft', 34.0, 0.12, 0.3, FX, 9.0, zfN - 0.42, { bevel: 0.04 });
  // west face glass band (toward main deck / rise camera)
  b.addBox(R, 'warmWindowDim', 0.08, 5.4, 15.0, FX - 21.6, 6.0, FZ, { bevel: 0.03 });
  b.addBox(R, 'glass', 0.1, 5.8, 15.6, FX - 21.72, 6.0, FZ, { bevel: 0.03 });
  for (const mz of [-6.2, -2.1, 2.1, 6.2]) b.addBox(R, 'trussLight', 0.34, 6.0, 0.3, FX - 21.8, 6.0, FZ + mz, { bevel: 0.07 });
  // roof tokamak: glowing toroidal coils & containment ring
  b.addBox(R, 'steelDark', 17, 1.2, 15, FX, 12.2 + 0.9, FZ, { bevel: 0.4 });
  const torus = new THREE.TorusGeometry(6.4, 1.35, 12, 44); torus.rotateX(Math.PI / 2);
  b.add(R, 'nodeGlow', torus, FX, 14.7, FZ, {});
  const torus2 = new THREE.TorusGeometry(6.4, 0.42, 10, 40); torus2.rotateX(Math.PI / 2);
  b.add(R, 'warmLight', torus2, FX, 14.7, FZ, {});
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(8.4, 9.2, 0.6, 32), FX, 13.45, FZ, {});
  b.add(R, 'neonCyanSoft', ringGeom(9.4, 0.24, 0.2, 36), FX, 13.85, FZ, {});
  // exhaust stacks, vents, pipes
  for (const sx of [-1, 1]) {
    b.addBox(R, 'steelDark', 3.2, 9.0, 3.2, FX + sx * 15.0, 12.5 + 4.5, FZ + 6.0, { bevel: 0.5 });
    b.add(R, 'steel', new THREE.CylinderGeometry(1.5, 1.7, 6.4, 14), FX + sx * 15.0, 21.0, FZ + 6.0, {});
    b.add(R, 'neonCyanSoft', ringGeom(1.75, 0.16, 0.16, 16), FX + sx * 15.0, 24.2, FZ + 6.0, {});
    b.add(R, 'amberEmissive', ringGeom(1.9, 0.2, 0.18, 16), FX + sx * 15.0, 15.2, FZ + 6.0, {});
    world.fx.vapor.push({ x: FX + sx * 15.0, y: 25.2, z: FZ + 6.0, rate: 2.4, size: 2.6, spread: 1.0, rise: 2.0, color: 0xdbeeef, life: 4.0 });
  }
  addLouver(b, R, mats, FX - 11, 12.6, FZ - 4, 7.0, 2.4, 1.3, 0, { frame: 'ceramicBlue', slat: 'steel' });
  addLouver(b, R, mats, FX + 11, 12.6, FZ + 4, 7.0, 2.4, 1.3, 0, { frame: 'ceramicBlue', slat: 'steel' });
  b.addLabel(R, 'FUSION POWER STATION  //  HELIOS-4', { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 72, sub: 'CLEAN ENERGY FOR THE ORBITAL GRID' }, 13.0, 2.2, FX, 10.6, zfN - 0.48, { ry: Math.PI });
  b.addBox(R, 'steelDark', 13.4, 2.6, 0.22, FX, 10.6, zfN - 0.28, { bevel: 0.08 });
  // feed pipes from hall to cooling towers and across roof
  b.addPipe(R, 'steel', [V3(FX - 18, 8.0, FZ), V3(FX - 26, 8.2, FZ - 2), V3(FX - 38, 9.0, FZ - 4)], 0.34, { tubularSegments: 18, radialSegments: 10, flangeEvery: 5 });
  b.addPipe(R, 'ceramicBlue', [V3(FX + 16, 7.0, FZ - 8), V3(FX + 24, 7.2, FZ - 14), V3(FX + 28, 8.0, FZ - 22)], 0.28, { tubularSegments: 16, radialSegments: 8, flangeEvery: 4.5 });
  b.addPipe(R, 'steelDark', [V3(FX - 8, 13.2, FZ + 8), V3(FX - 16, 15.0, FZ + 16), V3(FX - 22, 15.6, FZ + 24)], 0.22, { tubularSegments: 14, radialSegments: 8, flangeEvery: 6 });
  // glowing containment ring & warm strip at the base
  b.add(R, 'neonCyan', ringGeom(22.0, 0.26, 0.16, 52), FX, 0.95, FZ, {});
  b.addBox(R, 'warmLight', 10.0, 0.12, 0.4, FX, 10.9, zfN - 0.5, { bevel: 0.03 });

  // --- steaming cooling towers with spinning fans -----------------------
  addCoolingTower(world, R, -138, 108, 0.25, 1.0, 0.55, 0.2);
  addCoolingTower(world, R, -120, 150, 0.25, 1.05, 0.6, 1.4);
  addCoolingTower(world, R, -144, 146, 0.25, 0.92, 0.5, 2.6);
  addCoolingTower(world, R, -82, 146, 0.25, 0.88, 0.52, 3.4);
  // pipes linking cooling towers
  b.addPipe(R, 'steel', [V3(-128, 6.5, 112), V3(-124, 7.0, 128), V3(-120, 8.0, 140)], 0.36, { tubularSegments: 14, radialSegments: 10, flangeEvery: 4.5 });
  b.addPipe(R, 'ceramicBlue', [V3(-146, 6.0, 132), V3(-140, 7.0, 142), V3(-130, 8.5, 150)], 0.28, { tubularSegments: 12, radialSegments: 8, flangeEvery: 4 });
  b.addPipe(R, 'steel', [V3(-90, 6.0, 140), V3(-86, 7.0, 144), V3(-80, 8.2, 148)], 0.24, { tubularSegments: 10, radialSegments: 8, flangeEvery: 4 });

  // --- energy-research tower cluster ------------------------------------
  addEnergyTower(world, R, -158, 100, 46);
  addEnergyTower(world, R, -60, 104, 52);
  addEnergyTower(world, R, -54, 128, 60);
  addEnergyTower(world, R, -66, 156, 48);
  b.addLabel(R, 'AETHER ENERGY RESEARCH  //  TOWER CLUSTER', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 68 }, 11.5, 1.8, -61.2, 3.6, 128, { ry: -Math.PI / 2 });
  b.addBox(R, 'steelDark', 0.24, 2.2, 11.9, -61.0, 3.6, 128, { bevel: 0.08 });
  for (const z of [122.9, 133.1]) {
    b.addTruss(R, 'trussLight', V3(-61.0, 0.6, z), V3(-61.0, 5.2, z), 0.4, 0.4, 3, { chord: 0.14, brace: 0.06 });
    b.addBox(R, 'concrete', 2.0, 0.4, 2.0, -61.0, 0.35, z, { bevel: 0.14 });
  }

  world.anchors.southwest = { fusion: { x: FX, z: FZ }, coolingTowers: [[-138, 108], [-120, 150], [-144, 146], [-82, 146]], energyTowers: [[-158, 100], [-60, 104], [-54, 128], [-66, 156]] };
}

export function buildSectors(world) {
  if (!world.fx) world.fx = { vapor: [], sparks: [], beams: [] };
  if (!world.fx.vapor) world.fx.vapor = [];
  if (!world.fx.sparks) world.fx.sparks = [];
  buildNorth(world);
  buildEast(world);
  buildWest(world);
  buildSouthwest(world);
}
