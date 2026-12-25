import * as THREE from 'three';
import { chamferBox, wedgeGeom, DETAIL_GEOM, mergeGeoms } from './hardSurface.js';
import { shuttleParts } from './terminal.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function partsGroup(parts, mats, name = 'grp', cast = true) {
  const byMat = new Map();
  for (const p of parts) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0, 'XYZ'));
    m.setPosition(p.x || 0, p.y || 0, p.z || 0);
    const g = (p.geom.index ? p.geom.toNonIndexed() : p.geom.clone()).applyMatrix4(m);
    if (!byMat.has(p.mat)) byMat.set(p.mat, []);
    byMat.get(p.mat).push(g);
  }
  const grp = new THREE.Group();
  grp.name = name;
  for (const [matName, gs] of byMat) {
    const mat = mats[matName];
    if (!mat) { console.warn('traffic unknown mat', matName); continue; }
    const merged = mergeGeoms(gs);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = cast && !mat.transparent;
    mesh.receiveShadow = cast;
    mesh.userData.noAO = !!(mat.userData && mat.userData.noAO);
    if (mat.transparent) mesh.renderOrder = 6;
    grp.add(mesh);
  }
  return grp;
}

// ------------------------------------------------------------ ground vehicles
function vehicleParts(kind) {
  const P = [];
  const add = (mat, geom, x, y, z, rx = 0, ry = 0, rz = 0) => P.push({ mat, geom, x, y, z, rx, ry, rz });
  const wheel = (x, z) => {
    add('steelDark', new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), x, 0.44, z, Math.PI / 2, 0, 0);
    add('steel', new THREE.CylinderGeometry(0.24, 0.24, 0.3, 8), x, 0.44, z, Math.PI / 2, 0, 0);
  };
  if (kind === 'tug') {
    add('ceramicBright', chamferBox(3.6, 0.9, 1.9, 0.18), 0, 0.98, 0);
    add('amberPaint', chamferBox(1.3, 1.05, 1.55, 0.16), 1.15, 1.5, 0);
    add('glassCockpit', chamferBox(0.85, 0.5, 1.25, 0.08), 1.28, 1.75, 0);
    add('yellowPaint', chamferBox(1.6, 0.8, 1.7, 0.12), -1.1, 1.55, 0);
    add('neonCyanSoft', chamferBox(0.8, 0.12, 0.35, 0.03), -1.1, 1.98, -0.65);
    add('vermilionEmissive', chamferBox(0.28, 0.18, 0.28, 0.04), 0.6, 2.12, 0);
    add('neonWhite', chamferBox(0.16, 0.24, 0.7, 0.04), 1.95, 1.05, 0.62);
    add('neonWhite', chamferBox(0.16, 0.24, 0.7, 0.04), 1.95, 1.05, -0.62);
  } else if (kind === 'bowser') {
    add('ceramic', chamferBox(5.2, 0.8, 2.2, 0.16), 0, 0.9, 0);
    add('amberPaint', chamferBox(1.4, 1.25, 1.75, 0.16), 2.1, 1.55, 0);
    add('glassCockpit', chamferBox(0.8, 0.5, 1.35, 0.08), 2.24, 1.85, 0);
    add('ceramicBlue', new THREE.CylinderGeometry(0.85, 0.85, 3.0, 14), -1.2, 1.55, 0, 0, 0, Math.PI / 2);
    add('steelDark', chamferBox(3.2, 0.25, 1.9, 0.1), -1.2, 2.32, 0);
    add('neonCyanSoft', chamferBox(2.4, 0.1, 0.28, 0.02), -1.2, 2.48, 0);
    add('vermilionEmissive', chamferBox(0.28, 0.18, 0.28, 0.04), 1.5, 2.25, 0);
    add('neonWhite', chamferBox(0.16, 0.24, 0.7, 0.04), 2.72, 1.05, 0.68);
    add('neonWhite', chamferBox(0.16, 0.24, 0.7, 0.04), 2.72, 1.05, -0.68);
    add('amberPaint', chamferBox(1.8, 0.2, 2.2, 0.06), -1.2, 2.58, 0);
  } else {
    // cargo tug (warm vermilion cab, teal bed)
    add('ceramicBlue', chamferBox(4.2, 0.7, 2.0, 0.14), 0, 0.85, 0);
    add('vermilionPaint', chamferBox(1.2, 1.0, 1.6, 0.14), 1.5, 1.4, 0);
    add('yellowPaint', chamferBox(2.2, 0.5, 1.8, 0.1), -0.6, 1.25, 0);
    add('steelDark', chamferBox(2.0, 0.4, 1.3, 0.08), -1.4, 1.28, 0);
    add('amberEmissive', chamferBox(0.26, 0.16, 0.26, 0.04), 1.5, 1.98, 0);
    add('neonWhite', chamferBox(0.16, 0.24, 0.72, 0.04), 2.02, 0.98, 0.64);
    add('neonWhite', chamferBox(0.16, 0.24, 0.72, 0.04), 2.02, 0.98, -0.64);
    add('neonCyanSoft', chamferBox(1.6, 0.1, 0.28, 0.02), -0.6, 1.54, 0.78);
  }
  wheel(1.25, 1.1); wheel(1.25, -1.1); wheel(-1.25, 1.1); wheel(-1.25, -1.1);
  return P;
}

