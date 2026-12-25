import * as THREE from 'three';
import { chamferBox, wedgeGeom, trussGeom, ringGeom, pipeGeom, mergeGeoms, segmentMatrix, DETAIL_GEOM, addLouver, addBracket } from './hardSurface.js';
import { PALETTE } from './materials.js';

const TILE = 40;

export function chamferPoly(cx, cz, w, d, ch) {
  const hx = w / 2, hz = d / 2;
  const pts = [
    [cx - hx + ch, cz - hz], [cx + hx - ch, cz - hz], [cx + hx, cz - hz + ch], [cx + hx, cz + hz - ch],
    [cx + hx - ch, cz + hz], [cx - hx + ch, cz + hz], [cx - hx, cz + hz - ch], [cx - hx, cz - hz + ch],
  ];
  return pts.map(([x, z]) => ({ x, z }));
}

export function horizontalPolygon(points, y, tile = TILE) {
  const shape = new THREE.Shape();
  points.forEach((p, i) => {
    const sx = p.x, sy = -p.z;
    if (i === 0) shape.moveTo(sx, sy); else shape.lineTo(sx, sy);
  });
  shape.closePath();
  const g = new THREE.ShapeGeometry(shape, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / tile, pos.getZ(i) / tile);
  }
  uv.needsUpdate = true;
  return g;
}

function edgeOutward(p0, p1, cx, cz) {
  const mx = (p0.x + p1.x) / 2, mz = (p0.z + p1.z) / 2;
  const dx = p1.x - p0.x, dz = p1.z - p0.z;
  const L = Math.hypot(dx, dz);
  const nx = dz / L, nz = -dx / L;
  const sign = ((mx - cx) * nx + (mz - cz) * nz) >= 0 ? 1 : -1;
  return { nx: nx * sign, nz: nz * sign, L, mx, mz, tx: dx / L, tz: dz / L };
}

// Adds under-deck slab skirts, truss keel rim, cyan rail strip, posts and pipes.
function addKeel(world, region, poly, cx, cz, opts = {}) {
  const { b, mats } = world;
  const rimY = opts.rimY ?? -8.2;
  const slabHalf = 1.25;
  let idx = 0;
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
    const e = edgeOutward(p0, p1, cx, cz);
    const midX = e.mx + e.nx * (slabHalf - 0.7), midZ = e.mz + e.nz * (slabHalf - 0.7);
    // slab edge skirt (top at 0)
    b.add(region, 'deckDark', chamferBox(e.L - 0.2, 2.7, 2.6, 0.16), midX, -1.45, midZ, { ry: Math.atan2(-e.tz, e.tx) });
    // keel rim truss slightly outside footprint
    const kx = e.mx + e.nx * 1.45, kz = e.mz + e.nz * 1.45;
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(-e.tz, e.tx));
    m.setPosition(kx, rimY, kz);
    b.addPrepped(mergeGeoms([chamferBox(e.L + 0.1, 1.9, 3.1, 0.22)]).applyMatrix4(m), 'truss', region);
    // glowing cyan strip on keel rim top edge
    const m2 = new THREE.Matrix4().makeRotationY(Math.atan2(-e.tz, e.tx));
    m2.setPosition(e.mx + e.nx * 2.1, rimY + 0.98, e.mz + e.nz * 2.1);
    b.addPrepped(mergeGeoms([chamferBox(e.L - 0.3, 0.16, 0.38, 0.04)]).applyMatrix4(m2), 'neonCyanSoft', region);
    // deck top perimeter cyan strip (inset)
    const m3 = new THREE.Matrix4().makeRotationY(Math.atan2(-e.tz, e.tx));
    m3.setPosition(e.mx - e.nx * 1.4, 0.075, e.mz - e.nz * 1.4);
    b.addPrepped(mergeGeoms([chamferBox(e.L - 0.9, 0.12, 0.28, 0.03)]).applyMatrix4(m3), 'neonCyanSoft', region);

    // keel suspension posts + X brace to slab every ~13 units
    const count = Math.max(1, Math.floor(e.L / 13));
    for (let k = 1; k < count; k++) {
      const f = k / count;
      const alongX = p0.x + (p1.x - p0.x) * f;
      const alongZ = p0.z + (p1.z - p0.z) * f;
      const yTopPost = -2.65, yBotPost = rimY + 0.55;
      b.addBox(region, 'truss', 0.5, yTopPost - yBotPost, 0.5, alongX, (yTopPost + yBotPost) / 2, alongZ, { bevel: 0.08 });
      if (k % 2 === 0) {
        const topX = alongX + e.nx * -1.1, topZ = alongZ + e.nz * -1.1;
        const botX = alongX + e.nx * 1.0, botZ = alongZ + e.nz * 1.0;
        b.addTruss(region, 'trussLight', new THREE.Vector3(topX, -2.6, topZ), new THREE.Vector3(botX, rimY + 0.8, botZ), 0.35, 0.35, 2, { chord: 0.1, brace: 0.06 });
      }
    }
    idx++;
  }
  // hanging engineering machinery under the deck (pipes, tanks, conduit bundles)
  if (opts.engineering) {
    const inner = poly.map(p => ({ x: p.x + (p.x - cx) * -0.06, z: p.z + (p.z - cz) * -0.06 }));
    // conduit ring
    for (let i = 0; i < inner.length; i++) {
      const p0 = inner[i], p1 = inner[(i + 1) % inner.length];
      const pts = [new THREE.Vector3(p0.x, rimY - 1.2, p0.z), new THREE.Vector3((p0.x + p1.x) / 2, rimY - 1.5, (p0.z + p1.z) / 2), new THREE.Vector3(p1.x, rimY - 1.2, p1.z)];
      b.addPipe(region, 'steelDark', pts, 0.26, { tubularSegments: 8, radialSegments: 8, flangeEvery: 6 });
      b.addPipe(region, 'trussLight', pts.map(v => new THREE.Vector3(v.x + 0.8, v.y - 0.55, v.z + 0.5)), 0.16, { tubularSegments: 8, radialSegments: 6, flangeEvery: 8 });
    }
    // keel spine under main deck
    b.addBox(region, 'keelDark', 118, 2.8, 16, 0, rimY - 2.0, 0, { bevel: 0.5 });
    b.addBox(region, 'truss', 150, 2.0, 20, 0, rimY - 0.2, 43, { bevel: 0.5 });
    b.addBox(region, 'truss', 150, 2.0, 20, 0, rimY - 0.2, -43, { bevel: 0.5 });
    // cylindrical tanks slung under keel sides
    for (const z of [-46, 46]) {
      for (let i = 0; i < 5; i++) {
        const x = -54 + i * 27;
        b.add(region, 'ceramicBlue', new THREE.CylinderGeometry(2.2, 2.2, 8, 16), x, rimY - 4.2, z, { rz: Math.PI / 2, ry: 0, bevelApplied: false });
        b.add(region, 'steelDark', ringGeom(2.25, 0.6, 0.6, 16), x, rimY - 4.2, z, { rz: Math.PI / 2 });
      }
    }
    // amber service lamps under keel rim
    for (const [x, z] of [[-58, 38], [58, -38], [-20, -38], [22, 38], [-70, -22], [70, 22]]) {
      b.addBox(region, 'amberEmissive', 1.5, 0.5, 1.5, x, rimY - 3.2, z, { bevel: 0.12 });
      b.addBox(region, 'steelDark', 2.0, 0.4, 2.0, x, rimY - 3.55, z, { bevel: 0.1 });
    }
    // maintenance gantry frame under plaza
    const gantry = trussGeom(44, 10, 7, 5, { chord: 0.35, brace: 0.16 });
    const gm = new THREE.Matrix4().makeTranslation(0, rimY - 3.6, 0);
    b.addPrepped(mergeGeoms([gantry]).applyMatrix4(gm), 'trussLight', region);
    b.addPipe(region, 'neonCyanSoft', [new THREE.Vector3(-20, rimY - 6.6, 0), new THREE.Vector3(0, rimY - 7.0, 0), new THREE.Vector3(20, rimY - 6.6, 0)], 0.22, { tubularSegments: 16, radialSegments: 8, flangeEvery: 4 });
  }
}

