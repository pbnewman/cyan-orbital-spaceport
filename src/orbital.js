import * as THREE from 'three';
import { chamferBox, wedgeGeom, trussGeom, ringGeom, pipeGeom, addLouver, addBracket, DETAIL_GEOM, mergeGeoms, segmentMatrix, basisX } from './hardSurface.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function partsGroup(parts, mats, name = 'orb', cast = false) {
  const byMat = new Map();
  for (const p of parts) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0, 'XYZ'));
    if (p.quat) m.makeRotationFromQuaternion(p.quat);
    if (p.matrix) m.copy(p.matrix);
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
    mesh.receiveShadow = false;
    mesh.userData.noAO = !!(mat.userData && mat.userData.noAO);
    grp.add(mesh);
  }
  return grp;
}

// ============================================ HEAVY TRUSS SPACE STATION (north)
function addHeavyStation(world) {
  const { b, inst, mats, scene } = world;
  const R = 'orbN';
  const CX = -158, CY = 222, CZ = -372;

  // main lattice spine along X
  b.addTruss(R, 'truss', V3(CX - 78, CY, CZ), V3(CX + 78, CY, CZ), 9, 9, 16, { chord: 0.62, brace: 0.25 });
  // inner power conduit + cyan guide strip along the spine
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(1.6, 1.6, 140, 10), CX, CY, CZ, { rz: Math.PI / 2 });
  b.addBox(R, 'neonCyan', 138, 0.42, 0.42, CX, CY + 4.8, CZ, { bevel: 0.12 });
  b.addBox(R, 'neonCyanSoft', 138, 0.34, 0.34, CX, CY - 4.8, CZ, { bevel: 0.1 });

  // hab modules & armored pressure drums along spine
  const mods = [[-60, 11, 22], [-28, 8.6, 16], [2, 12, 26], [34, 8.2, 16], [60, 10, 20]];
  for (const [mx, rr, len] of mods) {
    const x = CX + mx;
    b.add(R, 'orbitalArmor', new THREE.CylinderGeometry(rr, rr * 1.04, len, 18), x, CY, CZ, { rz: Math.PI / 2 });
    b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(rr + 0.45, rr + 0.6, 1.2, 18), x - len * 0.34, CY, CZ, { rz: Math.PI / 2 });
    b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(rr + 0.45, rr + 0.6, 1.2, 18), x + len * 0.34, CY, CZ, { rz: Math.PI / 2 });
    b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(rr + 0.3, rr + 0.3, 0.5, 18), x, CY, CZ, { rz: Math.PI / 2 });
    // glowing equator strip
    b.addBox(R, 'neonCyanSoft', len * 0.7, 0.26, 0.3, x, CY + rr * 0.68, CZ + rr * 0.7, { bevel: 0.08 });
    // warm micro-windows facing the viewer (south) + a few on the north face
    for (let k = 0; k < 6; k++) {
      const wx = x - len * 0.35 + k * len * 0.14;
      inst.addAt('orbWin', DETAIL_GEOM.window, 'warmWindow', wx, CY + rr * 0.24, CZ + rr + 0.3, { sx: 2.4, sy: 1.0 });
      if (k % 2 === 0) inst.addAt('orbWinNorth', DETAIL_GEOM.window, 'warmWindowDim', wx, CY - rr * 0.12, CZ - rr - 0.3, { ry: Math.PI, sx: 2.2, sy: 0.9 });
    }
    // louver vent bank on each drum
    addLouver(b, R, mats, x, CY - rr * 0.45, CZ + rr + 0.15, Math.min(5.4, len * 0.34), 2.6, 1.1, 0, { frame: 'orbitalArmorDark', slat: 'steel' });
    // armor pods & brackets around drum
    for (const s of [1, -1]) {
      b.addBox(R, 'orbitalArmorDark', 3.0, 2.4, 2.6, x, CY + s * rr * 0.82, CZ + rr * 0.5, { bevel: 0.55 });
      addBracket(b, R, 'truss', x, CY - s * rr * 0.7, CZ + rr * 0.65, 2.2, 1.8, 0.42, 0, 0);
    }
  }

  // six giant solar array wings (3 pairs)
  for (const sx of [-50, 0, 50]) {
    for (const sz of [1, -1]) {
      b.addTruss(R, 'trussLight', V3(CX + sx, CY, CZ + sz * 9), V3(CX + sx, CY, CZ + sz * 34), 2.8, 2.0, 5, { chord: 0.3, brace: 0.12 });
      b.addBox(R, 'ceramicBlue', 4.0, 3.4, 4.0, CX + sx, CY, CZ + sz * 34, { bevel: 0.5 });
      b.addBox(R, 'neonCyanSoft', 3.2, 0.2, 0.3, CX + sx, CY + 1.8, CZ + sz * 34, { bevel: 0.06 });
      // array panel: 36 wide along X, 62 long along Z, slight sun tilt
      const pz = CZ + sz * (34 + 31 + 0.8);
      b.addBox(R, 'solar', 36, 1.35, 62, CX + sx, CY, pz, { bevel: 0.18, rx: sz * 0.09, ry: 0 });
      // panel frame mullions
      b.addBox(R, 'steelDark', 37, 0.55, 1.2, CX + sx, CY, pz + sz * 30.5, { bevel: 0.12 });
      b.addBox(R, 'steelDark', 37, 0.55, 1.2, CX + sx, CY, pz - sz * 30.5, { bevel: 0.12 });
      b.addBox(R, 'trussLight', 1.2, 0.7, 62, CX + sx + 18, CY, pz, { bevel: 0.12 });
      b.addBox(R, 'trussLight', 1.2, 0.7, 62, CX + sx - 18, CY, pz, { bevel: 0.12 });
      b.addBox(R, 'neonCyanSoft', 35, 0.18, 0.3, CX + sx, CY + 0.8, pz + sz * 28, { bevel: 0.05 });
      b.addBox(R, 'amberPaint', 4.0, 0.4, 0.4, CX + sx, CY + 0.9, pz + sz * 20, { bevel: 0.08 });
      // hinge struts back to spine
      b.addTruss(R, 'trussLight', V3(CX + sx, CY + 1.4, CZ + sz * 34), V3(CX + sx, CY + 1.0, CZ + sz * 68), 0.8, 0.8, 4, { chord: 0.2, brace: 0.08 });
    }
  }

  // docking rings at both spine ends, antenna mast, upper comm dishes
  for (const sx of [-1, 1]) {
    b.add(R, 'orbitalArmorDark', ringGeom(6.4, 2.6, 2.8, 20), CX + sx * 81, CY, CZ, { ry: Math.PI / 2 });
    b.add(R, 'neonCyan', ringGeom(8.4, 0.24, 0.24, 24), CX + sx * 81.4, CY, CZ, { ry: Math.PI / 2 });
    b.addBox(R, 'orbitalArmor', 6.0, 5.0, 8.0, CX + sx * 66, CY + 5.8, CZ, { bevel: 1.1 });
    b.addBox(R, 'amberPaint', 2.2, 0.5, 0.5, CX + sx * 58, CY + 8.4, CZ, { bevel: 0.12 });
  }
  b.addTruss(R, 'truss', V3(CX - 26, CY + 8, CZ), V3(CX - 26, CY + 40, CZ), 2.2, 2.2, 7, { chord: 0.34, brace: 0.14 });
  b.addBox(R, 'orbitalArmor', 5.0, 3.2, 5.0, CX - 26, CY + 41.4, CZ, { bevel: 0.7 });
  b.addBox(R, 'nodeGlow', 1.1, 1.1, 1.1, CX - 26, CY + 44.0, CZ, { bevel: 0.24 });
  b.addBox(R, 'vermilionEmissive', 0.5, 0.5, 0.5, CX - 18, CY + 9.4, CZ, { bevel: 0.12 });
  // two comm dishes mounted above the spine
  for (const [dx, ang] of [[-2, 0.6], [36, 2.3]]) {
    b.add(R, 'dishShell', dishLathe(5.4, 34, 1.0), CX + dx, CY + 8.2, CZ - 5.4, { rx: ang, ry: 0.3 });
    b.addBox(R, 'trussLight', 0.5, 5.8, 0.5, CX + dx, CY + 10.2, CZ - 5.4, { bevel: 0.1, rx: ang * 0.5 });
    b.addBox(R, 'nodeGlow', 0.5, 0.5, 0.5, CX + dx, CY + 13.3, CZ - 8.9, { bevel: 0.12 });
  }
  // bolts along spine clusters (instanced)
  for (let i = 0; i < 16; i++) {
    const x = CX - 70 + i * 9.2;
    inst.addAt('orbBolt', DETAIL_GEOM.bolt, 'steel', x, CY + 4.7, CZ + 4.7, { sx: 2.4, sy: 2.0, sz: 2.4 });
    inst.addAt('orbBolt', DETAIL_GEOM.bolt, 'steel', x, CY - 4.7, CZ - 4.7, { sx: 2.4, sy: 2.0, sz: 2.4 });
  }
  world.anchors.heavyStation = { x: CX, y: CY, z: CZ };
}