function buildGroundVehicles(world) {
  const { mats, scene, updaters } = world;
  const loops = [
    // around plaza + control tower
    { pts: [[0, 40], [32, 38], [40, 20], [40, -44], [22, -52], [-22, -52], [-40, -44], [-40, 20], [-32, 38]], speed: 5.5, vehicles: [{ kind: 'tug', u0: 0.05 }, { kind: 'bowser', u0: 0.42, speed: 0.86 }] },
    // south launch/energy loop
    { pts: [[22, 86], [136, 86], [142, 120], [143, 200], [80, 202], [34, 202], [10, 190], [10, 112]], speed: 6.8, vehicles: [{ kind: 'truck', u0: 0.18 }, { kind: 'tug', u0: 0.58, speed: 0.9 }] },
    // east deck outer loop
    { pts: [[270, -74], [332, -74], [338, -8], [338, 44], [330, 80], [270, 78]], speed: 7.4, vehicles: [{ kind: 'truck', u0: 0.36 }, { kind: 'tug', u0: 0.82, speed: 0.85 }] },
  ];
  for (let li = 0; li < loops.length; li++) {
    const L = loops[li];
    const curve = new THREE.CatmullRomCurve3(L.pts.map(([x, z]) => V3(x, 0, z)), true, 'centripetal', 0.5);
    L.curve = curve;
    L.len = curve.getLength();
    for (const v of L.vehicles) {
      const grp = partsGroup(vehicleParts(v.kind), mats, `vehicle:${v.kind}`);
      grp.rotation.order = 'YXZ';
      scene.add(grp);
      updaters.push((t) => {
        const sp = L.speed * (v.speed || 1);
        const u = (((v.u0 + (t * sp) / L.len) % 1) + 1) % 1;
        const p = curve.getPointAt(u);
        const tan = curve.getTangentAt(u);
        grp.position.set(p.x, 0, p.z);
        grp.rotation.y = Math.atan2(-tan.z, tan.x);
        grp.rotation.x = Math.sin(t * 3.0 + li + v.u0 * 10) * 0.012;
      });
    }
  }
}