export function addPlatform(world, spec) {
  const { b } = world;
  const poly = chamferPoly(spec.cx, spec.cz, spec.w, spec.d, spec.ch);
  const top = horizontalPolygon(poly, spec.y ?? 0, spec.tile ?? TILE);
  b.add(spec.region, spec.mat ?? 'deck', top, 0, 0, 0, { bevelApplied: true });
  addKeel(world, spec.region, poly, spec.cx, spec.cz, { rimY: spec.rimY ?? -8.2, engineering: !!spec.engineering });
  return poly;
}

// Railing with instanced posts + merged rails along a segment.
function addRailing(world, region, p0, p1, spacing = 2.6, opts = {}) {
  const { b, inst, mats } = world;
  const { baseY = 0, height = 1.25, postMat = 'whiteTrim', railMat = 'steel', railY = baseY + height } = opts;
  const dx = p1.x - p0.x, dz = p1.z - p0.z;
  const L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(L / spacing));
  const ang = Math.atan2(-dz, dx);
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x = p0.x + dx * f, z = p0.z + dz * f;
    inst.addAt('railPost', DETAIL_GEOM.railPost, postMat, x, baseY + height / 2, z);
  }
  // top + mid rails
  const m = new THREE.Matrix4().makeRotationY(ang);
  m.setPosition((p0.x + p1.x) / 2, railY, (p0.z + p1.z) / 2);
  b.add(region, railMat, chamferBox(L, 0.14, 0.18, 0.03), 0, 0, 0, { matrix: m });
  m.setPosition((p0.x + p1.x) / 2, baseY + height * 0.48, (p0.z + p1.z) / 2);
  b.add(region, railMat, chamferBox(L, 0.09, 0.1, 0.03), 0, 0, 0, { matrix: m });
  // cyan cap on posts occasionally (every 3rd)
  for (let i = 0; i <= n; i += 3) {
    const f = i / n;
    inst.addAt('railCap', DETAIL_GEOM.railGlow, 'neonCyanSoft',
      p0.x + dx * f, baseY + height + 0.08, p0.z + dz * f);
  }
}

function addTree(world, x, y, z, s = 1, region = 'deck', color = 0xffffff) {
  const { inst } = world;
  const col = new THREE.Color(color);
  // trunk
  const tm = new THREE.Matrix4().compose(new THREE.Vector3(x, y + 1.6 * s, z), new THREE.Quaternion(), new THREE.Vector3(0.55 * s, 3.2 * s, 0.55 * s));
  inst.add('treeTrunk', DETAIL_GEOM.trunk, 'trunk', tm);
  // canopy clusters
  const offsets = [[0, 4.2, 0, 1.25], [0.8, 3.6, 0.3, 0.85], [-0.7, 3.8, -0.4, 0.9], [0.2, 4.9, -0.2, 0.75]];
  offsets.forEach(([ox, oy, oz, r], i) => {
    const mm = new THREE.Matrix4().compose(
      new THREE.Vector3(x + ox * s, y + oy * s, z + oz * s),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 0.4, i * 1.1, 0.2 * i)),
      new THREE.Vector3(1.4 * r * s, 1.15 * r * s, 1.4 * r * s)
    );
    inst.add('treeLeaf', DETAIL_GEOM.foliage, 'leaf', mm, col);
  });
}

function placeParts(b, region, worldMat, parts) {
  for (const [mat, geom, lx, ly, lz, rx = 0, ry = 0, rz = 0] of parts) {
    const lm = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    lm.setPosition(lx, ly, lz);
    b.add(region, mat, geom, 0, 0, 0, { matrix: new THREE.Matrix4().multiplyMatrices(worldMat, lm), bevelApplied: false });
  }
}