function dishLathe(R, segs = 28, dishFactor = 0.3) {
  const pts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(R * 0.16, R * 0.02 * dishFactor * 3),
    new THREE.Vector2(R * 0.42, R * 0.06 * dishFactor * 3), new THREE.Vector2(R * 0.72, R * 0.13 * dishFactor * 3),
    new THREE.Vector2(R * 0.95, R * 0.25 * dishFactor * 3), new THREE.Vector2(R, R * dishFactor),
    new THREE.Vector2(R * 0.94, R * dishFactor * 0.86),
  ];
  return new THREE.LatheGeometry(pts, segs);
}

// ==================================== SLOWLY ROTATING RING HABITAT STATION
function buildRingStation(world) {
  const { mats, scene } = world;
  const CX = 132, CY = 214, CZ = -346;
  const parts = [];
  const add = (mat, geom, x, y, z, rx = 0, ry = 0, rz = 0, quat = null) => parts.push({ mat, geom, x, y, z, rx, ry, rz, quat });
  const Rring = 56;

  // main habitat wheel
  add('orbitalArmor', ringGeom(Rring, 9.0, 8.6, 48), 0, 0, 0);
  add('orbitalArmorDark', ringGeom(Rring + 4.2, 1.8, 6.0, 48), 0, 0, 0);
  add('ceramicBlue', ringGeom(Rring - 4.6, 2.2, 5.4, 48), 0, 0, 0);
  add('neonCyan', ringGeom(Rring + 6.4, 0.42, 0.3, 48), 0, 0.2, 0);
  add('neonCyanSoft', ringGeom(Rring - 6.6, 0.3, 0.24, 48), 0, -1.8, 0);
  add('warmLight', ringGeom(Rring - 7.1, 0.14, 0.14, 48), 0, -2.6, 0);
  // outer armor pods & inner window band
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8 + 0.12;
    const px = Math.cos(a) * (Rring + 4.6), pz = Math.sin(a) * (Rring + 4.6);
    add('orbitalArmor', chamferBox(8.5, 3.2, 3.4, 0.7), px, 0, pz, 0, -a - Math.PI / 2, 0);
    add('orbitalArmorDark', chamferBox(3.4, 1.4, 1.2, 0.3), px + Math.cos(a) * 2.6, 0.2, pz + Math.sin(a) * 2.6, 0, -a - Math.PI / 2, 0);
    add('amberPaint', chamferBox(1.6, 0.5, 0.5, 0.14), px + Math.cos(a) * 3.0, 1.2, pz + Math.sin(a) * 3.0, 0, -a - Math.PI / 2, 0);
  }
  // 40 warm windows on the outer rim (boxes tangent to hull)
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20;
    const rr = Rring + 4.95;
    add(i % 5 === 0 ? 'warmWindowDim' : 'warmWindow', chamferBox(4.4, 1.5, 0.3, 0.06),
      Math.cos(a) * rr, 2.0, Math.sin(a) * rr, 0, -a - Math.PI / 2, 0);
  }
  // six spokes to hub
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + Math.PI / 6;
    const rmid = (Rring - 6 + 9) / 2;
    add('trussLight', chamferBox(Rring - 15, 2.6, 2.4, 0.3), Math.cos(a) * rmid, 0, Math.sin(a) * rmid, 0, -a, 0);
    add('ceramicBlue', chamferBox(Rring * 0.24, 0.7, 1.0, 0.16), Math.cos(a) * (rmid - 8), 0.9, Math.sin(a) * (rmid - 8), 0, -a, 0);
    add('neonCyanSoft', chamferBox(Rring * 0.2, 0.18, 0.3, 0.05), Math.cos(a) * (rmid - 5), 1.45, Math.sin(a) * (rmid - 5), 0, -a, 0);
  }
  // central hub station, docking collar, warm window ring
  add('orbitalArmor', new THREE.CylinderGeometry(9.2, 10.4, 12, 18), 0, 0, 0);
  add('orbitalArmorDark', new THREE.CylinderGeometry(10.8, 11.2, 2.4, 18), 0, 5.2, 0);
  add('orbitalArmorDark', new THREE.CylinderGeometry(10.8, 11.2, 2.4, 18), 0, -5.2, 0);
  add('neonCyan', ringGeom(11.3, 0.24, 0.24, 24), 0, 6.2, 0);
  add('warmLight', ringGeom(10.6, 0.16, 0.16, 24), 0, -6.2, 0);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    add('warmWindow', chamferBox(1.8, 1.0, 0.28, 0.05), Math.cos(a) * 10.45, 1.2, Math.sin(a) * 10.45, 0, -a - Math.PI / 2, 0);
  }
  add('orbitalArmor', new THREE.CylinderGeometry(3.0, 4.2, 4.2, 12), 0, 8.2, 0);
  add('nodeGlow', new THREE.SphereGeometry(0.85, 12, 10), 0, 11.2, 0);
  add('truss', chamferBox(18, 1.2, 2.4, 0.2), 0, 6.2, 0);
  // radiators / secondary solar fins
  for (const s of [1, -1]) {
    add('solar', chamferBox(14, 0.7, 5.6, 0.14), 0, 2.4, s * 18, 0.25 * s, 0, 0);
    add('trussLight', chamferBox(4.4, 0.6, 1.0, 0.12), 0, 2.0, s * 10, 0, 0, 0);
    add('neonCyanSoft', chamferBox(13, 0.14, 0.3, 0.03), 0, 2.92, s * 15.5, 0, 0, 0);
  }
  const wheel = partsGroup(parts, mats, 'ringHabitat');
  wheel.position.set(CX, CY, CZ);
  // tilt so the wheel reads as an ellipse from below, then spin around its own axle
  const holder = new THREE.Group();
  holder.name = 'ringHabitatHolder';
  holder.position.set(CX, CY, CZ);
  holder.rotation.x = 0.16;
  holder.rotation.z = 0.10;
  wheel.position.set(0, 0, 0);
  holder.add(wheel);
  scene.add(holder);
  world.updaters.push((t) => { wheel.rotation.y = 0.3 + t * 0.052; });
  world.anchors.ringStation = { x: CX, y: CY, z: CZ };
}

