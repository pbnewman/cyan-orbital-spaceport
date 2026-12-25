import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createWireMaterial } from './reveal.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

function triNormal(ax, ay, az, bx, by, bz, cx, cy, cz) {
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

// Chamfered (beveled) box, flat-shaded facets, UVs 0..1 per face. 44 triangles.
export function chamferBox(w, h, d, bevel = 0.16) {
  const a = w / 2, b = h / 2, c = d / 2;
  const t = Math.max(0.001, Math.min(bevel, a * 0.45, b * 0.45, c * 0.45));
  const pos = [], uv = [];

  const pushTri = (pts, ex, ey, ez, uvs) => {
    // pts: 3 [x,y,z]; uvs: 3 [u,v]
    const n = triNormal(...pts[0], ...pts[1], ...pts[2]);
    const flip = (n[0] * ex + n[1] * ey + n[2] * ez) < 0;
    const ord = flip ? [0, 2, 1] : [0, 1, 2];
    for (const i of ord) { pos.push(...pts[i]); uv.push(...uvs[i]); }
  };
  const pushQuad = (pts, ex, ey, ez, uvs) => {
    const n = triNormal(...pts[0], ...pts[1], ...pts[2]);
    const flip = (n[0] * ex + n[1] * ey + n[2] * ez) < 0;
    const ord = flip ? [0, 3, 2, 1] : [0, 1, 2, 3];
    pushTri([pts[ord[0]], pts[ord[1]], pts[ord[2]]], ex, ey, ez, [uvs[ord[0]], uvs[ord[1]], uvs[ord[2]]]);
    pushTri([pts[ord[0]], pts[ord[2]], pts[ord[3]]], ex, ey, ez, [uvs[ord[0]], uvs[ord[2]], uvs[ord[3]]]);
  };

  const U = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const ya = -b + t, yb = b - t, za = -c + t, zb = c - t, xa = -a + t, xb = a - t;

  // six inset faces
  pushQuad([[a, ya, za], [a, ya, zb], [a, yb, zb], [a, yb, za]], 1, 0, 0, U);
  pushQuad([[-a, ya, za], [-a, ya, zb], [-a, yb, zb], [-a, yb, za]], -1, 0, 0, U);
  pushQuad([[xa, b, za], [xa, b, zb], [xb, b, zb], [xb, b, za]], 0, 1, 0, U);
  pushQuad([[xa, -b, za], [xa, -b, zb], [xb, -b, zb], [xb, -b, za]], 0, -1, 0, U);
  pushQuad([[xa, ya, c], [xa, yb, c], [xb, yb, c], [xb, ya, c]], 0, 0, 1, U);
  pushQuad([[xa, ya, -c], [xa, yb, -c], [xb, yb, -c], [xb, ya, -c]], 0, 0, -1, U);

  // twelve edge chamfers
  const SU = [[0.2, 0], [0.8, 0], [0.8, 1], [0.2, 1]];
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    pushQuad([[xa, sy * b, sz * zb], [xb, sy * b, sz * zb], [xb, sy * yb, sz * c], [xa, sy * yb, sz * c]], 0, sy, sz, SU);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    pushQuad([[sx * a, ya, sz * zb], [sx * a, yb, sz * zb], [sx * xb, yb, sz * c], [sx * xb, ya, sz * c]], sx, 0, sz, SU);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    pushQuad([[sx * a, sy * yb, za], [sx * a, sy * yb, zb], [sx * xb, sy * b, zb], [sx * xb, sy * b, za]], sx, sy, 0, SU);
  }

  // eight corner chamfers
  const CU = [[0, 0], [1, 0], [0.5, 1]];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    pushTri(
      [[sx * a, sy * yb, sz * zb], [sx * xb, sy * b, sz * zb], [sx * xb, sy * yb, sz * c]],
      sx, sy, sz, CU
    );
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Triangular prism (fins, brackets, wedge skirts): cross-section in XY, extruded along Z.
export function wedgeGeom(w, h, d) {
  const pos = [], uv = [];
  const a = w / 2, c = d / 2;
  const P = [[-a, 0, -c], [a, 0, -c], [0, h, -c], [-a, 0, c], [a, 0, c], [0, h, c]];
  const push = (i0, i1, i2, n, u) => {
    const pts = [P[i0], P[i1], P[i2]];
    const nn = triNormal(...pts[0], ...pts[1], ...pts[2]);
    const flip = (nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2]) < 0;
    const ord = flip ? [0, 2, 1] : [0, 1, 2];
    const uv3 = [[0, 0], [1, 0], [0.5, 1]];
    for (const i of ord) { pos.push(...pts[i]); uv.push(...uv3[i]); }
  };
  push(0, 1, 2, [0, 0, -1], 0);
  push(3, 4, 5, [0, 0, 1], 0);
  push(0, 1, 4, [0, -1, 0], 0); push(0, 4, 3, [0, -1, 0], 0);
  push(1, 2, 5, [0.88, 0.47, 0], 0); push(1, 5, 4, [0.88, 0.47, 0], 0);
  push(2, 0, 3, [-0.88, 0.47, 0], 0); push(2, 3, 5, [-0.88, 0.47, 0], 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function boxGeom(w, h, d) { return chamferBox(w, h, d, 0.001); }
export function planeGeom(w, h) { return new THREE.PlaneGeometry(w, h); }

function prep(geom) {
  let g = geom.index ? geom.toNonIndexed() : geom.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  if (!g.getAttribute('uv')) {
    const n = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  g.clearGroups();
  return g;
}

function mergePrepped(list) {
  if (list.length === 1) return list[0];
  const merged = mergeGeometries(list, false);
  if (!merged) {
    console.warn('mergeGeometries failed for a bucket');
    const g = list[0];
    return g;
  }
  return merged;
}

export function mergeGeoms(geoms) {
  return mergePrepped(geoms.map(prep));
}

// Rotation matrix whose local +X axis aligns with `dir`, local +Y stays near `up`.
export function basisX(dir, up = UP) {
  const x = dir.clone().normalize();
  let z = new THREE.Vector3().crossVectors(x, up);
  if (z.lengthSq() < 1e-6) z = new THREE.Vector3().crossVectors(x, new THREE.Vector3(0, 0, 1));
  if (z.lengthSq() < 1e-6) z = new THREE.Vector3().crossVectors(x, new THREE.Vector3(1, 0, 0));
  z.normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z);
}

export function segmentMatrix(p0, p1) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  const m = basisX(dir);
  m.setPosition(mid);
  return { matrix: m, length: len };
}

// Open lattice truss along local X. Chords at 4 corners, diagonals on side/top faces.
export function trussGeom(length, width, height, bays = 3, opts = {}) {
  const chord = opts.chord ?? 0.28;
  const brace = opts.brace ?? 0.13;
  const parts = [];
  const hw = width / 2 - chord / 2, hh = height / 2 - chord / 2;
  _m.makeTranslation(0, hh, hw); parts.push(prep(chamferBox(length, chord, chord, 0.03).applyMatrix4(_m)));
  _m.makeTranslation(0, hh, -hw); parts.push(prep(chamferBox(length, chord, chord, 0.03).applyMatrix4(_m)));
  _m.makeTranslation(0, -hh, hw); parts.push(prep(chamferBox(length, chord, chord, 0.03).applyMatrix4(_m)));
  _m.makeTranslation(0, -hh, -hw); parts.push(prep(chamferBox(length, chord, chord, 0.03).applyMatrix4(_m)));
  const bay = length / bays;
  for (let b = 0; b <= bays; b++) {
    const x = -length / 2 + b * bay;
    for (const z of [hw, -hw]) {
      _m.makeTranslation(x, 0, z); parts.push(prep(chamferBox(brace * 1.2, height - chord, brace, 0.02).applyMatrix4(_m)));
    }
    if (b > 0) {
      _m.makeTranslation(x, hh, 0); parts.push(prep(chamferBox(brace * 1.2, brace, width - chord, 0.02).applyMatrix4(_m)));
      _m.makeTranslation(x, -hh, 0); parts.push(prep(chamferBox(brace * 1.2, brace, width - chord, 0.02).applyMatrix4(_m)));
    }
  }
  const diagV = Math.hypot(bay, height - chord * 2);
  for (let b = 0; b < bays; b++) {
    const x = -length / 2 + (b + 0.5) * bay;
    const ang = Math.atan2(height - chord * 2, bay);
    const sgn = b % 2 === 0 ? 1 : -1;
    for (const z of [hw, -hw]) {
      _m.makeRotationZ(ang * sgn); _m.setPosition(x, 0, z);
      parts.push(prep(chamferBox(diagV, brace, brace, 0.03).applyMatrix4(_m)));
    }
    for (const y of [hh, -hh]) {
      const angY = Math.atan2(width - chord * 2, bay) * sgn;
      _m.makeRotationY(angY); _m.setPosition(x, y, 0);
      parts.push(prep(chamferBox(diagV, brace, brace, 0.03).applyMatrix4(_m)));
    }
  }
  return mergePrepped(parts);
}

// Ring of chamfered steel segments in local XZ plane.
export function ringGeom(R, radialW = 1.2, heightY = 1.6, segments = 48, gap = 0.04) {
  const parts = [];
  const len = (2 * Math.PI * R / segments) - gap;
  for (let i = 0; i < segments; i++) {
    const a = (i + 0.5) * 2 * Math.PI / segments;
    const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const m = basisX(tangent);
    m.setPosition(R * Math.cos(a), 0, R * Math.sin(a));
    parts.push(prep(chamferBox(len, heightY, radialW, Math.min(0.12, radialW * 0.25)).applyMatrix4(m)));
  }
  return mergePrepped(parts);
}

// Pipe run with flange collars along a Catmull-Rom path.
export function pipeGeom(points, radius = 0.32, opts = {}) {
  const { tubularSegments = 24, radialSegments = 10, flangeEvery = 3.2, flangeScale = 1.65 } = opts;
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.25);
  const g = prep(new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false));
  const parts = [g];
  const L = curve.getLength();
  const count = Math.max(2, Math.floor(L / flangeEvery));
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    const fl = chamferBox(0.14, radius * flangeScale, radius * flangeScale, 0.04);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize()));
    m.setPosition(p);
    parts.push(prep(fl.applyMatrix4(m)));
  }
  return mergePrepped(parts);
}