// ------------------------------------------------------------ spacecraft
function shipParts(kind) {
  const P = [];
  const add = (mat, geom, x, y, z, rx = 0, ry = 0, rz = 0) => P.push({ mat, geom, x, y, z, rx, ry, rz });
  if (kind === 'courier') {
    // nose +X, tail -X, centred at y = 0
    const nose = new THREE.ConeGeometry(1.7, 4.8, 14);
    add('ceramicBright', nose, 7.2, 0.0, 0, 0, 0, -Math.PI / 2);
    add('ceramicBright', chamferBox(10.0, 2.0, 3.2, 0.55), 0, 0, 0);
    add('ceramicBlue', chamferBox(6.6, 0.7, 2.4, 0.22), 1.4, 1.05, 0);
    add('glassCockpit', chamferBox(2.4, 0.8, 2.7, 0.3), 2.4, 1.25, 0);
    add('neonCyanSoft', chamferBox(4.2, 0.16, 0.3, 0.05), 0.4, 1.5, 1.75);
    add('neonCyanSoft', chamferBox(4.2, 0.16, 0.3, 0.05), 0.4, 1.5, -1.75);
    add('amberPaint', chamferBox(2.2, 0.22, 0.45, 0.06), 3.0, 0.2, 1.76);
    // wings + solar panels
    for (const s of [1, -1]) {
      add('ceramicBright', chamferBox(3.0, 0.4, 4.6, 0.3), 1.6, -0.25, s * 4.0, 0, -s * 0.34, 0);
      add('solar', chamferBox(2.8, 0.16, 4.0, 0.08), 1.6, 0.05, s * 4.9, 0, -s * 0.34, 0);
      add('neonCyanSoft', chamferBox(2.6, 0.12, 0.3, 0.03), 1.6, 0.2, s * 2.6, 0, -s * 0.34, 0);
      // twin engines
      add('steelDark', new THREE.CylinderGeometry(0.62, 0.78, 2.4, 10), -5.6, 0, s * 1.5, 0, 0, Math.PI / 2);
      add('neonCyan', new THREE.CylinderGeometry(0.5, 0.66, 0.5, 10), -7.1, 0, s * 1.5, 0, 0, Math.PI / 2);
      // tail fin with warm accent
      add('vermilionPaint', wedgeGeom(2.6, 2.4, 0.4), -3.9, 0.9, s * 2.2, 0, 0, 0);
      add('amberPaint', chamferBox(1.0, 0.24, 0.5, 0.05), -4.2, 3.3, s * 2.2);
      add('nodeGlowWarm', chamferBox(0.34, 0.34, 0.34, 0.08), 2.6, 1.7, s * 1.2);
    }
    add('trussLight', chamferBox(0.24, 3.0, 0.24, 0.05), -1.8, 1.8, 0);
  } else if (kind === 'hauler') {
    // long cargo freighter with truss spine and warm container pods
    add('ceramic', chamferBox(20.0, 4.0, 6.2, 1.0), 0, 0, 0);
    add('ceramicBlue', chamferBox(16.0, 1.2, 5.4, 0.55), 0, -1.8, 0);
    add('orbitalArmorDark', chamferBox(6.4, 3.2, 4.8, 0.8), 8.4, 0.8, 0);
    add('glassCockpit', chamferBox(2.6, 0.9, 4.2, 0.34), 11.0, 1.7, 0);
    add('ceramicBright', chamferBox(2.4, 2.8, 5.2, 0.7), 12.6, 0.2, 0);
    add('truss', chamferBox(21.0, 1.6, 3.4, 0.3), 0, 2.8, 0);
    add('neonCyan', chamferBox(18.0, 0.22, 0.3, 0.06), 0, 3.65, 1.65);
    add('neonCyanSoft', chamferBox(18.0, 0.18, 0.28, 0.05), 0, 3.65, -1.65);
    // container pods clamped on dorsal spine
    const cMat = ['containerAmber', 'containerVermilion', 'containerYellow', 'containerTeal', 'containerWhite'];
    for (let i = 0; i < 5; i++) {
      add(cMat[i], chamferBox(3.4, 2.2, 2.5, 0.14), -6.6 + i * 3.9, 4.9, 0);
      add('steelDark', chamferBox(0.3, 1.4, 2.7, 0.06), -6.6 + i * 3.9, 3.5, 0);
      add('amberEmissive', chamferBox(0.26, 0.2, 0.26, 0.04), -5.4 + i * 3.9, 6.2, 1.1);
    }
    for (const s of [1, -1]) {
      add('ceramicBlue', chamferBox(8.6, 1.2, 3.0, 0.5), -2.2, 0.2, s * 4.9, 0, -s * 0.18, 0);
      add('neonCyanSoft', chamferBox(7.2, 0.12, 0.3, 0.03), -2.2, 0.9, s * 6.2);
      add('amberPaint', chamferBox(2.0, 0.3, 0.5, 0.06), -6.2, 1.1, s * 4.3);
      add('glassCockpit', chamferBox(1.6, 0.7, 0.3, 0.04), -1.8, 0.6, s * 3.2);
      for (const ex of [-9.2, 0.2]) {
        add('steelDark', new THREE.CylinderGeometry(1.25, 1.5, 3.2, 14), ex, -0.6, s * 2.2, 0, 0, Math.PI / 2);
        add('neonCyan', new THREE.CylinderGeometry(0.95, 1.2, 0.6, 14), ex - 2.1, -0.6, s * 2.2, 0, 0, Math.PI / 2);
      }
      add('vermilionPaint', wedgeGeom(4.6, 3.2, 0.5), -8.8, 1.4, s * 2.4, 0, 0, 0);
      add('yellowPaint', chamferBox(1.4, 0.3, 0.6, 0.06), -9.0, 5.0, s * 2.4);
    }
    add('dishShell', new THREE.CylinderGeometry(1.5, 1.5, 0.3, 16), 4.2, 3.5, 0, 0, 0, 0);
    add('nodeGlow', chamferBox(0.4, 0.4, 0.4, 0.1), 3.8, 6.4, 0);
  }
  return P;
}