// ======================= GIANT SEGMENTED PARABOLIC RADIO TELESCOPE (north)
function addSegmentedDish(world) {
  const { b, mats } = world;
  const R = 'orbN';
  const CX = 24, CY = 222, CZ = -452;
  const RAD = 33, F = 30;
  const slope = (r) => r / (2 * F);
  const yOf = (r) => (r * r) / (4 * F);

  // global dish transform: opening faces down-south toward the intro camera
  const gRot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(2.28, 0.12, 0, 'XYZ'));
  const gTrans = new THREE.Matrix4().makeTranslation(CX, CY, CZ);
  const G = gTrans.clone().multiply(gRot);
  const UP = V3(0, 1, 0);
  const place = (matName, geom, localM) => {
    const M = G.clone().multiply(localM);
    b.add(R, matName, geom, 0, 0, 0, { matrix: M });
  };

  // segmented white paraboloid panels (4 radial bands × sectors)
  const bands = [[2.4, 11], [11, 19], [19, 26.5], [26.5, RAD]];
  const counts = [10, 14, 18, 22];
  for (let k = 0; k < bands.length; k++) {
    const [r0, r1] = bands[k];
    const rm = (r0 + r1) / 2;
    const n = counts[k];
    const dr = r1 - r0;
    const arcLen = (2 * Math.PI * rm / n) - 0.28;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) * 2 * Math.PI / n + k * 0.12;
      const rad = V3(Math.cos(a), 0, Math.sin(a));
      const tan = V3(-Math.sin(a), 0, Math.cos(a));
      const sl = slope(rm);
      const nrm = V3(-Math.cos(a) * sl, 1, -Math.sin(a) * sl).normalize();
      const zb = tan.clone().cross(nrm).normalize();
      const basis = new THREE.Matrix4().makeBasis(tan, nrm, zb);
      const center = V3(Math.cos(a) * rm, yOf(rm), Math.sin(a) * rm);
      const localM = basis.clone();
      localM.setPosition(center);
      const matName = (i + k) % 5 === 0 ? 'ceramicBlue' : ((i + k) % 3 === 0 ? 'orbitalArmor' : 'ceramicBright');
      place(matName, chamferBox(arcLen, 0.75, dr - 0.34, 0.11), localM);
      // secondary rib under panel edge
      if (i % 3 === 0) {
        const ribM = new THREE.Matrix4().makeBasis(tan, nrm, zb);
        ribM.setPosition(center.clone().add(nrm.clone().multiplyScalar(-0.42)));
        place('steelDark', chamferBox(arcLen * 0.92, 0.22, 0.4, 0.05), ribM);
      }
    }
    // backing ring hoop at each band boundary
    const ringM = new THREE.Matrix4().makeTranslation(0, yOf(r0) - 0.3, 0);
    place('orbitalArmorDark', ringGeom(r0, 0.55, 0.34, 36), ringM);
  }
  const rimM = new THREE.Matrix4().makeTranslation(0, yOf(RAD) - 0.2, 0);
  place('orbitalArmorDark', ringGeom(RAD + 0.6, 1.4, 0.5, 44), rimM);
  place('neonCyanSoft', ringGeom(RAD + 1.5, 0.25, 0.16, 44), new THREE.Matrix4().makeTranslation(0, yOf(RAD) + 0.06, 0));
  // hub cap and inner dish glow
  place('orbitalArmor', new THREE.CylinderGeometry(3.2, 2.0, 1.6, 16), new THREE.Matrix4().makeTranslation(0, 0.4, 0));
  place('nodeGlow', ringGeom(2.0, 0.24, 0.16, 18), new THREE.Matrix4().makeTranslation(0, yOf(2.2) + 0.3, 0));

  // quadripod feed support & receiver cabin at the focus (y = F)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const p0 = V3(Math.cos(a) * RAD * 0.72, yOf(RAD * 0.72) + 0.2, Math.sin(a) * RAD * 0.72);
    const p1 = V3(0, F - 1.2, 0);
    const dir = p1.clone().sub(p0); const len = dir.length(); dir.normalize();
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    place('trussLight', trussGeom(len, 0.9, 0.9, 3, { chord: 0.18, brace: 0.07 }),
      new THREE.Matrix4().makeTranslation(mid.x, mid.y, mid.z).multiply(basisX(dir)));
  }
  place('orbitalArmor', chamferBox(4.2, 5.0, 4.2, 0.6), new THREE.Matrix4().makeTranslation(0, F, 0));
  place('orbitalArmorDark', chamferBox(5.6, 0.9, 5.6, 0.24), new THREE.Matrix4().makeTranslation(0, F + 2.9, 0));
  place('nodeGlow', new THREE.SphereGeometry(0.85, 12, 10), new THREE.Matrix4().makeTranslation(0, F + 3.6, 0));
  place('neonCyan', ringGeom(3.7, 0.2, 0.16, 20), new THREE.Matrix4().makeTranslation(0, F + 3.3, 0));
  place('amberEmissive', chamferBox(0.5, 0.5, 0.5, 0.12), new THREE.Matrix4().makeTranslation(2.1, F + 2.2, 0));

  // gimbal mount & service boom behind the dish
  place('ceramicBlue', new THREE.CylinderGeometry(3.6, 4.6, 6.0, 16), new THREE.Matrix4().makeTranslation(0, -3.4, 0));
  place('orbitalArmorDark', ringGeom(4.4, 1.2, 0.9, 20), new THREE.Matrix4().makeTranslation(0, -0.6, 0));
  place('truss', trussGeom(18, 2.0, 2.0, 5, { chord: 0.28, brace: 0.11 }),
    new THREE.Matrix4().makeTranslation(-9, -6, 0));
  place('amberEmissive', chamferBox(0.5, 0.5, 0.5, 0.12), new THREE.Matrix4().makeTranslation(-18, -6, 0));

  // floating service platform + tiny tender craft near the telescope
  b.addBox(R, 'orbitalArmorDark', 14, 3.0, 8, CX + 44, CY - 10, CZ + 20, { bevel: 1.2 });
  b.addBox(R, 'ceramicBlue', 12, 1.4, 6, CX + 44, CY - 8.0, CZ + 20, { bevel: 0.7 });
  b.addBox(R, 'neonCyanSoft', 10, 0.2, 0.3, CX + 44, CY - 7.2, CZ + 23.2, { bevel: 0.05 });
  b.addBox(R, 'warmWindowDim', 5.0, 1.2, 0.2, CX + 44, CY - 7.9, CZ + 23.4, { bevel: 0.05 });
  for (const dx of [-4, 4]) {
    b.addBox(R, 'orbitalArmor', 3.4, 1.6, 3.4, CX + 44 + dx, CY - 5.2, CZ + 20, { bevel: 0.5 });
  }
  world.anchors.telescope = { x: CX, y: CY, z: CZ };
}