// ---------------------------------------------------------------------------
// Reusable hard-surface detail helpers (all add through StaticBuilder)
// ---------------------------------------------------------------------------

export function addLouver(b, region, mats, x, y, z, w, h, d, ry = 0, opts = {}) {
  const frameMat = opts.frame ?? 'steelDark';
  const slatMat = opts.slat ?? 'steel';
  const worldRot = new THREE.Matrix4().makeRotationY(ry);
  worldRot.setPosition(x, y, z);
  const place = (geom, mat, lx, ly, lz, rx = 0) => {
    const g = geom.clone();
    _m.makeRotationX(rx);
    _m.setPosition(lx, ly, lz);
    g.applyMatrix4(_m);
    g.applyMatrix4(worldRot);
    b.addPrepped(prep(g), mat, region);
  };
  place(chamferBox(w, h, d, Math.min(0.1, h * 0.08)), frameMat, 0, 0, 0);
  place(chamferBox(w - 0.34, h - 0.34, 0.1, 0.02), 'keelDark', 0, 0, d * 0.40);
  const n = Math.max(4, Math.round(h / 0.42));
  const gap = h / n;
  for (let i = 0; i < n; i++) {
    const sy = -h / 2 + (i + 0.5) * gap;
    const slat = chamferBox(w - 0.22, gap * 0.48, d * 0.42, 0.022);
    place(slat, slatMat, 0, sy, d * 0.48, THREE.MathUtils.degToRad(-33));
  }
}