// Small static service vehicles, fuel bowsers and cargo tugs.
function addStaticVehicle(world, x, z, ry, kind = 'tug', region = 'deck') {
  const { b } = world;
  const wm = new THREE.Matrix4().makeRotationY(ry); wm.setPosition(x, 0, z);
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
  const parts = [];
  if (kind === 'tug') {
    parts.push(['ceramicBright', chamferBox(3.6, 0.9, 1.9, 0.18), 0, 0.98, 0]);
    parts.push(['amberPaint', chamferBox(1.3, 1.05, 1.55, 0.16), 1.15, 1.5, 0]);
    parts.push(['glassCockpit', chamferBox(0.85, 0.5, 1.25, 0.08), 1.28, 1.75, 0]);
    parts.push(['yellowPaint', chamferBox(1.6, 0.8, 1.7, 0.12), -1.1, 1.55, 0]);
    parts.push(['neonCyanSoft', chamferBox(0.8, 0.12, 0.35, 0.03), -1.1, 1.98, -0.65]);
    parts.push(['vermilionEmissive', chamferBox(0.28, 0.18, 0.28, 0.04), 0.6, 2.12, 0]);
  } else if (kind === 'bowser') {
    parts.push(['ceramic', chamferBox(5.2, 0.8, 2.2, 0.16), 0, 0.9, 0]);
    parts.push(['amberPaint', chamferBox(1.4, 1.25, 1.75, 0.16), 2.1, 1.55, 0]);
    parts.push(['glassCockpit', chamferBox(0.8, 0.5, 1.35, 0.08), 2.24, 1.85, 0]);
    parts.push(['ceramicBlue', new THREE.CylinderGeometry(0.85, 0.85, 3.0, 14), -1.2, 1.55, 0, 0, Math.PI / 2, 0]);
    parts.push(['steelDark', chamferBox(3.2, 0.25, 1.9, 0.1), -1.2, 2.32, 0]);
    parts.push(['neonCyanSoft', chamferBox(2.4, 0.1, 0.28, 0.02), -1.2, 2.48, 0]);
  } else {
    parts.push(['ceramicBlue', chamferBox(4.2, 0.7, 2.0, 0.14), 0, 0.85, 0]);
    parts.push(['vermilionPaint', chamferBox(1.2, 1.0, 1.6, 0.14), 1.5, 1.4, 0]);
    parts.push(['yellowPaint', chamferBox(2.2, 0.5, 1.8, 0.1), -0.6, 1.25, 0]);
    parts.push(['amberEmissive', chamferBox(0.26, 0.16, 0.26, 0.04), 1.5, 1.98, 0]);
  }
  placeParts(b, region, wm, parts);
  for (const [wx, wz] of [[1.25, 1.1], [1.25, -1.1], [-1.25, 1.1], [-1.25, -1.1]]) {
    const lm = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    lm.setPosition(wx, 0.44, wz);
    b.add(region, 'steelDark', wheel, 0, 0, 0, { matrix: new THREE.Matrix4().multiplyMatrices(wm, lm), bevelApplied: false });
  }
}

// Skybridge: elevated steel truss walkway between two platform edge points at ground y.
export function addSkybridge(world, region, p0g, p1g, width = 8, opts = {}) {
  const { b, inst } = world;
  const deckY = opts.deckY ?? 6.0;
  const p0 = new THREE.Vector3(p0g.x, deckY, p0g.z);
  const p1 = new THREE.Vector3(p1g.x, deckY, p1g.z);
  const { matrix: m, length: L } = segmentMatrix(p0, p1);
  const dirAng = Math.atan2(-(p1g.z - p0g.z), p1g.x - p0g.x);
  // deck slab
  b.add(region, 'ceramic', chamferBox(L, 0.45, width, 0.14), 0, 0, 0, { matrix: m });
  // walkway warm center strip + cyan edge strips
  const sub = (geom, mat, ly, lz) => {
    const mm = new THREE.Matrix4().makeTranslation(0, ly, lz);
    b.add(region, mat, geom, 0, 0, 0, { matrix: new THREE.Matrix4().multiplyMatrices(m, mm), bevelApplied: false });
  };
  sub(chamferBox(L - 1.2, 0.08, width * 0.52, 0.03), 'deckDark', 0.25, 0);
  sub(chamferBox(L - 0.8, 0.1, 0.28, 0.02), 'neonCyanSoft', 0.28, width / 2 - 0.35);
  sub(chamferBox(L - 0.8, 0.1, 0.28, 0.02), 'neonCyanSoft', 0.28, -width / 2 + 0.35);
  sub(chamferBox(L - 2.0, 0.07, 0.22, 0.02), 'amberPaint', 0.3, 0);
  // under-deck truss girder spanning the gap
  const tg = trussGeom(L, width - 0.5, 2.6, Math.max(2, Math.round(L / 5)), { chord: 0.3, brace: 0.13 });
  const tm = new THREE.Matrix4().makeTranslation(0, -1.65, 0);
  b.add(region, 'truss', tg, 0, 0, 0, { matrix: new THREE.Matrix4().multiplyMatrices(m, tm), bevelApplied: true });
  // railings both sides
  const q0 = new THREE.Vector3(p0g.x, deckY, p0g.z);
  const q1 = new THREE.Vector3(p1g.x, deckY, p1g.z);
  const offL = new THREE.Vector3((p1g.z - p0g.z) / L, 0, -(p1g.x - p0g.x) / L).multiplyScalar((width / 2 - 0.18));
  const a = q0.clone().add(offL), c = q1.clone().add(offL);
  addRailing(world, region, a, c, 2.5, { baseY: deckY + 0.25, height: 1.25, railMat: 'trussLight' });
  const b0 = q0.clone().sub(offL), d0 = q1.clone().sub(offL);
  addRailing(world, region, b0, d0, 2.5, { baseY: deckY + 0.25, height: 1.25, railMat: 'trussLight' });
  // support piers in the gap
  const piers = opts.piers ?? 2;
  for (let i = 1; i <= piers; i++) {
    const f = i / (piers + 1);
    const px = p0g.x + (p1g.x - p0g.x) * f, pz = p0g.z + (p1g.z - p0g.z) * f;
    const ptop = new THREE.Vector3(px, deckY - 2.6, pz), pbot = new THREE.Vector3(px, -7.6, pz);
    b.addTruss(region, 'truss', ptop, pbot, width * 0.62, 3.6, 4, { chord: 0.34, brace: 0.14 });
    b.addBox(region, 'keelDark', width * 0.85, 1.0, width * 0.85, px, -8.3, pz, { bevel: 0.2 });
  }
  // landing stairs at both ends (down to platform y=0)
  for (const [gx, gz, dir] of [[p0g.x, p0g.z, -1], [p1g.x, p1g.z, 1]]) {
    const sign = dir;
    const stepDir = new THREE.Vector3(Math.cos(dirAng) * sign, 0, Math.sin(dirAng) * sign);
    for (let s = 0; s < 6; s++) {
      const y = deckY - (s + 0.5) * 0.85;
      const px = gx + stepDir.x * (width * 0.62 + s * 1.15);
      const pz = gz + stepDir.z * (width * 0.62 + s * 1.15);
      b.addBox(region, 'ceramic', 1.2, 0.5, width * 0.86, px, y, pz, { ry: dirAng + Math.PI / 2, bevel: 0.12 });
      b.addBox(region, 'neonCyanSoft', 0.5, 0.06, width * 0.4, px, y + 0.3, pz, { ry: dirAng + Math.PI / 2, bevel: 0.02 });
    }
    // stair portal
    b.addBox(region, 'trussLight', width * 0.9, 3.2, 0.7, gx + stepDir.x * -1.0, deckY - 0.8, gz + stepDir.z * -1.0, { ry: dirAng + Math.PI / 2, bevel: 0.14 });
  }
  // warm guide lamps on bridge
  const lampCount = Math.max(2, Math.round(L / 12));
  for (let i = 1; i <= lampCount; i++) {
    const f = i / (lampCount + 1);
    const px = p0g.x + (p1g.x - p0g.x) * f, pz = p0g.z + (p1g.z - p0g.z) * f;
    b.addBox(region, 'trussLight', 0.3, 2.3, 0.3, px + offL.x * 0.7, deckY + 1.5, pz + offL.z * 0.7, { bevel: 0.06 });
    inst.addAt('bridgeLamp', DETAIL_GEOM.lamp, 'warmLight', px + offL.x * 0.7, deckY + 2.65, pz + offL.z * 0.7);
  }
}