function buildSpaceTraffic(world) {
  const { mats, scene, updaters, anchors } = world;
  const lanes = (anchors && anchors.lanes) || [];
  const rnd = makeRnd(9173);
  lanes.forEach((lane, li) => {
    const p0 = V3(lane.p0.x, lane.p0.y, lane.p0.z);
    const p1 = V3(lane.p1.x, lane.p1.y, lane.p1.z);
    const dir = p1.clone().sub(p0);
    const len = dir.length();
    dir.normalize();
    // horizontal perpendicular for lateral lane offsets
    const perp = V3(-dir.z, 0, dir.x).normalize();
    const baseYaw = Math.atan2(-dir.z, dir.x);
    for (let i = 0; i < lane.count; i++) {
      const kind = lane.kind === 'hauler' ? 'hauler' : 'courier';
      const grp = partsGroup(shipParts(kind), mats, `ship:${lane.name}:${kind}`, false);
      grp.rotation.order = 'YXZ';
      scene.add(grp);
      const lateral = (i - (lane.count - 1) / 2) * 11.0 + (rnd() - 0.5) * 2.4;
      const yOff = (rnd() - 0.5) * 4.0;
      const speed = lane.speed * (0.86 + rnd() * 0.28);
      const u0 = ((lane.phase ?? rnd()) + i / lane.count + rnd() * 0.04) % 1;
      const sc = kind === 'hauler' ? 0.86 + rnd() * 0.22 : 0.9 + rnd() * 0.15;
      const bobPh = rnd() * 6.28;
      updaters.push((t) => {
        const u = (((u0 + (t * speed) / len) % 1) + 1) % 1;
        const pos = p0.clone().addScaledVector(dir, u * len).addScaledVector(perp, lateral);
        pos.y += yOff + Math.sin(t * 0.33 + bobPh + li) * 2.2;
        grp.position.copy(pos);
        grp.scale.setScalar(sc);
        grp.rotation.y = baseYaw;
        grp.rotation.x = Math.sin(t * 0.36 + bobPh) * 0.05;
        grp.rotation.z = Math.sin(t * 0.27 + bobPh * 1.7 + li) * 0.09;
      });
    }
  });

  // A couple of shuttles gliding on the southern sky lanes
  const shuttleLanes = [
    { p0: { x: 250, y: 60, z: 190 }, p1: { x: -90, y: 54, z: 170 }, speed: 12.5, u0: 0.12, sc: 1.05 },
    { p0: { x: -140, y: 58, z: 175 }, p1: { x: 200, y: 64, z: 195 }, speed: 11.5, u0: 0.55, sc: 0.98 },
  ];
  for (const L of shuttleLanes) {
    const p0 = V3(L.p0.x, L.p0.y, L.p0.z), p1 = V3(L.p1.x, L.p1.y, L.p1.z);
    const dir = p1.clone().sub(p0); const len = dir.length(); dir.normalize();
    const baseYaw = Math.atan2(-dir.z, dir.x) + Math.PI; // shuttle model nose points -X
    const grp = partsGroup(shuttleParts(), mats, 'ship:shuttleLane', false);
    grp.rotation.order = 'YXZ';
    scene.add(grp);
    updaters.push((t) => {
      const u = (((L.u0 + (t * L.speed) / len) % 1) + 1) % 1;
      const pos = p0.clone().addScaledVector(dir, u * len);
      pos.y += Math.sin(t * 0.3 + L.u0 * 9) * 2.0;
      grp.position.copy(pos);
      grp.position.y -= 3.3; // shuttle parts are built around y=3.3 (skids at .34)
      grp.scale.setScalar(L.sc);
      grp.rotation.y = baseYaw;
      grp.rotation.x = Math.sin(t * 0.26 + L.u0 * 5) * 0.04;
      grp.rotation.z = Math.sin(t * 0.2 + L.u0 * 3 + 1.7) * 0.06;
    });
  }
}