// ================================ ORBITAL ELEVATOR (base + counterweight + tether)
function addOrbitalElevator(world) {
  const { b, inst, mats, scene } = world;
  const R = 'orbFar';
  const EX = -35, EZ = -560;
  const baseY = 68, cwY = 228, tetherTop = 2600;

  // base anchor station
  b.add(R, 'orbitalArmor', new THREE.CylinderGeometry(15.5, 17.5, 8.6, 20), EX, baseY, EZ, {});
  b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(18.0, 18.4, 1.8, 20), EX, baseY + 4.6, EZ, {});
  b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(18.0, 18.4, 1.8, 20), EX, baseY - 4.6, EZ, {});
  b.add(R, 'neonCyan', ringGeom(18.6, 0.3, 0.24, 28), EX, baseY + 5.7, EZ, {});
  b.add(R, 'neonCyanSoft', ringGeom(14.8, 0.2, 0.18, 24), EX, baseY + 2.5, EZ, {});
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(8.4, 10.2, 6.4, 16), EX, baseY - 6.8, EZ, {});
  b.add(R, 'nodeGlow', new THREE.SphereGeometry(2.2, 14, 10), EX, baseY - 11.4, EZ, {});
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.3;
    inst.addAt('orbWin', DETAIL_GEOM.window, 'warmWindow', EX + Math.cos(a) * 16.2, baseY + 0.3, EZ + Math.sin(a) * 16.2, { ry: -a + Math.PI / 2, sx: 2.6, sy: 1.1 });
  }
  // base docking arms & tether clamp
  for (const s of [1, -1]) {
    b.addTruss(R, 'trussLight', V3(EX - 12, baseY - 1.0, EZ + s * 5), V3(EX - 26, baseY - 5.0, EZ + s * 16), 2.2, 1.8, 4, { chord: 0.28, brace: 0.12 });
    b.addBox(R, 'orbitalArmor', 5.4, 4.4, 5.4, EX - 27.5, baseY - 5.6, EZ + s * 16.5, { bevel: 0.9 });
    b.addBox(R, 'amberPaint', 1.8, 0.5, 1.8, EX - 27.5, baseY - 3.6, EZ + s * 16.5, { bevel: 0.18 });
  }
  b.addBox(R, 'orbitalArmorDark', 7.0, 6.0, 7.0, EX, baseY + 6.0, EZ, { bevel: 1.2 });
  b.addBox(R, 'trussLight', 3.0, 4.8, 3.0, EX, baseY + 10.0, EZ, { bevel: 0.5 });

  // counterweight station
  b.add(R, 'orbitalArmor', new THREE.CylinderGeometry(19.5, 23.0, 12.0, 22), EX, cwY, EZ, {});
  b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(24.2, 24.8, 2.0, 22), EX, cwY + 6.4, EZ, {});
  b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(24.2, 24.8, 2.0, 22), EX, cwY - 6.4, EZ, {});
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(24.6, 24.6, 0.8, 22), EX, cwY, EZ, {});
  b.add(R, 'neonCyan', ringGeom(25.2, 0.34, 0.28, 30), EX, cwY + 7.8, EZ, {});
  b.add(R, 'neonCyanSoft', ringGeom(24.9, 0.22, 0.2, 30), EX, cwY - 7.8, EZ, {});
  b.add(R, 'orbitalArmor', new THREE.CylinderGeometry(11.0, 13.5, 7.0, 16), EX, cwY + 11.0, EZ, {});
  b.add(R, 'nodeGlowWarm', new THREE.SphereGeometry(1.6, 12, 10), EX, cwY + 15.4, EZ, {});
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    inst.addAt('orbWinCw', DETAIL_GEOM.window, i % 4 === 0 ? 'warmWindowDim' : 'warmWindow', EX + Math.cos(a) * 23.6, cwY + 1.2, EZ + Math.sin(a) * 23.6, { ry: -a + Math.PI / 2, sx: 3.0, sy: 1.2 });
  }
  // counterweight outriggers & docking trusses
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const ox = EX + Math.cos(a) * 25.0, oz = EZ + Math.sin(a) * 25.0;
    b.addTruss(R, 'trussLight', V3(EX + Math.cos(a) * 16, cwY, EZ + Math.sin(a) * 16), V3(ox, cwY + 4.0, oz), 2.5, 2.0, 4, { chord: 0.3, brace: 0.12 });
    b.addBox(R, 'orbitalArmor', 6.6, 5.2, 6.6, ox, cwY + 4.6, oz, { bevel: 1.1 });
    b.addBox(R, 'neonCyanSoft', 4.4, 0.2, 0.34, ox, cwY + 6.6, oz + 0.9, { bevel: 0.06 });
    b.addBox(R, 'amberEmissive', 0.6, 0.6, 0.6, ox, cwY + 7.8, oz, { bevel: 0.14 });
  }
  // tether: reaching into deep space
  b.add(R, 'steelDark', new THREE.CylinderGeometry(1.4, 2.4, tetherTop - baseY - 4, 10), EX, (tetherTop + baseY + 4) / 2, EZ, {});
  b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(0.65, 0.85, tetherTop - baseY - 4, 8), EX + 1.8, (tetherTop + baseY + 4) / 2, EZ, {});
  for (let i = 0; i < 12; i++) {
    const y = baseY + 14 + i * 13;
    b.add(R, 'neonCyanSoft', ringGeom(3.2, 0.22, 0.22, 14), EX, y, EZ, {});
    b.addBox(R, 'trussLight', 2.4, 0.5, 2.4, EX, y + 0.5, EZ, { bevel: 0.12 });
  }
  for (let i = 0; i < 8; i++) {
    const y = 330 + i * 240;
    b.addBox(R, 'trussLight', 6.0, 1.6, 6.0, EX, y, EZ, { bevel: 0.3 });
    b.addBox(R, 'amberEmissive', 0.7, 0.7, 0.7, EX + 2.8, y + 1.2, EZ, { bevel: 0.16 });
    b.add(R, 'neonCyan', ringGeom(4.0, 0.2, 0.2, 16), EX, y, EZ, {});
  }
  world.fx.beams.push({ x: EX, y: baseY + 10, z: EZ, kind: 'tetherGuide', height: 0 });

  // climber cars
  function climber(name, mat) {
    const p = [];
    const add = (m, g, x, y, z, rx = 0, ry = 0, rz = 0) => p.push({ mat: m, geom: g, x, y, z, rx, ry, rz });
    add('ceramicBright', chamferBox(7.2, 5.2, 6.4, 1.1), 0, 0, 0);
    add('ceramicBlue', chamferBox(6.4, 1.4, 5.8, 0.5), 0, 2.6, 0);
    add('ceramicBlue', chamferBox(6.2, 1.2, 5.6, 0.45), 0, -2.6, 0);
    add('neonCyan', chamferBox(5.8, 0.3, 0.4, 0.06), 0, 1.4, 3.3);
    add('neonCyanSoft', chamferBox(5.8, 0.22, 0.3, 0.05), 0, -1.8, 3.2);
    add('warmWindow', chamferBox(2.2, 1.1, 0.2, 0.06), -1.6, 0.2, 3.32);
    add('warmWindow', chamferBox(2.2, 1.1, 0.2, 0.06), 1.8, 0.2, 3.32);
    add('amberPaint', chamferBox(1.6, 0.36, 0.4, 0.1), 0.1, -1.0, 3.36);
    for (const s of [1, -1]) {
      add('trussLight', chamferBox(2.2, 5.8, 2.2, 0.3), s * 4.1, 0, 0);
      add('steelDark', chamferBox(1.2, 0.8, 1.2, 0.18), s * 4.1, 0, 3.0);
      add('amberEmissive', chamferBox(0.4, 0.4, 0.4, 0.1), s * 4.1, 2.8, 0);
    }
    add('steelDark', chamferBox(9.6, 1.2, 1.8, 0.24), 0, 3.8, 0);
    const g = partsGroup(p, mats, name);
    g.position.set(EX, baseY + 18, EZ);
    return g;
  }
  const carA = climber('elevatorClimberA'), carB = climber('elevatorClimberB');
  scene.add(carA, carB);
  world.updaters.push((t) => {
    const lo = baseY + 12, span = 620;
    carA.position.y = lo + ((t * 10 + 0) % span);
    carB.position.y = lo + ((t * 10 + 300) % span);
    carA.position.x = EX; carB.position.x = EX;
  });

  world.anchors.elevator = { x: EX, z: EZ, baseY, cwY, tetherTop };
}