export function buildDeck(world) {
  const { b, inst, mats, scene } = world;

  // ------------------------------------------------------------------ platforms
  const mainSpec = { cx: 0, cz: 0, w: 170, d: 130, ch: 24, region: 'deck', engineering: true };
  const mainPoly = addPlatform(world, mainSpec);
  // Taxiway causeway between deck and east platform (straddled by terminal)
  addPlatform(world, { cx: 117.5, cz: 0, w: 65, d: 44, ch: 6, region: 'deck' });
  // East city platform
  const eastPoly = addPlatform(world, { cx: 248.5, cz: 0, w: 193, d: 210, ch: 22, region: 'east' });
  // North district platform
  const northPoly = addPlatform(world, { cx: 0, cz: -150, w: 300, d: 110, ch: 22, region: 'north' });
  // West shipyard platform
  const westPoly = addPlatform(world, { cx: -165, cz: -6, w: 80, d: 188, ch: 16, region: 'west' });
  // South launch & SkyNet platform
  const southPoly = addPlatform(world, { cx: 56, cz: 142.5, w: 192, d: 125, ch: 16, region: 'south' });
  // Southwest energy district
  const swPoly = addPlatform(world, { cx: -105, cz: 128, w: 130, d: 80, ch: 14, region: 'southwest' });
  // South ground causeway between deck and south platform
  addPlatform(world, { cx: 48, cz: 72.5, w: 100, d: 16, ch: 2, region: 'south' });
  // Floating perimeters
  addPlatform(world, { cx: 245, cz: 127, w: 46, d: 34, ch: 8, y: 2.6, rimY: -5.2, region: 'perimeter' });
  addPlatform(world, { cx: -212, cz: 118, w: 44, d: 36, ch: 8, y: 2.6, rimY: -5.2, region: 'perimeter' });
  addPlatform(world, { cx: 205, cz: -133, w: 40, d: 44, ch: 8, y: 2.6, rimY: -5.2, region: 'perimeter' });

  // ------------------------------------------------------------- plaza & paving
  const ring = (rIn, rOut, mat, y = 0.06, seg = 64) => {
    const g = new THREE.RingGeometry(rIn, rOut, seg, 1);
    g.rotateX(-Math.PI / 2);
    b.add('deck', mat, g, 0, y, 0, { bevelApplied: true });
  };
  ring(1.8, 5.2, 'pavingCyan', 0.06);
  ring(5.2, 8.4, 'deckDark', 0.065);
  ring(8.4, 9.4, 'neonCyanSoft', 0.07);
  ring(9.4, 17.2, 'pavingCyan', 0.06);
  ring(17.2, 18.2, 'neonCyan', 0.07);
  ring(18.2, 30.0, 'deckDark', 0.055);
  ring(30.0, 31.0, 'neonCyanSoft', 0.07);
  // radial paving wedges in outer ring
  for (let i = 0; i < 16; i++) {
    const arc = 2 * Math.PI / 16;
    const g = new THREE.RingGeometry(19.4, 28.8, 12, 1, i * arc + 0.03, arc - 0.06);
    g.rotateX(-Math.PI / 2);
    b.add('deck', i % 4 === 0 ? 'pavingWarm' : 'pavingCyan', g, 0, 0.065, 0, { bevelApplied: true });
  }
  // inner decorative compass ticks
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    b.addBox('deck', 'neonCyanSoft', 2.6, 0.06, 0.24, Math.cos(a) * 22.8, 0.08, Math.sin(a) * 22.8, { ry: -a, bevel: 0.01 });
  }

  // Central armillary monument (animated rings)
  const armillary = new THREE.Group();
  armillary.name = 'plazaArmillary';
  armillary.position.set(0, 0, 0);
  const pedestalBase = new THREE.Mesh(chamferBox(5.4, 0.9, 5.4, 0.22), mats.ceramic);
  pedestalBase.position.y = 0.45; pedestalBase.castShadow = true; pedestalBase.receiveShadow = true;
  const pedestalCol = new THREE.Mesh(chamferBox(2.4, 2.8, 2.4, 0.3), mats.steelDark);
  pedestalCol.position.y = 2.3; pedestalCol.castShadow = true; pedestalCol.receiveShadow = true;
  const pedestalTop = new THREE.Mesh(chamferBox(3.2, 0.5, 3.2, 0.2), mats.ceramicBright);
  pedestalTop.position.y = 3.75; pedestalTop.castShadow = true;
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), mats.nodeGlow);
  core.position.y = 5.6;
  const ringDefs = [
    [4.6, 0.16, 0.5, 0.42, 0.65],
    [5.4, 0.13, Math.PI / 2 + 0.28, -0.5, -0.48],
    [6.2, 0.11, Math.PI / 2 - 0.16, 0.2, 0.38],
  ];
  const ringHolders = [];
  for (const [R, tube, rotZ, rotX, speed] of ringDefs) {
    const holder = new THREE.Group();
    holder.position.y = 5.6;
    holder.rotation.x = rotX;
    holder.rotation.z = rotZ;
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 8, 56), mats.neonCyan);
    holder.add(mesh);
    armillary.add(holder);
    ringHolders.push({ holder, speed, pivotAxis: 'y' });
  }
  // inner static halo
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 8, 40), mats.neonCyanSoft);
  halo.rotation.x = Math.PI / 2; halo.position.y = 5.6; armillary.add(halo);
  armillary.add(pedestalBase, pedestalCol, pedestalTop, core);
  // four ceramic bracket fins around pedestal
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(wedgeGeom(1.7, 2.4, 0.32), mats.ceramicBlue);
    const a = i * Math.PI / 2 + Math.PI / 4;
    fin.position.set(Math.cos(a) * 2.5, 0.05, Math.sin(a) * 2.5);
    fin.rotation.y = -a + Math.PI / 2;
    fin.castShadow = true;
    armillary.add(fin);
  }
  scene.add(armillary);
  world.updaters.push((t) => {
    ringHolders.forEach((r, i) => { r.holder.rotation.y = t * [0.55, -0.42, 0.33][i] + i * 0.8; });
    core.rotation.y = t * 0.4; core.rotation.x = t * 0.17;
    halo.rotation.z = t * 0.2;
  });

  // Benches (instanced seats + static legs) around plaza ring
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + 0.3;
    const bx = Math.cos(a) * 19.8, bz = Math.sin(a) * 19.8;
    const ry = -a + Math.PI / 2;
    inst.addAt('benchSeat', DETAIL_GEOM.bench, 'warmAccent', bx, 0.62, bz, { ry });
    inst.addAt('benchSeat', DETAIL_GEOM.bench, 'warmAccent', bx + Math.cos(a) * 0.9, 0.52, bz + Math.sin(a) * 0.9, { ry, sy: 0.5 });
    b.addBox('deck', 'steelDark', 0.22, 0.58, 0.4, bx - Math.sin(a) * 0.8 * 0.8, 0.3, bz + Math.cos(a) * 0.8 * 0.8, { ry, bevel: 0.04 });
    b.addBox('deck', 'steelDark', 0.22, 0.58, 0.4, bx + Math.sin(a) * 0.8 * 0.8, 0.3, bz - Math.cos(a) * 0.8 * 0.8, { ry, bevel: 0.04 });
  }

  // Planters & trees (planters static, foliage instanced)
  const planterAngles = [0.55, 2.2, 3.8, 5.4, 1.4, 4.7];
  for (const a of planterAngles) {
    const px = Math.cos(a) * 29.6, pz = Math.sin(a) * 29.6;
    b.add('deck', 'ceramicBlue', new THREE.CylinderGeometry(2.2, 2.6, 1.0, 10), px, 0.5, pz, {});
    b.add('deck', 'ceramicBright', new THREE.CylinderGeometry(2.45, 2.55, 0.22, 10), px, 1.0, pz, {});
    b.add('deck', 'soil', new THREE.CylinderGeometry(2.05, 2.05, 0.12, 12), px, 1.12, pz, {});
    b.addBox('deck', 'neonCyanSoft', 0.34, 0.16, 0.34, px + Math.cos(a) * 2.1 * 0.72, 0.85, pz + Math.sin(a) * 2.1 * 0.72, { bevel: 0.04 });
    addTree(world, px, 1.15, pz, 0.86, 'deck', 0x9cd4c2 + (a > 3 ? 0 : 0));
  }
  // edge trees along east side of plaza
  addTree(world, 33, 0, -24, 0.9, 'deck', 0x76bfa7);
  addTree(world, 33, 0, 24, 0.95, 'deck', 0x8dd0b8);

  // Plaza bollards (instanced)
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18;
    const r = 32.2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z) < 6.5 && x > 20) continue; // taxiway mouth
    inst.addAt('bollard', chamferBox(0.28, 0.9, 0.28, 0.05), 'whiteTrim', x, 0.45, z);
    inst.addAt('bollardCap', DETAIL_GEOM.railGlow, 'neonCyanSoft', x, 0.98, z);
  }
  // Plaza info pylons + holograms
  const mapRows = [
    ['T-04', 'TRIDENT', 'EAST', 'GATE 04', 'NOW'],
    ['OR-11', 'ORBITAL HAULER', 'SOUTH', 'PAD 02', 'ON TIME'],
    ['HX-77', 'HELIOS EXPRESS', 'WEST', 'DRYDOCK', 'DELAYED'],
    ['CY-02', 'Cyan Skyline', 'NORTH', 'MAGLEV', 'BOARDING'],
  ];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.5;
    const px = Math.cos(a) * 17.8, pz = Math.sin(a) * 17.8;
    const ry = Math.PI - a + Math.PI / 2;
    b.addBox('deck', 'steelDark', 1.0, 2.6, 0.9, px, 1.3, pz, { ry, bevel: 0.14 });
    b.addBox('deck', 'ceramicBright', 1.25, 0.16, 1.1, px, 2.7, pz, { ry, bevel: 0.06 });
    b.addBox('deck', 'neonCyanSoft', 0.3, 0.14, 0.3, px, 2.9, pz, { ry, bevel: 0.03 });
    b.addHolo('deck', 'FLIGHT BOARD', mapRows, '#ffc060', 4.2, 2.1, px - Math.cos(a) * 0.1, 3.85, pz - Math.sin(a) * 0.1, { ry, rx: -0.10 });
  }

  // ---------------------------------------------------------------- taxiway lane
  const laneStrips = (x0, x1, z, mat, w = 0.3, y = 0.09) => {
    b.addBox('deck', mat, x1 - x0, 0.09, w, (x0 + x1) / 2, y, z, { bevel: 0.02 });
  };
  laneStrips(31, 85, 6.6, 'neonCyanSoft', 0.34);
  laneStrips(31, 85, -6.6, 'neonCyanSoft', 0.34);
  laneStrips(31, 85, 2.6, 'amberPaint', 0.22, 0.075);
  laneStrips(31, 85, -2.6, 'amberPaint', 0.22, 0.075);
  // centerline dashes
  for (let x = 36; x < 82; x += 6) {
    b.addBox('deck', 'neonWhite', 3.0, 0.08, 0.34, x, 0.085, 0, { bevel: 0.02 });
  }
  // chevrons on lane
  for (const cx of [40, 56, 70]) {
    for (const off of [-1.1, 0, 1.1]) {
      b.addBox('deck', 'neonCyanSoft', 2.2, 0.07, 0.26, cx - off * 0.9, 0.085, off, { ry: Math.PI / 4 * (off > 0 ? 1 : -1), bevel: 0.01 });
    }
  }
  // embedded lane guidance lights
  for (let x = 35; x <= 84; x += 4.5) {
    inst.addAt('laneLight', DETAIL_GEOM.padLight, 'neonCyanSoft', x, 0.14, 4.5);
    inst.addAt('laneLight', DETAIL_GEOM.padLight, 'neonCyanSoft', x, 0.14, -4.5);
  }
  // hazard band at gate approach
  const haz = new THREE.PlaneGeometry(3.2, 13.2); haz.rotateX(-Math.PI / 2);
  b.add('deck', 'hazard', haz, 82.2, 0.09, 0, { bevelApplied: true });
  // Ground "TERMINAL A ->" strip
  b.addLabel('deck', 'TERMINAL A  →  GATE 04', { bg: '#0b1a20', fg: '#ffffff', accent: '#45eeff', size: 62 }, 5.2, 1.3, 47, 0.095, 0, { rx: -Math.PI / 2 });

  // Gate portal sign frame just before facade line (clear of camera corridor)
  b.addBox('deck', 'ceramicBright', 1.3, 15.0, 1.3, 85.6, 7.5, 8.1, { bevel: 0.24 });
  b.addBox('deck', 'ceramicBright', 1.3, 15.0, 1.3, 85.6, 7.5, -8.1, { bevel: 0.24 });
  b.addBox('deck', 'ceramic', 0.9, 0.9, 18.2, 85.6, 15.0, 0, { bevel: 0.2 });
  b.addBox('deck', 'neonCyan', 0.3, 0.32, 17.2, 85.0, 15.7, 0, { bevel: 0.08 });
  b.addBox('deck', 'neonCyanSoft', 0.3, 12.8, 0.34, 85.2, 7.2, 8.1, { bevel: 0.08 });
  b.addBox('deck', 'neonCyanSoft', 0.3, 12.8, 0.34, 85.2, 7.2, -8.1, { bevel: 0.08 });
  b.addLabel('deck', 'TERMINAL A', { bg: '#0c1d23', fg: '#e9feff', accent: '#44efff', size: 84 }, 5.6, 1.4, 84.2, 13.5, 0, { ry: -Math.PI / 2 });

  // ----------------------------------------------------------------- landing pads
  const padDefs = [
    { x: -47, z: -33, id: 'L-01' },
    { x: 48, z: -33, id: 'L-02' },
    { x: -33, z: 39, id: 'L-03' },
  ];
  world.anchors.pads = [];
  for (const pad of padDefs) {
    const y = 0.06;
    const disc = new THREE.CircleGeometry(15.5, 48); disc.rotateX(-Math.PI / 2);
    b.add('deck', 'deckDark', disc, pad.x, y, pad.z, { bevelApplied: true });
    ringAt(pad.x, pad.z, 15.5, 16.2, 'neonCyanSoft', 0.075);
    // inner markings
    for (const r of [5.5, 11.5]) {
      const rg = new THREE.RingGeometry(r, r + 0.28, 40);
      rg.rotateX(-Math.PI / 2);
      b.add('deck', 'neonCyanSoft', rg, pad.x, 0.085, pad.z, { bevelApplied: true });
    }
    // cross bars (landing target)
    b.addBox('deck', 'neonCyanSoft', 8.0, 0.08, 1.0, pad.x, 0.09, pad.z, { bevel: 0.02 });
    b.addBox('deck', 'neonCyanSoft', 1.0, 0.08, 8.0, pad.x, 0.09, pad.z, { bevel: 0.02 });
    b.addBox('deck', 'amberPaint', 8.0, 0.08, 0.34, pad.x, 0.095, pad.z + 3.2, { bevel: 0.02 });
    b.addLabel('deck', pad.id, { bg: '#0e1d23', fg: '#cffaff', accent: '#44eaff', size: 96 }, 2.0, 0.5, pad.x, 0.1, pad.z - 8.6, { rx: -Math.PI / 2 });
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + 0.26;
      inst.addAt('padLight', DETAIL_GEOM.padLight, 'neonCyanSoft',
        pad.x + Math.cos(a) * 16.7, 0.2, pad.z + Math.sin(a) * 16.7, { ry: -a });
      inst.addAt('padLight', DETAIL_GEOM.padLight, 'amberEmissive',
        pad.x + Math.cos(a) * 13.5, 0.15, pad.z + Math.sin(a) * 13.5, { ry: -a });
    }
    world.anchors.pads.push({ ...pad });
  }
  function ringAt(cx, cz, rIn, rOut, mat, y) {
    const g = new THREE.RingGeometry(rIn, rOut, 64, 1);
    g.rotateX(-Math.PI / 2);
    b.add('deck', mat, g, cx, y, cz, { bevelApplied: true });
  }

  // ------------------------------------------------------------ waiting canopies
  const canopyDefs = [
    { x: 42, z: 52, w: 30, d: 13, ry: 0 },
    { x: -36, z: 54, w: 26, d: 13, ry: 0 },
    { x: 36, z: 12, w: 24, d: 10, ry: 0 },
  ];
  world.anchors.canopies = canopyDefs;
  for (const c of canopyDefs) {
    // roof slab with fascia
    b.addBox('deck', 'ceramicBright', c.w, 0.45, c.d, c.x, 4.25, c.z, { bevel: 0.28 });
    b.addBox('deck', 'ceramicBlue', c.w * 0.94, 0.5, c.d * 0.55, c.x, 4.05, c.z, { bevel: 0.2 });
    b.addBox('deck', 'neonCyanSoft', c.w - 0.8, 0.16, 0.3, c.x, 4.52, c.z - c.d / 2 + 0.25, { bevel: 0.04 });
    b.addBox('deck', 'neonCyanSoft', c.w - 0.8, 0.16, 0.3, c.x, 4.52, c.z + c.d / 2 - 0.25, { bevel: 0.04 });
    b.addBox('deck', 'warmCeiling', c.w * 0.8, 0.14, c.d * 0.34, c.x, 3.92, c.z, { bevel: 0.06 });
    // dark truss columns
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = c.x + sx * (c.w / 2 - 1.1), pz = c.z + sz * (c.d / 2 - 1.1);
      b.addBox('deck', 'truss', 0.5, 4.2, 0.5, px, 2.1, pz, { bevel: 0.1 });
      b.addBox('deck', 'steel', 0.85, 0.3, 0.85, px, 0.15, pz, { bevel: 0.1 });
      addBracket(b, 'deck', 'trussLight', px, 3.65, pz, 1.8, 1.3, 0.22, sz > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
    }
    // cross truss beam
    b.addTruss('deck', 'truss', new THREE.Vector3(c.x - c.w / 2 + 1, 4.4, c.z), new THREE.Vector3(c.x + c.w / 2 - 1, 4.4, c.z), 0.9, 0.8, 6, { chord: 0.2, brace: 0.08 });
    // benches under canopy
    for (const bx of [-c.w * 0.28, 0, c.w * 0.28]) {
      inst.addAt('benchSeat', DETAIL_GEOM.bench, 'warmAccent', c.x + bx, 0.66, c.z + 1.6, { ry: 0 });
      inst.addAt('benchSeat', DETAIL_GEOM.bench, 'warmAccent', c.x + bx, 0.66, c.z - 1.4, { ry: Math.PI });
    }
    // info hologram on column
    b.addHolo('deck', 'SHUTTLE 04', [
      ['NX-204', 'TRIDENT', 'PAD 02', 'GATE 04', 'NOW'],
      ['NX-208', 'SKYLINE', 'PAD 01', 'WAIT', '10:40'],
      ['NX-212', 'ORBITAL', 'PAD 03', 'WAIT', '11:05'],
    ], '#ffc060', 3.2, 1.6, c.x - c.w * 0.30, 3.0, c.z + 1.1, { ry: 0, rx: 0.02 });
    // planter at one end
    b.addBox('deck', 'ceramicBlue', 3.2, 0.8, 1.5, c.x + c.w * 0.36, 0.4, c.z + c.d * 0.24, { bevel: 0.2 });
    addTree(world, c.x + c.w * 0.36, 0.75, c.z + c.d * 0.24, 0.7, 'deck', 0x82c8ad);
  }

  // ---------------------------------------------------------- ground crew zones
  // floor hazard patches
  const hazPatches = [
    [22, 0.08, 50, 10, 0.14, 5.2], [-48, 0.08, 50, 12, 0.14, 5.0], [34, 0.08, -14, 13, 0.14, 4.4],
  ];
  for (const [x, y, z, w, d, rot] of hazPatches) {
    const g = new THREE.PlaneGeometry(w, 0.55); g.rotateX(-Math.PI / 2);
    for (const dz of [-d, d]) b.add('deck', 'hazard', g, x, y, z + dz, { ry: rot, bevelApplied: true });
  }
  // work zone props: service carts, fuel bowser, cargo pods
  addStaticVehicle(world, 18, 52, 0.15, 'tug');
  addStaticVehicle(world, -44, 58, Math.PI * 0.85, 'cart');
  addStaticVehicle(world, 38, -16, -0.5, 'bowser');
  addStaticVehicle(world, 28, -11, 1.25, 'tug');
  addStaticVehicle(world, 12, 42, 2.6, 'cart');
  // portable cargo pods & stacks
  for (const [x, z, ry] of [[27, 56, 0.1], [26.5, 50, -0.08], [-54, 57, 0.2], [-50, 42, 0.25], [42, -20, 1.4], [38, -22, 1.4]]) {
    inst.addAt('container', DETAIL_GEOM.container, 'containerYellow', x, 1.45, z, { ry });
  }
  inst.addAt('container', DETAIL_GEOM.container, 'containerAmber', 27, 4.2, 56.3, { ry: 0.05 });
  inst.addAt('container', DETAIL_GEOM.container, 'containerVermilion', -54, 4.2, 57.2, { ry: 0.22 });
  inst.addAt('container', DETAIL_GEOM.container, 'containerTeal', 42, 4.2, -20.2, { ry: 1.4 });
  // floodlight masts
  for (const [x, z, h] of [[8, 40, 9.5], [56, 18, 9], [-58, 42, 9], [45, -27, 8.5]]) {
    b.addTruss('deck', 'truss', new THREE.Vector3(x, 0, z), new THREE.Vector3(x, h, z), 0.42, 0.42, 3, { chord: 0.18, brace: 0.08 });
    b.addBox('deck', 'steelDark', 1.0, 0.5, 1.0, x, 0.25, z, { bevel: 0.12 });
    b.addBox('deck', 'amberEmissive', 2.1, 0.45, 0.6, x, h + 0.15, z, { bevel: 0.14 });
    b.addBox('deck', 'ceramicBright', 2.4, 0.35, 1.0, x, h + 0.42, z, { bevel: 0.12 });
  }
  // cargo tug charging pylons
  for (const [x, z] of [[30, 44], [-40, 46], [30, -22]]) {
    b.addBox('deck', 'steelDark', 1.0, 1.8, 0.8, x, 0.9, z, { bevel: 0.14 });
    b.addBox('deck', 'neonCyanSoft', 1.2, 0.14, 0.9, x, 1.85, z, { bevel: 0.04 });
    b.addBox('deck', 'amberEmissive', 0.24, 0.34, 0.04, x, 1.4, z + 0.42, { bevel: 0.04 });
  }

  // ---------------------------------------------------------- signage / wayfinding
  b.addLabel('deck', 'PLAZA CENTRAL', { bg: '#0c1c22', fg: '#f2feff', accent: '#47f0ff', size: 80 }, 4.6, 1.15, 0, 0.095, 14.6, { rx: -Math.PI / 2 });
  const signPost = (x, z, ry, text, opts = {}) => {
    b.addBox('deck', 'truss', 0.26, 3.1, 0.26, x, 1.55, z, { ry, bevel: 0.06 });
    b.addBox('deck', 'ceramicBright', 0.5, 0.2, 0.5, x, 3.1, z, { ry, bevel: 0.06 });
    b.addLabel('deck', text, { bg: opts.bg ?? '#0c1c22', fg: '#e8feff', accent: opts.accent ?? '#45edff', size: opts.size ?? 74 }, opts.w ?? 3.4, opts.h ?? 0.85, x, 2.55, z, { ry });
  };
  signPost(20.5, 15.0, 0, 'TERMINAL A →', { w: 4.2, size: 66 });
  signPost(-20.5, -16.5, Math.PI, 'CONTROL ↑', { w: 3.2, size: 70 });
  signPost(-20.5, 15.0, 0, 'MAGLEV ↑', { w: 3.2, size: 70 });
  signPost(20.5, -15.0, Math.PI, 'SKYNET ↓', { w: 3.2, size: 70, accent: '#ffb45a' });

  // ------------------------------------------------------------ deck railings
  // along polygon edges, leaving bridge/taxiway mouths open
  const gaps = [
    [-42, -22], [22, 22], // north side bridge mouths (x around ±42)
    [64, 78], // east taxiway mouth (z near 0)
    [24, 38], // east z=52 bridge mouth? not on edge segment logic; handled per edge
  ];
  // Build custom rail segments per edge with explicit open spans
  const railSpans = [
    // north edge z=-65, x from -61..61 ; gaps around -42 and +42 (width 9 each)
    { a: [-61, -65], b: [-47, -65] }, { a: [-37, -65], b: [37, -65] }, { a: [47, -65], b: [61, -65] },
    // south edge z=65, x -61..61; gaps at bridge x=-26 (w 9) and x=52 (w 9) and causeway mouth x 0..? causeway x -2..98 overlaps edge; so leave x -4..68 open? camera path over; railings around -61..-30 and 72..? let's keep gaps at -26 and 52
    { a: [-61, 65], b: [-31, 65] }, { a: [-21, 65], b: [47, 65] }, { a: [57, 65], b: [61, 65] },
    // west edge x=-85, z -41..41; gap for nothing (bridges at x=-83 z=-36,36 are at west edge) -> omit those spans
    { a: [-85, -41], b: [-85, -40.5] }, { a: [-85, -31], b: [-85, 31] }, { a: [-85, 40.5], b: [-85, 41] },
    // east edge x=85, z -41..41; taxiway mouth z -7..7
    { a: [85, -41], b: [85, -8] }, { a: [85, 8], b: [85, 41] },
    // chamfer corner edges: NW (-61,-65)->(-85,-41): gap near bridge? west bridge at (-83,-36) not on this edge; north bridge at (-42,-62) no. keep full minus ends
    { a: [-59, -63.5], b: [-83.5, -39] },
    { a: [59, -63.5], b: [83.5, -39] },
    { a: [59, 63.5], b: [83.5, 39] },
    { a: [-59, 63.5], b: [-83.5, 39] },
  ];
  for (const s of railSpans) {
    const p0 = { x: s.a[0], z: s.a[1] }, p1 = { x: s.b[0], z: s.b[1] };
    if (Math.hypot(p1.x - p0.x, p1.z - p0.z) < 2.5) continue;
    addRailing(world, 'deck', p0, p1, 2.6, { baseY: 0.0, height: 1.22 });
  }
  // plaza edge low railing arcs? skip for openness; add bollards already.

  // --------------------------------------------------------------- skybridges
  addSkybridge(world, 'deck', { x: -42, z: -62 }, { x: -42, z: -98 }, 8, { piers: 2 });
  addSkybridge(world, 'deck', { x: 42, z: -62 }, { x: 42, z: -98 }, 8, { piers: 2 });
  addSkybridge(world, 'deck', { x: 80, z: -52 }, { x: 154, z: -52 }, 8, { piers: 3 });
  addSkybridge(world, 'deck', { x: 80, z: 52 }, { x: 154, z: 52 }, 8, { piers: 3 });
  addSkybridge(world, 'deck', { x: -83, z: -36 }, { x: -128, z: -36 }, 8, { piers: 2 });
  addSkybridge(world, 'deck', { x: -83, z: 36 }, { x: -128, z: 36 }, 8, { piers: 2 });
  addSkybridge(world, 'deck', { x: -26, z: 62 }, { x: -26, z: 86 }, 8, { piers: 1 });
  addSkybridge(world, 'deck', { x: 52, z: 62 }, { x: 52, z: 86 }, 8, { piers: 1 });
  addSkybridge(world, 'deck', { x: -68, z: 52 }, { x: -68, z: 90 }, 8, { piers: 1 });

  // floating cargo platforms gangways
  addSkybridge(world, 'perimeter', { x: 245, z: 105 }, { x: 245, z: 113 }, 6, { piers: 0, deckY: 2.7 });
  addSkybridge(world, 'perimeter', { x: -172, z: 118 }, { x: -190, z: 118 }, 6, { piers: 0, deckY: 2.7 });
  addSkybridge(world, 'perimeter', { x: 205, z: -105 }, { x: 205, z: -113 }, 6, { piers: 0, deckY: 2.7 });

  // ---------------------------------------------------------------- people paths
  // closed loops; y is platform walking height (in world coords).
  world.paths.people = [
    { points: circleLoop(0, 0, 23.5, 0, 24), speed: 1.25, count: 12, y: 0, bob: 0.05 },
    { points: circleLoop(0, 0, 12.8, 0, 14), speed: 1.1, count: 6, y: 0, bob: 0.04 },
    { points: [{ x: 34, z: 7.8 }, { x: 82, z: 7.8 }], closed: false, speed: 1.3, count: 3, y: 0 },
    { points: [{ x: 34, z: -7.8 }, { x: 82, z: -7.8 }], closed: false, speed: 1.2, count: 3, y: 0 },
    { points: [{ x: 32, z: -62 }, { x: 32, z: -10 }, { x: 2, z: -10 }], closed: false, speed: 1.15, count: 4, y: 0 },
    { points: [{ x: -32, z: -62 }, { x: -32, z: -12 }, { x: -2, z: -12 }], closed: false, speed: 1.1, count: 4, y: 0 },
    { points: [{ x: 46, z: 44 }, { x: 58, z: 44 }], closed: false, speed: 1.0, count: 3, y: 0 },
    { points: [{ x: -40, z: 40 }, { x: -26, z: 40 }], closed: false, speed: 1.0, count: 3, y: 0 },
    // skybridge walkers (y = deck 6.4)
    { points: [{ x: -42, z: -62 }, { x: -42, z: -98 }], closed: false, speed: 1.3, count: 4, y: 6.4 },
    { points: [{ x: 42, z: -62 }, { x: 42, z: -98 }], closed: false, speed: 1.2, count: 4, y: 6.4 },
    { points: [{ x: 80, z: -52 }, { x: 154, z: -52 }], closed: false, speed: 1.6, count: 5, y: 6.4 },
    { points: [{ x: 80, z: 52 }, { x: 154, z: 52 }], closed: false, speed: 1.55, count: 5, y: 6.4 },
    { points: [{ x: -83, z: -36 }, { x: -128, z: -36 }], closed: false, speed: 1.4, count: 4, y: 6.4 },
    { points: [{ x: -83, z: 36 }, { x: -128, z: 36 }], closed: false, speed: 1.3, count: 4, y: 6.4 },
    { points: [{ x: -68, z: 52 }, { x: -68, z: 90 }], closed: false, speed: 1.2, count: 3, y: 6.4 },
  ];

  world.anchors.deck = { mainPoly, eastPoly, northPoly, westPoly, southPoly, swPoly };
  world.anchors.plaza = { x: 0, z: 0 };
  return { mainPoly };
}

function circleLoop(cx, cz, r, y = 0, n = 20) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n;
    pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
  }
  return pts;
}