function makeRnd(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ------------------------------------------------------------ pedestrians
function prepPath(P) {
  const pts = P.points;
  const closed = P.closed === undefined ? true : !!P.closed;
  const segs = [];
  let D = 0;
  const n = pts.length;
  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) continue;
    segs.push({ x: a.x, z: a.z, dx: dx / len, dz: dz / len, len, cum: D });
    D += len;
  }
  P._segs = segs;
  P._D = D;
  P._closed = closed;
}
function pointAt(P, s) {
  const segs = P._segs, D = P._D;
  if (!segs.length) return { x: 0, z: 0, dx: 1, dz: 0 };
  if (P._closed) {
    s = ((s % D) + D) % D;
    let lo = 0, hi = segs.length - 1;
    // linear scan fine (paths have few segments); binary not needed
    let idx = segs[0];
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      if (s >= sg.cum && s <= sg.cum + sg.len) { idx = sg; break; }
      if (s > sg.cum + sg.len) idx = sg;
    }
    const f = (s - idx.cum) / idx.len;
    return { x: idx.x + idx.dx * (s - idx.cum), z: idx.z + idx.dz * (s - idx.cum), dx: idx.dx, dz: idx.dz, f };
  } else {
    s = Math.max(0, Math.min(D, s));
    let idx = segs[segs.length - 1];
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      if (s >= sg.cum && s <= sg.cum + sg.len) { idx = sg; break; }
      if (s > sg.cum + sg.len) idx = sg;
    }
    return { x: idx.x + idx.dx * (s - idx.cum), z: idx.z + idx.dz * (s - idx.cum), dx: idx.dx, dz: idx.dz };
  }
}