// ================== OPEN-FRAME DRYDOCK MOTHERSHIP + FRIGATE (south sky)
function addMothership(world) {
  const { b, inst, mats } = world;
  const R = 'orbS';
  const CX = 8, CY = 76, CZ = 300;

  // three open rectangular cradle hoops around the frigate (axis along X)
  for (const [hx, hw] of [[-30, 1], [0, 1.15], [30, 1]]) {
    const x = CX + hx;
    const top = CY + 11.5, bot = CY - 12.0, sideZ = 15.5;
    // top / bottom beams span Z
    b.addTruss(R, 'truss', V3(x, top, CZ - sideZ), V3(x, top, CZ + sideZ), 2.6, 2.2, 6, { chord: 0.34, brace: 0.14 });
    b.addTruss(R, 'truss', V3(x, bot, CZ - sideZ), V3(x, bot, CZ + sideZ), 2.8, 2.4, 6, { chord: 0.38, brace: 0.15 });
    for (const s of [1, -1]) {
      b.addTruss(R, 'truss', V3(x, bot, CZ + s * sideZ), V3(x, top, CZ + s * sideZ), 2.4, 2.6, 7, { chord: 0.34, brace: 0.14 });
      // armor buttress pods at corners
      b.addBox(R, 'orbitalArmor', 3.6, 4.4, 4.8, x, top + 1.4, CZ + s * sideZ, { bevel: 0.8 });
      b.addBox(R, 'orbitalArmorDark', 3.8, 2.6, 3.6, x, bot - 1.0, CZ + s * sideZ, { bevel: 0.6 });
      b.addBox(R, 'neonCyanSoft', 2.6, 0.24, 0.4, x, top + 2.4, CZ + s * sideZ + 0.9, { bevel: 0.06 });
      addBracket(b, R, 'truss', x, top - 0.8, CZ + s * sideZ, 2.6, 2.2, 0.42, s > 0 ? 0.3 : -0.3, 0);
    }
  }
  // outer armor side skins with warm windows & cyan edge strips (ship-like silhouette)
  for (const s of [1, -1]) {
    const zs = CZ + s * 15.6;
    b.addBox(R, 'orbitalArmor', 72, 5.2, 2.4, CX, CY + 3.4, zs, { bevel: 1.0 });
    b.addBox(R, 'orbitalArmorDark', 66, 1.6, 1.3, CX, CY + 5.6, zs + s * 0.8, { bevel: 0.5 });
    b.addBox(R, 'neonCyanSoft', 68, 0.24, 0.42, CX, CY + 2.2, zs + s * 1.05, { bevel: 0.08 });
    b.addBox(R, 'orbitalArmor', 58, 2.8, 1.8, CX, CY - 7.6, zs, { bevel: 0.8 });
    b.addBox(R, 'orbitalArmor', 15, 4.4, 5.0, CX - 43, CY + 5.2, zs + s * 3.0, { bevel: 1.2 });
    b.addBox(R, 'orbitalArmor', 15, 4.0, 5.0, CX + 43, CY + 5.2, zs + s * 3.0, { bevel: 1.2 });
    b.addBox(R, 'amberPaint', 6.0, 0.5, 0.5, CX - 47, CY + 8.0, zs + s * 5.2, { bevel: 0.14 });
    b.addBox(R, 'amberPaint', 6.0, 0.5, 0.5, CX + 47, CY + 8.0, zs + s * 5.2, { bevel: 0.14 });
    for (let i = 0; i < 7; i++) {
      inst.addAt('orbWin', DETAIL_GEOM.window, i % 2 ? 'warmWindowDim' : 'warmWindow', CX - 30 + i * 10, CY + 4.2, zs + s * 1.55, { ry: s > 0 ? 0 : Math.PI, sx: 3.0, sy: 1.0 });
    }
  }
  // dorsal spine & side rails along X tying hoops together
  b.addTruss(R, 'trussLight', V3(CX - 48, CY + 11.5, CZ - 15.5), V3(CX + 48, CY + 11.5, CZ - 15.5), 2.4, 2.0, 12, { chord: 0.34, brace: 0.14 });
  b.addTruss(R, 'trussLight', V3(CX - 48, CY + 11.5, CZ + 15.5), V3(CX + 48, CY + 11.5, CZ + 15.5), 2.4, 2.0, 12, { chord: 0.34, brace: 0.14 });
  b.addTruss(R, 'trussLight', V3(CX - 48, CY - 12.0, CZ), V3(CX + 48, CY - 12.0, CZ), 2.6, 2.0, 12, { chord: 0.34, brace: 0.14 });
  // dorsal armor spine with plating, louvers, cyan strip, warm windows
  b.addBox(R, 'orbitalArmor', 90, 2.6, 8.2, CX, CY + 13.4, CZ, { bevel: 0.85 });
  b.addBox(R, 'orbitalArmorDark', 84, 1.4, 5.2, CX, CY + 15.4, CZ, { bevel: 0.5 });
  b.addBox(R, 'neonCyan', 88, 0.34, 0.42, CX, CY + 15.0, CZ - 3.8, { bevel: 0.1 });
  b.addBox(R, 'neonCyanSoft', 88, 0.28, 0.4, CX, CY + 15.0, CZ + 3.8, { bevel: 0.1 });
  addLouver(b, R, mats, CX - 22, CY + 15.2, CZ - 3.2, 7.0, 2.2, 0.8, Math.PI, { frame: 'orbitalArmorDark', slat: 'steel' });
  addLouver(b, R, mats, CX + 20, CY + 15.2, CZ + 3.2, 7.0, 2.2, 0.8, 0, { frame: 'orbitalArmorDark', slat: 'steel' });
  for (let i = 0; i < 8; i++) {
    const x = CX - 38 + i * 10.8;
    inst.addAt('orbWin', DETAIL_GEOM.window, i % 3 === 0 ? 'warmWindowDim' : 'warmWindow', x, CY + 5.2, CZ - 16.9, { ry: Math.PI, sx: 3.4, sy: 1.2 });
    if (i % 2 === 0) inst.addAt('orbWin', DETAIL_GEOM.window, 'warmWindowDim', x, CY - 5.8, CZ - 16.9, { ry: Math.PI, sx: 3.2, sy: 1.1 });
  }
  // docking boom & cranes reaching into the cradle
  for (const s of [1, -1]) {
    b.addTruss(R, 'trussLight', V3(CX - 16, CY + 11.0, CZ + s * 15), V3(CX - 16, CY - 1.0, CZ + s * 9), 1.6, 1.4, 4, { chord: 0.24, brace: 0.1 });
    b.addBox(R, 'yellowPaint', 3.2, 2.4, 2.6, CX - 16, CY - 2.6, CZ + s * 9, { bevel: 0.5 });
    b.addBox(R, 'amberEmissive', 0.5, 0.5, 0.5, CX - 14.4, CY - 1.2, CZ + s * 9.3, { bevel: 0.12 });
    b.addTruss(R, 'trussLight', V3(CX + 20, CY + 11.0, CZ + s * 15), V3(CX + 20, CY + 6.4, CZ + s * 8), 1.4, 1.2, 3, { chord: 0.22, brace: 0.09 });
    b.addBox(R, 'neonCyanSoft', 3.6, 0.2, 0.34, CX + 20, CY + 6.2, CZ + s * 7.4, { bevel: 0.05 });
  }

  // frigate cradled in the belly: nose +X, tail -X
  const FY = CY - 3.6;
  b.addBox(R, 'orbitalArmor', 44, 6.2, 9.8, CX + 1, FY, CZ, { bevel: 1.5 });
  b.addBox(R, 'ceramicBlue', 40, 1.6, 8.6, CX, FY - 2.9, CZ, { bevel: 1.1 });
  b.add(R, 'ceramicBright', new THREE.ConeGeometry(4.8, 12.0, 16).toNonIndexed(), CX + 29, FY, CZ, { rz: -Math.PI / 2 });
  b.addBox(R, 'orbitalArmor', 20, 2.6, 6.2, CX - 2, FY + 4.2, CZ, { bevel: 1.0 });
  b.addBox(R, 'orbitalArmorDark', 8.0, 3.6, 4.6, CX - 12, FY + 5.0, CZ, { bevel: 0.85 });
  b.addBox(R, 'glassCockpit', 3.6, 0.9, 4.0, CX - 12, FY + 6.6, CZ, { bevel: 0.22 });
  b.addBox(R, 'neonCyan', 38, 0.24, 0.4, CX + 1, FY + 1.8, CZ - 4.7, { bevel: 0.06 });
  b.addBox(R, 'neonCyanSoft', 38, 0.22, 0.36, CX + 1, FY + 1.8, CZ + 4.7, { bevel: 0.06 });
  for (let i = 0; i < 6; i++) {
    inst.addAt('orbWin', DETAIL_GEOM.window, i % 2 ? 'warmWindowDim' : 'warmWindow', CX - 14 + i * 6.2, FY + 2.5, CZ - 5.0, { ry: Math.PI, sx: 2.8, sy: 0.95 });
  }
  // frigate wings / fins
  for (const s of [1, -1]) {
    b.addBox(R, 'orbitalArmor', 16, 0.7, 9.0, CX - 4, FY - 0.5, CZ + s * 8.6, { bevel: 1.2, ry: s * 0.35 });
    b.addBox(R, 'neonCyanSoft', 13, 0.2, 0.34, CX - 4, FY - 0.1, CZ + s * 11.6, { bevel: 0.05, ry: s * 0.35 });
    b.add(R, 'vermilionPaint', wedgeGeom(6.4, 4.8, 0.5), CX - 22, FY + 2.8, CZ + s * 4.2, { rz: s * 0.16 });
    b.addBox(R, 'yellowPaint', 1.2, 0.5, 0.8, CX - 22.4, FY + 6.9, CZ + s * 4.6, { bevel: 0.14 });
  }
  // engines at tail with cyan exhausts
  for (const s of [1, -1]) {
    b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(1.6, 1.9, 5.0, 14), CX - 24.5, FY + 0.8, CZ + s * 2.7, { rz: Math.PI / 2 });
    b.add(R, 'neonCyan', new THREE.CylinderGeometry(1.2, 1.5, 1.2, 14), CX - 27.2, FY + 0.8, CZ + s * 2.7, { rz: Math.PI / 2 });
    b.add(R, 'neonCyan', new THREE.CylinderGeometry(1.2, 1.4, 0.8, 14), CX - 29.0, FY + 0.8, CZ + s * 2.7, { rz: Math.PI / 2 });
  }
  b.addBox(R, 'steelDark', 4.2, 1.4, 2.6, CX - 28.5, FY + 0.8, CZ, { bevel: 0.3 });
  b.addBox(R, 'warmLight', 0.3, 0.3, 2.2, CX - 30.0, FY + 0.8, CZ, { bevel: 0.08 });
  // mothership propulsion nacelles at cradle ends
  for (const s of [1, -1]) {
    b.add(R, 'orbitalArmorDark', new THREE.CylinderGeometry(3.2, 3.8, 10.0, 16), CX - 50, CY + 1.0, CZ + s * 9.0, { rz: Math.PI / 2 });
    b.add(R, 'neonCyan', new THREE.CylinderGeometry(2.6, 3.0, 1.6, 16), CX - 56, CY + 1.0, CZ + s * 9.0, { rz: Math.PI / 2 });
    b.add(R, 'ceramicBlue', ringGeom(3.8, 0.6, 1.0, 16), CX - 52, CY + 1.0, CZ + s * 9.0, { ry: Math.PI / 2 });
    b.addBox(R, 'amberPaint', 2.4, 0.4, 0.4, CX - 44, CY + 3.3, CZ + s * 9.0, { bevel: 0.1 });
  }
  // antennas, beacons, comm dish on top
  for (const [ax, ay] of [[-24, 16], [26, 18]]) {
    b.addTruss(R, 'truss', V3(CX + ax, CY + 15, CZ), V3(CX + ax, CY + ay + 6, CZ), 0.9, 0.9, 4, { chord: 0.22, brace: 0.09 });
    b.addBox(R, 'nodeGlowWarm', 0.55, 0.55, 0.55, CX + ax, CY + ay + 6.3, CZ, { bevel: 0.12 });
  }
  b.add(R, 'dishShell', dishLathe(4.6, 28, 0.9), CX + 24, CY + 17.2, CZ, { rx: 1.2, ry: 0.4 });
  b.addBox(R, 'steel', 2.8, 0.6, 2.8, CX + 24, CY + 17.0, CZ, { bevel: 0.16 });
  // label on the north face (toward final overlook camera)
  b.addBox(R, 'steelDark', 15.9, 4.3, 0.24, CX - 6, CY + 10.0, CZ - 16.3, { bevel: 0.1 });
  b.addLabel(R, 'MOTHERSHIP  //  OPEN-FRAME DRYDOCK', { bg: '#0b1c22', fg: '#f4feff', accent: '#45edff', size: 78 }, 15.2, 3.8, CX - 6, CY + 10.0, CZ - 16.5, { ry: Math.PI });
  // small tender craft floating nearby
  b.addBox(R, 'orbitalArmor', 6.0, 2.4, 4.4, CX + 50, CY + 4, CZ + 26, { bevel: 0.8 });
  b.addBox(R, 'ceramicBlue', 4.4, 1.0, 3.2, CX + 50, CY + 5.5, CZ + 26, { bevel: 0.4 });
  b.addBox(R, 'neonCyanSoft', 4.0, 0.18, 0.3, CX + 50, CY + 4.6, CZ + 28.4, { bevel: 0.05 });
  b.addBox(R, 'yellowPaint', 1.4, 0.5, 1.2, CX + 45.8, CY + 4.0, CZ + 28.3, { bevel: 0.16 });

  world.anchors.mothership = { x: CX, y: CY, z: CZ };
}