export function addBracket(b, region, matName, x, y, z, w = 1.4, h = 1.2, d = 0.3, ry = 0, rz = 0) {
  const g = prep(wedgeGeom(w, h, d));
  _m.makeRotationZ(rz); const m2 = new THREE.Matrix4().makeRotationY(ry); _m.premultiply(m2);
  _m.setPosition(x, y, z);
  g.applyMatrix4(_m);
  b.addPrepped(g, matName, region);
}

// ---------------------------------------------------------------------------
// Static merge builder (groups by region + material)
// ---------------------------------------------------------------------------

export class StaticBuilder {
  constructor(mats) {
    this.mats = mats;
    this.buckets = new Map();
    this.extra = new Map();
    this.preppedCount = 0;
    this.tris = 0;
  }

  _push(region, matName, prepped) {
    const key = `${region}|${matName}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { region, matName, list: [] };
      this.buckets.set(key, bucket);
    }
    bucket.list.push(prepped);
    const pos = prepped.getAttribute('position');
    this.tris += pos.count / 3;
    this.preppedCount++;
  }

  addPrepped(preppedGeo, matName, region) {
    if (!this.mats[matName] && !this.extra.has(matName)) { console.warn('unknown material', matName); return; }
    this._push(region, matName, preppedGeo);
  }

  // add any geometry with transform (center-based position)
  add(region, matName, geom, x = 0, y = 0, z = 0, opts = {}) {
    const { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, matrix = null, bevelApplied = false } = opts;
    let g = geom.index ? geom.toNonIndexed() : geom.clone();
    if (!bevelApplied) {
      // strip extras, keep uv/normal
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
      }
      if (!g.getAttribute('uv')) {
        const n = g.getAttribute('position').count;
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
      }
    }
    g.clearGroups();
    if (matrix) g.applyMatrix4(matrix);
    else {
      _m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
      _m.scale(_s.set(sx, sy, sz));
      _m.setPosition(x, y, z);
      g.applyMatrix4(_m);
    }
    this.addPrepped(g, matName, region);
  }

  addBox(region, matName, w, h, d, x, y, z, opts = {}) {
    const bevel = opts.bevel ?? Math.min(0.24, Math.min(w, h, d) * 0.16);
    this.add(region, matName, chamferBox(w, h, d, bevel), x, y, z, opts);
  }

  addCyl(region, matName, rt, rb, h, seg, x, y, z, opts = {}) {
    this.add(region, matName, new THREE.CylinderGeometry(rt, rb, h, seg, 1, opts.open ?? false), x, y, z, opts);
  }

  addTruss(region, matName, p0, p1, width, height, bays, opts = {}) {
    const { matrix, length } = segmentMatrix(p0, p1);
    const g = trussGeom(length, width, height, bays, opts);
    this.add(region, matName, g, 0, 0, 0, { matrix, bevelApplied: true });
  }

  addPipe(region, matName, points, radius, opts = {}) {
    const g = pipeGeom(points, radius, opts);
    this._push(region, matName, g);
  }

  addLabel(region, text, opts, w, h, x, y, z, rotOpts = {}) {
    const mat = this.mats.label(text, opts);
    this.extra.set(mat.name, mat);
    this.add(region, mat.name, new THREE.PlaneGeometry(w, h), x, y, z, { ...rotOpts, bevelApplied: false });
  }

  addHolo(region, title, rows, accent, w, h, x, y, z, rotOpts = {}, opts = {}) {
    const mat = this.mats.holo(title, rows, accent);
    this.extra.set(mat.name, mat);
    this.add(region, mat.name, new THREE.PlaneGeometry(w, h), x, y, z, { ...rotOpts, bevelApplied: false });
  }

  finalize(scene, wireMaterial, opts = {}) {
    const { edgeThreshold = 28, skipWire = ['glass', 'glassFrost', 'glassDark', 'glassCockpit', 'wireGlass'] } = opts;
    const meshes = [];
    const skip = new Set(skipWire);
    const edgeChunks = [];
    let edgeTotal = 0;
    for (const bucket of this.buckets.values()) {
      const mat = this.extra.get(bucket.matName) || this.mats[bucket.matName];
      if (!mat) continue;
      const merged = mergePrepped(bucket.list);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `${bucket.region}:${bucket.matName}`;
      mesh.userData.region = bucket.region;
      mesh.userData.noAO = !!mat.userData.noAO || mat.transparent === true || mat.userData.wire === false;
      const orbRegion = bucket.region === 'orbN' || bucket.region === 'orbS' || bucket.region === 'orbFar';
      mesh.castShadow = !mat.userData.noShadow && !orbRegion;
      mesh.receiveShadow = !mat.userData.noShadow && !orbRegion;
      scene.add(mesh);
      meshes.push(mesh);

      const wantWire = mat.userData.wire !== false && !skip.has(bucket.matName);
      if (wantWire) {
        const edges = new THREE.EdgesGeometry(merged, edgeThreshold);
        const ep = edges.getAttribute('position');
        if (ep && ep.count > 0) {
          const arr = ep.array.slice(0, ep.count * 3);
          edgeChunks.push(arr);
          edgeTotal += arr.length;
        }
        edges.dispose();
      }
    }
    const wireLines = [];
    // Merge every region+material wireframe into ONE LineSegments draw call.
    if (edgeTotal > 0 && wireMaterial) {
      const mergedArr = new Float32Array(edgeTotal);
      let off = 0;
      for (const chunk of edgeChunks) { mergedArr.set(chunk, off); off += chunk.length; }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.BufferAttribute(mergedArr, 3));
      wg.computeBoundingSphere();
      const lines = new THREE.LineSegments(wg, wireMaterial);
      lines.name = 'wireOverlayAll';
      lines.frustumCulled = false;
      lines.renderOrder = 5;
      lines.userData.noAO = true;
      scene.add(lines);
      wireLines.push(lines);
    }
    this.wireSegmentCount = edgeTotal / 6;
    return { meshes, wireLines };
  }
}

// ---------------------------------------------------------------------------
// Instanced repeated elements (windows, rail posts, bolts, containers, nodes)
// ---------------------------------------------------------------------------

export class Instancer {
  constructor() {
    this.groups = new Map();
  }

  add(name, geom, matName, matrix, color = null) {
    let g = this.groups.get(name);
    if (!g) {
      g = { geom, matName, matrices: [], colors: [], hasColor: false };
      this.groups.set(name, g);
    }
    g.matrices.push(matrix.clone());
    if (color !== null) { g.hasColor = true; g.colors.push(color.clone()); }
    else g.colors.push(null);
  }

  addAt(name, geom, matName, x, y, z, opts = {}) {
    const { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, color = null } = opts;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ')), _s.set(sx, sy, sz));
    this.add(name, geom, matName, _m, color);
  }

  addSegment(name, geom, matName, p0, p1) {
    const { matrix } = segmentMatrix(p0, p1);
    this.add(name, geom, matName, matrix);
  }

  finalize(scene, mats) {
    const out = [];
    for (const [name, g] of this.groups) {
      const mat = mats[g.matName];
      if (!mat) { console.warn('instancer unknown material', g.matName); continue; }
      const im = new THREE.InstancedMesh(g.geom, mat, g.matrices.length);
      im.name = name;
      for (let i = 0; i < g.matrices.length; i++) {
        im.setMatrixAt(i, g.matrices[i]);
        if (g.hasColor && g.colors[i]) im.setColorAt(i, g.colors[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = false; // small repeated detail; AO supplies grounding
      im.receiveShadow = true;
      im.userData.noAO = !!mat.userData.noAO;
      scene.add(im);
      out.push(im);
    }
    return out;
  }
}

function travelerBodyGeom() {
  const gs = [];
  const put = (w, h, d, bevel, x, y, z, rz = 0, ry = 0) => {
    const g = chamferBox(w, h, d, bevel);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz));
    m.setPosition(x, y, z);
    g.applyMatrix4(m);
    gs.push(g);
  };
  put(0.40, 0.66, 0.27, 0.11, 0, 0.25, 0);            // torso
  put(0.15, 0.60, 0.16, 0.05, -0.12, -0.31, 0);      // leg
  put(0.15, 0.60, 0.16, 0.05, 0.12, -0.31, 0);       // leg
  put(0.11, 0.46, 0.11, 0.04, -0.27, 0.14, 0, 0.16); // arm
  put(0.11, 0.46, 0.11, 0.04, 0.27, 0.14, 0, -0.16); // arm
  put(0.14, 0.10, 0.20, 0.03, -0.12, -0.60, 0.05);   // foot
  put(0.14, 0.10, 0.20, 0.03, 0.12, -0.60, 0.05);    // foot
  put(0.36, 0.16, 0.16, 0.05, 0, 0.59, 0);           // shoulders/collar
  return mergeGeoms(gs);
}

// small shared detail geometries used by instancers
export const DETAIL_GEOM = {
  window: new THREE.PlaneGeometry(1, 1),
  railPost: chamferBox(0.16, 1.3, 0.16, 0.025),
  railGlow: boxGeom(0.28, 0.14, 0.28),
  bolt: chamferBox(0.22, 0.14, 0.22, 0.045),
  container: chamferBox(6.0, 2.6, 2.45, 0.12),
  node: new THREE.SphereGeometry(0.42, 10, 8),
  lamp: new THREE.SphereGeometry(0.3, 8, 6),
  personBody: travelerBodyGeom(),
  personHead: new THREE.SphereGeometry(0.20, 10, 8),
  foliage: new THREE.IcosahedronGeometry(1, 1),
  trunk: new THREE.CylinderGeometry(0.16, 0.24, 1, 7),
  padLight: chamferBox(0.55, 0.16, 0.55, 0.04),
  bench: chamferBox(2.4, 0.14, 0.75, 0.05),
  stool: new THREE.CylinderGeometry(0.24, 0.28, 0.62, 10),
};