function buildPeople(world) {
  const { mats, scene, updaters, paths } = world;
  const list = (paths && paths.people) || [];
  const entries = [];
  let total = 0;
  for (const P of list) {
    prepPath(P);
    entries.push(P);
    total += P.count;
  }
  if (!total) return;
  const bodyMat = mats.personBody, headMat = mats.personHead;
  const bodyMesh = new THREE.InstancedMesh(DETAIL_GEOM.personBody, bodyMat, total);
  const headMesh = new THREE.InstancedMesh(DETAIL_GEOM.personHead, headMat, total);
  bodyMesh.name = 'peopleBodies'; headMesh.name = 'peopleHeads';
  bodyMesh.frustumCulled = false; headMesh.frustumCulled = false;
  bodyMesh.castShadow = false; headMesh.castShadow = false;
  bodyMesh.receiveShadow = true; headMesh.receiveShadow = true;
  if (bodyMat.userData.noAO) bodyMesh.userData.noAO = true;
  if (headMat.userData.noAO) headMesh.userData.noAO = true;

  const clothes = [0x2e5159, 0x35586a, 0x9fb5ba, 0xd8a04d, 0xc46a45, 0x7f6a5a, 0x4a7a86, 0xcfd9dc, 0x6c8f97, 0xa8865e];
  const skins = [0xf0c8a2, 0xd9a57c, 0xb87c55, 0xe7b590, 0xc8936a, 0x8d6248];
  const persons = [];
  const rnd = makeRnd(4127);
  let idx = 0;
  for (const P of entries) {
    for (let j = 0; j < P.count; j++) {
      const off = P._D * ((j + rnd() * 0.35) / P.count) + rnd() * 2.0;
      const spd = P.speed * (0.9 + rnd() * 0.2);
      const hgt = 0.9 + rnd() * 0.16;
      const sw = 0.92 + rnd() * 0.18;
      persons.push({ P, off, spd, hgt, sw, ph: rnd() * 6.28, bob: P.bob ?? 0.05 });
      bodyMesh.setColorAt(idx, new THREE.Color(clothes[(idx * 7 + Math.floor(rnd() * 5)) % clothes.length]));
      headMesh.setColorAt(idx, new THREE.Color(skins[Math.floor(rnd() * skins.length)]));
      idx++;
    }
  }
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
  if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
  scene.add(bodyMesh, headMesh);

  const mBody = new THREE.Matrix4(), mHead = new THREE.Matrix4();
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const pos = new THREE.Vector3(), scl = new THREE.Vector3();
  updaters.push((t) => {
    for (let i = 0; i < persons.length; i++) {
      const p = persons[i];
      const P = p.P;
      const D = P._D;
      if (!D) continue;
      let s, dirSign = 1;
      if (P._closed) {
        s = ((p.off + t * p.spd) % D + D) % D;
      } else {
        const raw = ((p.off + t * p.spd) % (2 * D) + 2 * D) % (2 * D);
        if (raw < D) { s = raw; dirSign = 1; } else { s = 2 * D - raw; dirSign = -1; }
      }
      const pt = pointAt(P, s);
      const sx = pt.dx * dirSign, sz = pt.dz * dirSign;
      const yaw = Math.atan2(sx, sz); // capsule's local axes symmetric; face direction along forward
      const surface = P.y || 0;
      const bob = Math.sin(t * 4.2 + p.ph) * p.bob + Math.sin(t * 8.4 + p.ph) * 0.012;
      const sway = Math.sin(t * 4.2 + p.ph) * 0.055;
      pos.set(pt.x, surface + 0.61 * p.hgt + bob, pt.z);
      e.set(0, yaw, sway);
      q.setFromEuler(e);
      scl.set(p.sw, p.hgt, p.sw);
      mBody.compose(pos, q, scl);
      bodyMesh.setMatrixAt(i, mBody);
      pos.set(pt.x, surface + 1.26 * p.hgt + bob, pt.z);
      e.set(0, yaw, sway * 0.6);
      q.setFromEuler(e);
      scl.set(p.sw * 0.96, p.hgt, p.sw * 0.96);
      mHead.compose(pos, q, scl);
      headMesh.setMatrixAt(i, mHead);
    }
    bodyMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
  });
  world.peopleCount = total;
}

export function buildTraffic(world) {
  buildGroundVehicles(world);
  buildSpaceTraffic(world);
  buildPeople(world);
}