// =================== TILTED GIANT RING STARGATE (south sky, warm pods)
function buildStargate(world) {
  const { mats, scene } = world;
  const CX = 96, CY = 80, CZ = 292;
  const parts = [];
  const add = (mat, geom, x, y, z, rx = 0, ry = 0, rz = 0) => parts.push({ mat, geom, x, y, z, rx, ry, rz });
  const Rg = 29.5;

  // outer armor ring & warm-toned pod housings
  add('orbitalArmor', ringGeom(Rg + 2.4, 4.6, 3.2, 48), 0, 0, 0);
  add('orbitalArmorDark', ringGeom(Rg + 5.0, 1.7, 2.4, 48), 0, 0.1, 0);
  add('ceramicBlue', ringGeom(Rg - 2.0, 1.4, 2.2, 48), 0, 0, 0);
  // cyan energy guide rings
  add('neonCyan', ringGeom(Rg - 4.3, 0.55, 0.5, 48), 0, 0, 0);
  add('neonCyanSoft', ringGeom(Rg - 6.0, 0.28, 0.24, 48), 0, 0.2, 0);
  add('neonCyan', ringGeom(Rg + 5.6, 0.26, 0.22, 48), 0, 0, 0);
  add('warmLight', ringGeom(Rg - 8.4, 0.16, 0.16, 40), 0, -1.2, 0);
  // warm-toned node pods around the circle
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + 0.18;
    const px = Math.cos(a) * (Rg + 6.6), pz = Math.sin(a) * (Rg + 6.6);
    add('orbitalWarm', chamferBox(7.4, 5.0, 6.8, 1.1), px, 0.4, pz, 0, -a - Math.PI / 2, 0);
    add('ceramicBlue', chamferBox(5.0, 1.6, 4.6, 0.6), px, 2.6, pz, 0, -a - Math.PI / 2, 0);
    add('amberPaint', chamferBox(2.4, 0.8, 4.8, 0.24), px + Math.cos(a) * 2.8, 0.9, pz + Math.sin(a) * 2.8, 0, -a - Math.PI / 2, 0);
    add('warmWindow', chamferBox(2.6, 1.3, 0.3, 0.06), px + Math.cos(a) * 2.6, 0.2, pz + Math.sin(a) * 2.6, 0, -a - Math.PI / 2, 0);
    add('amberEmissive', chamferBox(0.8, 0.8, 0.8, 0.16), px, 3.3, pz, 0, -a - Math.PI / 2, 0);
    add('nodeGlowWarm', new THREE.SphereGeometry(0.55, 10, 8), px + Math.cos(a) * 3.3, 0.8, pz + Math.sin(a) * 3.3);
    // radial mounting arms
    add('trussLight', chamferBox(7.2, 1.0, 1.4, 0.2), Math.cos(a) * (Rg + 1.4), 0, Math.sin(a) * (Rg + 1.4), 0, -a, 0);
  }
  // eight guide spokes & hub collar
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + Math.PI / 8;
    add('trussLight', chamferBox(Rg - 9.0, 1.2, 1.4, 0.2), Math.cos(a) * (Rg * 0.62), 0, Math.sin(a) * (Rg * 0.62), 0, -a, 0);
    add('neonCyanSoft', chamferBox(Rg * 0.42, 0.2, 0.3, 0.05), Math.cos(a) * (Rg * 0.62 + 2), -0.8, Math.sin(a) * (Rg * 0.62 + 2), 0, -a, 0);
  }
  add('orbitalWarm', ringGeom(5.2, 2.2, 2.0, 22), 0, 0, 0);
  add('orbitalArmorDark', ringGeom(6.8, 0.8, 1.2, 22), 0, 0.2, 0);
  add('neonCyan', ringGeom(8.2, 0.25, 0.22, 22), 0, 0, 0);
  add('nodeGlow', new THREE.SphereGeometry(2.2, 14, 10), 0, 0, 0);
  add('amberEmissive', chamferBox(1.0, 0.8, 0.8, 0.2), 0, 2.4, 0);
  // inner energy membrane
  const disc = new THREE.CircleGeometry(Rg - 8.9, 40); disc.rotateX(-Math.PI / 2);
  add('waterCyan', disc, 0, 0, 0);
  add('neonCyanSoft', new THREE.TorusGeometry(Rg - 8.9, 0.22, 8, 48), 0, 0, 0, Math.PI / 2, 0, 0);

  const gate = partsGroup(parts, mats, 'stargate');
  gate.position.set(CX, CY, CZ);
  // orient the gate so its opening faces the final overlook camera (normal toward -Z, slightly up & right)
  const N = V3(0.16, 0.30, -0.94).normalize();
  gate.quaternion.setFromUnitVectors(V3(0, 1, 0), N);
  scene.add(gate);
  // orbital gate mounting station: floating anchorage platform + lattice mast to the hub
  const bs = world.b;
  if (bs) {
    const RS = 'orbS';
    bs.addBox(RS, 'steelDark', 30, 1.6, 22, CX, 23.4, CZ, { bevel: 0.4 });
    bs.addBox(RS, 'ceramicBright', 28, 4.4, 20, CX, 26.2, CZ, { bevel: 1.2 });
    bs.addBox(RS, 'deckDark', 23, 0.5, 15, CX, 28.55, CZ, { bevel: 0.18 });
    for (const sg of [1, -1]) {
      bs.addBox(RS, 'neonCyanSoft', 23.2, 0.16, 0.46, CX, 28.85, CZ + sg * 7.0, { bevel: 0.04 });
      bs.addBox(RS, 'warmLight', 5.4, 0.14, 0.46, CX - 5.0, 28.87, CZ + sg * 7.45, { bevel: 0.03 });
      bs.addBox(RS, 'amberPaint', 5.0, 0.46, 0.38, CX + 6.0, 28.86, CZ + sg * 7.55, { bevel: 0.08 });
    }
    for (const [dx, dz] of [[-12, 6.5], [12, 6.5], [-12, -6.5], [12, -6.5]]) {
      bs.addBox(RS, 'ceramicBlue', 2.3, 3.2, 2.3, CX + dx, 27.8, CZ + dz, { bevel: 0.4 });
      bs.addBox(RS, 'neonCyanSoft', 1.5, 0.16, 1.5, CX + dx, 29.4, CZ + dz, { bevel: 0.05 });
      bs.addBox(RS, 'amberEmissive', 0.42, 0.42, 0.42, CX + dx, 30.9, CZ + dz, { bevel: 0.1 });
    }
    // vertical central mast + four diagonal cradle struts converging on the hub collar
    bs.addTruss(RS, 'trussLight', V3(CX - 1.7, 29.0, CZ), V3(CX - 1.7, 78.0, CZ), 2.4, 2.4, 8, { chord: 0.36, brace: 0.15 });
    bs.addTruss(RS, 'trussLight', V3(CX + 1.9, 29.0, CZ + 1.3), V3(CX + 1.9, 78.0, CZ + 1.3), 1.8, 1.8, 8, { chord: 0.28, brace: 0.11 });
    bs.addTruss(RS, 'trussLight', V3(CX, 29.0, CZ - 2.2), V3(CX, 78.0, CZ - 2.2), 1.6, 1.6, 8, { chord: 0.26, brace: 0.10 });
    for (const [dx, dz] of [[-11, 5.5], [11, 5.5], [-11, -5.5], [11, -5.5]]) {
      bs.addTruss(RS, 'trussLight', V3(CX + dx, 29.2, CZ + dz), V3(CX + dx * 0.24, 77.0, CZ + dz * 0.2), 1.1, 1.1, 6, { chord: 0.24, brace: 0.09 });
    }
    bs.addBox(RS, 'ceramicBright', 13, 1.1, 13, CX, 77.5, CZ, { bevel: 0.32 });
    bs.addBox(RS, 'neonCyan', 9, 0.2, 9, CX, 78.25, CZ, { bevel: 0.06 });
    bs.addBox(RS, 'amberEmissive', 2.2, 2.2, 2.2, CX, 78.8, CZ, { bevel: 0.24 });
  }
  // faint cyan point light at the gate hub
  world.pointLights.push({ x: CX, y: CY, z: CZ, color: 0x6fe9ff, intensity: 16, distance: 40, decay: 1.6 });
  world.anchors.stargate = { x: CX, y: CY, z: CZ };
}

// =========================================== SOLAR-SAIL PROBE & SATELLITES
function buildSolarSail(world) {
  const { mats, scene } = world;
  const CX = -62, CY = 152, CZ = -280;
  const parts = [];
  const add = (mat, geom, x, y, z, rx = 0, ry = 0, rz = 0) => parts.push({ mat, geom, x, y, z, rx, ry, rz });
  // probe bus
  add('ceramicBright', chamferBox(7.2, 5.2, 5.8, 1.0), 0, 0, 0);
  add('orbitalArmorDark', chamferBox(6.4, 2.4, 5.0, 0.7), 0, 1.8, 0);
  add('nodeGlow', new THREE.SphereGeometry(0.6, 12, 10), 0, 3.2, 1.4);
  add('neonCyan', chamferBox(0.3, 1.2, 3.6, 0.06), -2.8, -0.4, 3.0);
  add('amberPaint', chamferBox(4.4, 0.5, 0.4, 0.12), 1.2, -1.0, 3.0);
  add('warmWindow', chamferBox(2.0, 0.9, 0.2, 0.05), 1.6, 0.6, 2.95);
  // instrument boom & dish
  add('trussLight', chamferBox(2.4, 0.5, 0.5, 0.1), 3.4, 2.6, 0, 0, 0, 0.7);
  add('dishShell', dishLathe(2.4, 24, 0.8), 4.4, 3.5, 0, 1.1, 0.4, 0);
  // giant solar sail: 4 × 4 tiled quadrants, gold reflective film
  const sailZ = -13.0;
  add('trussLight', chamferBox(1.0, 1.0, 14.0, 0.16), 0, 0, -6.6);
  for (let ix = 0; ix < 4; ix++) for (let iy = 0; iy < 4; iy++) {
    const sx = (ix - 1.5) * 9.2, sy = (iy - 1.5) * 9.2;
    add((ix + iy) % 6 === 0 ? 'goldTrim' : 'sail', chamferBox(8.8, 8.8, 0.22, 0.1), sx, sy, sailZ, 0.0, 0, 0);
  }
  // sail frame ribs
  for (let k = 0; k <= 4; k++) {
    add('steelDark', chamferBox(37.5, 0.5, 0.5, 0.08), 0, (k - 2) * 9.2, sailZ - 1.0);
    add('steelDark', chamferBox(0.5, 37.5, 0.5, 0.08), (k - 2) * 9.2, 0, sailZ - 1.0);
  }
  add('neonCyanSoft', chamferBox(37.0, 0.26, 0.3, 0.05), 0, 19.0, sailZ - 1.2);
  add('amberPaint', chamferBox(3.6, 0.6, 0.6, 0.14), 0, -19.4, sailZ - 1.2);
  add('trussLight', chamferBox(0.6, 0.6, 4.6, 0.12), 0, 19.0, sailZ + 2.2);
  const probe = partsGroup(parts, mats, 'solarSailProbe');
  probe.position.set(CX, CY, CZ);
  probe.rotation.set(0.62, -0.35, 0.2, 'XYZ');
  scene.add(probe);
  world.updaters.push((t) => {
    probe.position.x = CX + Math.sin(t * 0.21) * 7.0;
    probe.position.y = CY + Math.sin(t * 0.16 + 1) * 2.4;
    probe.position.z = CZ + Math.sin(t * 0.12) * 10.0;
    probe.rotation.x = 0.62 + Math.sin(t * 0.1) * 0.06;
  });
  world.anchors.sail = { x: CX, y: CY, z: CZ };
}

function addSatelliteFormation(world) {
  const { b, mats } = world;
  const R = 'orbN';
  const satellites = [[-196, 168, -318], [-184, 172, -330], [-176, 165, -302], [-204, 176, -340], [-190, 180, -350]];
  for (const [sx, sy, sz] of satellites) {
    b.addBox(R, 'orbitalArmor', 4.8, 3.4, 4.4, sx, sy, sz, { bevel: 0.75, ry: 0.3 });
    b.addBox(R, 'orbitalArmorDark', 5.2, 1.0, 4.8, sx, sy + 2.0, sz, { bevel: 0.4, ry: 0.3 });
    b.addBox(R, 'solar', 12.5, 0.45, 5.0, sx - 6.2, sy, sz, { bevel: 0.12, ry: 0.3 });
    b.addBox(R, 'solar', 12.5, 0.45, 5.0, sx + 6.2, sy, sz, { bevel: 0.12, ry: 0.3 });
    b.addBox(R, 'neonCyanSoft', 9.0, 0.14, 0.32, sx - 6.2, sy + 0.34, sz + 1.6, { bevel: 0.04, ry: 0.3 });
    b.addBox(R, 'neonCyanSoft', 9.0, 0.14, 0.32, sx + 6.2, sy + 0.34, sz + 1.6, { bevel: 0.04, ry: 0.3 });
    b.add(R, 'dishShell', dishLathe(2.0, 20, 0.9), sx, sy - 2.4, sz + 1.2, { rx: 2.0, ry: 0.4 });
    b.addBox(R, 'nodeGlow', 0.55, 0.55, 0.55, sx, sy + 2.6, sz, { bevel: 0.12 });
    b.addBox(R, 'amberPaint', 1.6, 0.4, 0.4, sx + 3.6, sy - 1.4, sz + 2.2, { bevel: 0.1, ry: 0.3 });
    b.addTruss(R, 'trussLight', V3(sx, sy + 1.2, sz), V3(sx, sy + 7.2, sz), 0.5, 0.5, 3, { chord: 0.15, brace: 0.06 });
  }
  world.anchors.satellites = satellites;
}

// =============================================== NAVIGATION BEACON GATES
function addBeaconGate(world, R, x, y, z, ry, title) {
  const { b, inst, mats } = world;
  // twin floating truss pylons, overhead gate beam, armor pods & warm beacons
  for (const s of [1, -1]) {
    b.addTruss(R, 'truss', V3(x + s * 10.5, y - 12, z), V3(x + s * 10.5, y + 12, z), 4.2, 4.0, 6, { chord: 0.44, brace: 0.18 });
    b.addBox(R, 'orbitalArmor', 5.6, 4.0, 6.0, x + s * 10.5, y + 12.8, z, { bevel: 1.0 });
    b.addBox(R, 'orbitalArmorDark', 6.4, 2.4, 6.6, x + s * 10.5, y - 11.6, z, { bevel: 0.7 });
    b.addBox(R, 'neonCyan', 0.5, 8.0, 0.5, x + s * 10.5, y + 1.2, z - 2.6, { bevel: 0.1 });
    b.addBox(R, 'neonCyanSoft', 2.6, 0.34, 0.5, x + s * 10.5, y - 7.4, z - 2.8, { bevel: 0.07 });
    b.addBox(R, 'amberEmissive', 0.8, 0.8, 0.8, x + s * 10.5, y + 15.6, z, { bevel: 0.18 });
    b.addBox(R, 'yellowPaint', 1.8, 0.8, 1.4, x + s * 10.5, y - 14.2, z, { bevel: 0.2 });
    addBracket(b, R, 'trussLight', x + s * 10.5, y + 8.4, z, 3.0, 2.4, 0.42, 0, 0);
    inst.addAt('gateBeacon', DETAIL_GEOM.node, 'nodeGlowWarm', x + s * 10.5, y + 12.0, z, { sx: 1.2, sy: 1.2, sz: 1.2 });
  }
  b.addTruss(R, 'truss', V3(x - 12.5, y + 11.4, z), V3(x + 12.5, y + 11.4, z), 2.6, 2.4, 6, { chord: 0.42, brace: 0.16 });
  b.addBox(R, 'orbitalArmor', 16, 2.4, 6.6, x, y + 13.4, z, { bevel: 0.8 });
  b.addBox(R, 'neonCyan', 14, 0.34, 0.42, x, y + 12.2, z - 3.5, { bevel: 0.1 });
  b.addBox(R, 'neonCyanSoft', 14, 0.28, 0.34, x, y + 12.2, z + 3.5, { bevel: 0.08 });
  addLouver(b, R, mats, x, y + 14.4, z - 3.2, 6.0, 1.8, 0.8, Math.PI, { frame: 'orbitalArmorDark', slat: 'steel' });
  b.addBox(R, 'warmWindowDim', 4.4, 1.2, 0.22, x, y - 8.4, z + 2.3, { bevel: 0.06 });
  b.addBox(R, 'amberPaint', 4.6, 0.5, 0.5, x, y - 10.2, z + 2.4, { bevel: 0.12 });
  b.addBox(R, 'orbitalArmorDark', 6.2, 1.2, 3.6, x, y - 12.6, z, { bevel: 0.5 });
  inst.addAt('gateLamp', DETAIL_GEOM.padLight, 'neonCyanSoft', x, y - 13.4, z);
  inst.addAt('gateLamp', DETAIL_GEOM.padLight, 'amberEmissive', x - 6, y - 13.4, z);
  inst.addAt('gateLamp', DETAIL_GEOM.padLight, 'amberEmissive', x + 6, y - 13.4, z);
  if (title) {
    b.addLabel(R, title, { bg: '#0b1c22', fg: '#f4feff', accent: '#ffbd5e', size: 86 }, 11.4, 2.0, x, y + 1.8, z - 3.8, { ry: Math.PI });
    b.addBox(R, 'steelDark', 11.8, 2.4, 0.24, x, y + 1.8, z - 3.6, { bevel: 0.09 });
  }
}

function addBeaconGates(world) {
  addBeaconGate(world, 'orbN', -50, 112, -262, 0, 'NAV BEACON GATE  N-1');
  addBeaconGate(world, 'orbN', 58, 104, -276, 0, 'NAV BEACON GATE  N-2');
  addBeaconGate(world, 'orbS', -58, 108, 296, 0, 'NAV BEACON GATE  S-1');
  world.anchors.gates = [[-50, 112, -262], [58, 104, -276], [-58, 108, 296]];
}

export function buildOrbital(world) {
  if (!world.fx) world.fx = { vapor: [], sparks: [], beams: [] };
  if (!world.anchors) world.anchors = {};
  // northern orbital cluster (intro / high vantage)
  addHeavyStation(world);
  buildRingStation(world);
  addSegmentedDish(world);
  addOrbitalElevator(world);
  buildSolarSail(world);
  addSatelliteFormation(world);
  addBeaconGates(world);
  // southern orbital cluster (final overlook composition)
  addMothership(world);
  buildStargate(world);

  // multi-lane spacecraft traffic routes
  world.anchors.lanes = [
    { name: 'N-lane-east', p0: { x: -270, y: 156, z: -322 }, p1: { x: 265, y: 176, z: -336 }, count: 4, speed: 20, kind: 'hauler', phase: 0.0 },
    { name: 'N-lane-west', p0: { x: 250, y: 134, z: -278 }, p1: { x: -250, y: 138, z: -262 }, count: 4, speed: 18, kind: 'courier', phase: 0.15 },
    { name: 'S-lane-east', p0: { x: -150, y: 88, z: 232 }, p1: { x: 190, y: 94, z: 240 }, count: 3, speed: 15, kind: 'courier', phase: 0.3 },
    { name: 'S-lane-west', p0: { x: 190, y: 66, z: 205 }, p1: { x: -90, y: 62, z: 218 }, count: 2, speed: 14, kind: 'hauler', phase: 0.6 },
    { name: 'far-orbit-lane', p0: { x: -200, y: 208, z: -420 }, p1: { x: 150, y: 248, z: -430 }, count: 3, speed: 11, kind: 'courier', phase: 0.5 },
  ];
  world.anchors.sky = { heavyStation: [-158, 222, -372], ringStation: [132, 214, -346], telescope: [24, 222, -452], elevator: [-35, -560], mothership: [8, 76, 300], stargate: [96, 80, 292] };
}