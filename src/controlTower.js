import * as THREE from 'three';
import { chamferBox, trussGeom, pipeGeom, ringGeom, addLouver, addBracket, DETAIL_GEOM } from './hardSurface.js';

function addTreeSmall(world, x, y, z, s, color = 0x8fd0b6) {
  const { inst } = world;
  const tm = new THREE.Matrix4().compose(new THREE.Vector3(x, y + 1.1 * s, z), new THREE.Quaternion(), new THREE.Vector3(0.5 * s, 2.3 * s, 0.5 * s));
  inst.add('treeTrunk', DETAIL_GEOM.trunk, 'trunk', tm);
  const mm = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y + 2.9 * s, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.8, 0.1)),
    new THREE.Vector3(1.15 * s, 0.95 * s, 1.15 * s)
  );
  inst.add('treeLeaf', DETAIL_GEOM.foliage, 'leaf', mm, new THREE.Color(color));
}

export function buildControlTower(world) {
  const { b, inst, mats, scene } = world;
  const R = 'tower';
  const TX = 0, TZ = -34, baseY = 0;

  // ---------------------------------------------------------------- podium
  b.addBox(R, 'ceramic', 25, 9.2, 18, TX, 4.6, TZ, { bevel: 0.7 });
  b.addBox(R, 'ceramicBlue', 20.5, 6.6, 1.6, TX, 5.4, TZ - 8.9, { bevel: 0.45 });
  b.addBox(R, 'ceramicBlue', 20.5, 6.6, 1.6, TX, 5.4, TZ + 8.9, { bevel: 0.45 });
  b.addBox(R, 'steelDark', 21, 1.2, 17, TX, 0.75, TZ, { bevel: 0.4 });
  b.addBox(R, 'neonCyanSoft', 22, 0.14, 0.34, TX, 9.32, TZ - 8.6, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 22, 0.14, 0.34, TX, 9.32, TZ + 8.6, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 0.34, 0.14, 16, TX - 12.1, 9.32, TZ, { bevel: 0.05 });
  b.addBox(R, 'neonCyanSoft', 0.34, 0.14, 16, TX + 12.1, 9.32, TZ, { bevel: 0.05 });
  // south lobby glass + warm interior (facing plaza)
  b.addBox(R, 'glass', 12.0, 5.4, 0.1, TX, 4.2, TZ + 9.24, { bevel: 0.03 });
  b.addBox(R, 'glassFrost', 11.2, 5.0, 0.08, TX, 4.2, TZ + 9.16, { bevel: 0.03 });
  b.addBox(R, 'cafeWarm', 10.4, 4.4, 0.08, TX, 4.1, TZ + 9.06, { bevel: 0.03 });
  for (const x of [-5.8, -2.1, 2.1, 5.8]) b.addBox(R, 'trussLight', 0.3, 5.6, 0.4, TX + x, 4.2, TZ + 9.35, { bevel: 0.08 });
  b.addBox(R, 'warmCeiling', 11.2, 0.12, 1.6, TX, 6.85, TZ + 9.2, { bevel: 0.04 });
  // entrance canopy and steps
  b.addBox(R, 'ceramicBright', 12.6, 0.42, 4.4, TX, 7.1, TZ + 11.5, { bevel: 0.16 });
  b.addBox(R, 'neonCyan', 11.8, 0.16, 0.3, TX, 7.38, TZ + 13.4, { bevel: 0.05 });
  b.addBox(R, 'warmLight', 10.0, 0.08, 0.4, TX, 6.85, TZ + 12.6, { bevel: 0.02 });
  for (const s of [1, -1]) b.addBox(R, 'ceramicBlue', 0.5, 2.4, 1.6, TX + s * 5.4, 5.2, TZ + 10.6, { bevel: 0.14, rx: 0.15 });
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    b.addBox(R, 'ceramic', 5.6, 0.34, 2.4 - i * 0.5, TX + s * 2.8, 0.2 + i * 0.34, TZ + 15.2 - i * 0.9, { bevel: 0.1 });
  }
  // lobbies east/west warm window strips (instanced)
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      inst.addAt('windowWarm', DETAIL_GEOM.window, 'warmWindow',
        TX + s * 12.35, 4.6, TZ - 5.2 + i * 3.2, { ry: s * Math.PI / 2, sx: 2.2, sy: 1.4 });
      inst.addAt('windowWarm', DETAIL_GEOM.window, 'warmWindowDim',
        TX + s * 12.35, 7.2, TZ - 5.2 + i * 3.2, { ry: s * Math.PI / 2, sx: 2.2, sy: 1.2 });
    }
  }
  // lobby signage
  b.addLabel(R, 'CONTROL TOWER  //  ORBITAL TRAFFIC', { bg: '#0b1c22', fg: '#f2feff', accent: '#45edff', size: 72 }, 8.4, 2.1, TX, 8.6, TZ + 12.3, { ry: 0, rx: -0.08 });
  b.addHolo(R, 'TRAFFIC CONTROL', [
    ['LANE', 'TRAFFIC', 'WINDOW', 'STATUS'], ['L-01', 'CY-204', '4 MIN', 'CLEAR'], ['L-02', 'OR-118', '9 MIN', 'CLEAR'], ['L-03', 'HX-077', '12 MIN', 'HOLD'],
  ], '#45edff', 6.2, 3.1, TX, 5.2, TZ + 9.42, { ry: 0 });

  // rooftop terrace garden + railings
  for (const [x, z, s] of [[-8.5, TZ - 3, 0.72], [8.5, TZ - 3, 0.75], [-9, TZ + 4, 0.65], [9, TZ + 4, 0.68]]) {
    b.addBox(R, 'ceramicBlue', 2.6, 0.4, 2.6, x, 9.45, z, { bevel: 0.2 });
    b.addBox(R, 'soil', 2.2, 0.1, 2.2, x, 9.68, z, { bevel: 0.04 });
    addTreeSmall(world, x, 9.7, z, s);
  }
  for (const edge of [[-12.2, TZ - 8.2, 12.2, TZ - 8.2], [-12.2, TZ + 8.2, 12.2, TZ + 8.2], [-12.2, TZ - 8.2, -12.2, TZ + 8.2], [12.2, TZ - 8.2, 12.2, TZ + 8.2]]) {
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      inst.addAt('railPost', DETAIL_GEOM.railPost, 'whiteTrim', edge[0] + (edge[2] - edge[0]) * f, 9.5 + 0.6, edge[1] + (edge[3] - edge[1]) * f, { sy: 0.9 });
    }
    const dx = edge[2] - edge[0], dz = edge[3] - edge[1], L = Math.hypot(dx, dz);
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(-dz, dx));
    m.setPosition((edge[0] + edge[2]) / 2, 10.4, (edge[1] + edge[3]) / 2);
    b.add(R, 'steel', chamferBox(L, 0.14, 0.2, 0.03), 0, 0, 0, { matrix: m });
  }

  // ---------------------------------------------------------------- shaft
  const shaftY0 = 9.2, shaftY1 = 51.0, shaftH = shaftY1 - shaftY0;
  // faceted tapered octagonal shaft (flat-shaded copy for crisp hard-surface facets)
  const shaftGeo = new THREE.CylinderGeometry(2.7, 4.0, shaftH, 8, 4, false);
  const shaftFlat = shaftGeo.toNonIndexed(); shaftFlat.computeVertexNormals();
  b.add(R, 'ceramic', shaftFlat, TX, shaftY0 + shaftH / 2, TZ, { bevelApplied: false });
  // extra chamfered armor pods around shaft at three heights
  for (let k = 0; k < 5; k++) {
    const y = 13 + k * 8.2;
    const rr = 4.1 - k * 0.27;
    b.add(R, 'ceramicBlue', new THREE.CylinderGeometry(rr + 0.15, rr + 0.4, 1.0, 8), TX, y, TZ, {});
    b.add(R, 'neonCyanSoft', ringGeom(rr + 0.38, 0.22, 0.16, 16), TX, y, TZ, {});
    b.add(R, 'steelDark', ringGeom(rr - 0.1, 0.35, 0.28, 16), TX, y - 0.55, TZ, {});
    // external bracket pods on cardinal faces
    for (let a = 0; a < 4; a++) {
      const ang = a * Math.PI / 2 + k * 0.3;
      addBracket(b, R, 'truss', TX + Math.cos(ang) * (rr + 0.5), y - 1.4, TZ + Math.sin(ang) * (rr + 0.5), 1.6, 1.6, 0.32, -ang + Math.PI / 2, 0.2);
    }
  }
  // vertical cyan seam strips pinned to 8 facets (outside corridor)
  for (let a = 0; a < 8; a++) {
    const ang = a * Math.PI / 4 + Math.PI / 8;
    const r0 = 3.9, r1 = 2.8;
    b.addTruss(R, 'trussLight', new THREE.Vector3(TX + Math.cos(ang) * (r0 + 0.45), 9.8, TZ + Math.sin(ang) * (r0 + 0.45)),
      new THREE.Vector3(TX + Math.cos(ang) * (r1 + 0.35), 50.4, TZ + Math.sin(ang) * (r1 + 0.35)), 0.34, 0.34, 7, { chord: 0.12, brace: 0.06 });
    b.addBox(R, 'neonCyan', 0.14, 38.0, 0.14, TX + Math.cos(ang) * (r0 * 0.5 + r1 * 0.5 + 0.42), 30.0, TZ + Math.sin(ang) * (r0 * 0.55 + r1 * 0.45 + 0.42), { bevel: 0.03 });
  }
  // flanged pipe bundle & cable riser on back (north) side
  const pipePts = [
    new THREE.Vector3(TX - 1.2, 9.6, TZ - 5.0), new THREE.Vector3(TX - 1.2, 22, TZ - 4.2),
    new THREE.Vector3(TX - 1.1, 38, TZ - 3.6), new THREE.Vector3(TX - 1.0, 50.5, TZ - 3.4),
  ];
  b.addPipe(R, 'steel', pipePts, 0.34, { tubularSegments: 18, radialSegments: 8, flangeEvery: 5 });
  b.addPipe(R, 'ceramicBlue', pipePts.map(v => v.add(new THREE.Vector3(0.72, 0, 0.35))), 0.22, { tubularSegments: 18, radialSegments: 8, flangeEvery: 6 });
  b.addPipe(R, 'steelDark', pipePts.map(v => v.add(new THREE.Vector3(1.25, 0, -0.18))), 0.16, { tubularSegments: 18, radialSegments: 6, flangeEvery: 7 });
  // louvered vent blocks on shaft
  addLouver(b, R, mats, 3.8, 20.5, TZ + 0.4, 2.4, 3.2, 0.9, Math.PI / 2, { frame: 'ceramicBlue', slat: 'steel' });
  addLouver(b, R, mats, -3.9, 36.0, TZ - 0.6, 2.2, 3.0, 0.9, -Math.PI / 2, { frame: 'ceramicBlue', slat: 'steel' });
  // external service elevator truss + cable
  b.addTruss(R, 'truss', new THREE.Vector3(TX + 4.6, 9.4, TZ + 0.6), new THREE.Vector3(TX + 3.2, 51.4, TZ + 0.6), 1.0, 1.0, 12, { chord: 0.24, brace: 0.1 });
  b.addBox(R, 'steelDark', 0.14, 41.0, 0.14, TX + 3.3, 30.4, TZ + 0.4, { bevel: 0.03 });
  b.addBox(R, 'steelDark', 1.6, 0.5, 1.6, TX + 4.6, 9.6, TZ + 0.6, { bevel: 0.16 });
  b.addBox(R, 'amberEmissive', 1.1, 0.22, 1.1, TX + 4.6, 10.05, TZ + 0.6, { bevel: 0.08 });

  // -------------------------------------------------------- observation pod
  const podGroup = new THREE.Group();
  podGroup.name = 'controlPod';
  podGroup.position.set(TX, 0, TZ);
  const lowerBowlPts = [
    new THREE.Vector2(2.9, 51.2), new THREE.Vector2(6.0, 52.6), new THREE.Vector2(10.0, 53.7),
    new THREE.Vector2(11.4, 54.8), new THREE.Vector2(11.7, 55.4),
  ];
  const lowerBowl = new THREE.Mesh(new THREE.LatheGeometry(lowerBowlPts, 48), mats.ceramic);
  lowerBowl.castShadow = true; lowerBowl.receiveShadow = true;
  podGroup.add(lowerBowl);
  const roofPts = [
    new THREE.Vector2(11.9, 60.2), new THREE.Vector2(11.4, 61.4), new THREE.Vector2(8.2, 62.8),
    new THREE.Vector2(4.0, 63.6), new THREE.Vector2(0.0, 64.0),
  ];
  const roof = new THREE.Mesh(new THREE.LatheGeometry(roofPts, 48), mats.ceramicRoof);
  roof.castShadow = true; roof.receiveShadow = true;
  podGroup.add(roof);
  // interior floor + warm ceiling + glowing data ring
  const podFloor = new THREE.Mesh(new THREE.CylinderGeometry(10.3, 10.3, 0.5, 40), mats.innerFloor);
  podFloor.position.y = 55.85; podGroup.add(podFloor);
  const podCeil = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.2, 0.14, 40), mats.warmCeiling);
  podCeil.position.y = 60.25; podGroup.add(podCeil);
  const dataRing = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.16, 8, 48), mats.neonCyan);
  dataRing.rotation.x = Math.PI / 2; dataRing.position.y = 56.3; podGroup.add(dataRing);
  const dataRing2 = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.12, 8, 40), mats.warmLight);
  dataRing2.rotation.x = Math.PI / 2; dataRing2.position.y = 56.5; podGroup.add(dataRing2);
  // central holo huddle table & desks silhouette
  const holoCore = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.7, 12, 1, true), mats.neonCyanSoft);
  holoCore.position.y = 58.3; podGroup.add(holoCore);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 0.7, 16), mats.steelDark);
  table.position.y = 56.8; podGroup.add(table);
  // glass band (outer + inner layer)
  const glassBandOuter = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.6, 5.0, 48, 1, true), mats.glass);
  glassBandOuter.position.y = 57.85; glassBandOuter.userData.noAO = true; podGroup.add(glassBandOuter);
  const glassBandInner = new THREE.Mesh(new THREE.CylinderGeometry(11.15, 11.25, 4.9, 48, 1, true), mats.glassFrost);
  glassBandInner.position.y = 57.85; glassBandInner.userData.noAO = true; podGroup.add(glassBandInner);
  // mullion ribs around the glass band
  const ribGeo = chamferBox(0.34, 5.5, 0.44, 0.1);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const rib = new THREE.Mesh(ribGeo, mats.ceramicBlue);
    rib.position.set(Math.cos(a) * 11.72, 57.85, Math.sin(a) * 11.72);
    rib.rotation.y = -a + Math.PI / 2;
    rib.castShadow = true;
    podGroup.add(rib);
  }
  // neon rings under / above glazing
  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.17, 8, 64), mats.neonCyan);
  ringGlow.rotation.x = Math.PI / 2; ringGlow.position.y = 55.3; podGroup.add(ringGlow);
  const ringGlowTop = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.13, 8, 64), mats.neonCyanSoft);
  ringGlowTop.rotation.x = Math.PI / 2; ringGlowTop.position.y = 60.25; podGroup.add(ringGlowTop);
  // interior warm rings (read through the glazing)
  const warmRing = new THREE.Mesh(new THREE.TorusGeometry(9.9, 0.18, 8, 48), mats.warmLight);
  warmRing.rotation.x = Math.PI / 2; warmRing.position.y = 57.0; podGroup.add(warmRing);
  const amberRing = new THREE.Mesh(new THREE.TorusGeometry(10.7, 0.14, 8, 48), mats.amberEmissive);
  amberRing.rotation.x = Math.PI / 2; amberRing.position.y = 59.55; podGroup.add(amberRing);
  // warm interior point light anchor
  scene.add(podGroup);
  world.pointLights.push({ x: TX, y: 57.8, z: TZ, color: 0xffc890, intensity: 64, distance: 40, decay: 2 });

  // roof deck: radar base plate and rotating radar antenna
  b.addBox(R, 'ceramicBlue', 7.6, 0.5, 3.4, TX, 63.45, TZ, { bevel: 0.25 });
  b.addBox(R, 'neonCyanSoft', 6.6, 0.12, 0.3, TX, 63.75, TZ - 1.45, { bevel: 0.04 });
  b.addBox(R, 'neonCyanSoft', 6.6, 0.12, 0.3, TX, 63.75, TZ + 1.45, { bevel: 0.04 });
  // mast & beacon
  b.addTruss(R, 'truss', new THREE.Vector3(TX + 2.5, 62.8, TZ - 1.8), new THREE.Vector3(TX + 2.5, 70.4, TZ - 1.8), 0.75, 0.75, 5, { chord: 0.22, brace: 0.09 });
  b.addBox(R, 'ceramicBright', 1.8, 0.4, 1.8, TX + 2.5, 63.2, TZ - 1.8, { bevel: 0.14 });
  b.addBox(R, 'amberEmissive', 0.5, 0.5, 0.5, TX + 2.5, 70.65, TZ - 1.8, { bevel: 0.12 });
  b.addBox(R, 'neonCyanSoft', 0.2, 1.6, 0.2, TX + 2.5, 68.4, TZ - 1.8, { bevel: 0.05 });

  // rotating radar antenna (separate group)
  const radar = new THREE.Group();
  radar.name = 'controlRadar';
  radar.position.set(TX - 1.2, 64.35, TZ);
  const radarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.4, 1.3, 12), mats.steelDark);
  radarBase.position.y = 0.65; radar.add(radarBase);
  const radarArm = new THREE.Mesh(chamferBox(9.0, 0.42, 1.3, 0.16), mats.ceramicBright);
  radarArm.position.y = 1.9; radar.add(radarArm);
  const radarBack = new THREE.Mesh(chamferBox(7.0, 0.3, 0.5, 0.1), mats.trussLight);
  radarBack.position.set(0.4, 1.9, 0.9); radar.add(radarBack);
  const radarGlow = new THREE.Mesh(chamferBox(8.4, 0.12, 0.24, 0.03), mats.neonCyanSoft);
  radarGlow.position.set(0, 2.18, 0.55); radar.add(radarGlow);
  scene.add(radar);

  // small service elevator cabin moving along the shaft truss (animated)
  const cabin = new THREE.Group();
  cabin.name = 'towerElevator';
  const cabinMesh = new THREE.Mesh(chamferBox(2.1, 2.6, 2.4, 0.35), mats.ceramicBlue);
  cabinMesh.castShadow = true; cabinMesh.receiveShadow = true;
  const cabinWin = new THREE.Mesh(chamferBox(1.5, 1.2, 0.14, 0.06), mats.warmWindow);
  cabinWin.position.set(0, 0.2, 1.22); cabin.add(cabinMesh, cabinWin);
  cabin.position.set(TX + 4.55, 15, TZ + 1.5);
  scene.add(cabin);

  // small radar dish rotating slowly on the roof corner
  const dishHolder = new THREE.Group();
  dishHolder.position.set(TX - 2.9, 64.0, TZ + 2.2);
  const dishStem = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.46, 3.8, 10), mats.trussLight);
  dishStem.position.y = 1.9; dishHolder.add(dishStem);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.32, 2.3, 18, 1, true), mats.ceramicBright);
  dish.position.y = 4.9; dish.rotation.x = 0.9; dishHolder.add(dish);
  const dishRim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 8, 28), mats.neonCyanSoft);
  dishRim.position.set(0, 5.62, 0.90); dishRim.rotation.x = 0.9 + Math.PI / 2; dishHolder.add(dishRim);
  const dishFeed = new THREE.Mesh(chamferBox(0.3, 1.4, 0.3, 0.06), mats.trussLight);
  dishFeed.position.y = 5.9; dishHolder.add(dishFeed);
  scene.add(dishHolder);

  world.updaters.push((t) => {
    radar.rotation.y = t * 1.25;
    cabin.position.y = 15 + ((t * 1.8) % 33); // slow glide up the shaft
    dishHolder.rotation.y = t * 0.35;
  });

  // sign at pod south rim facing plaza (+Z)
  b.addLabel(R, 'CONTROL 04', { bg: '#0b1c22', fg: '#f2feff', accent: '#45edff', size: 92 }, 5.2, 1.3, TX, 52.3, TZ + 9.4, { ry: 0 });
  b.addBox(R, 'steelDark', 5.7, 1.8, 0.24, TX, 52.3, TZ + 9.15, { bevel: 0.1 });
  // bolts around pod rim (instanced)
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    inst.addAt('boltRing', DETAIL_GEOM.bolt, 'steel', TX + Math.cos(a) * 11.85, 61.0, TZ + Math.sin(a) * 11.85, { ry: -a, sx: 0.8, sy: 0.6, sz: 0.8 });
    inst.addAt('boltRing', DETAIL_GEOM.bolt, 'steel', TX + Math.cos(a) * 11.62, 54.75, TZ + Math.sin(a) * 11.62, { ry: -a, sx: 0.8, sy: 0.6, sz: 0.8 });
  }
  // shaft collar bolts
  for (let k = 0; k < 4; k++) {
    const yy = 16 + k * 10, rr = 3.9 - k * 0.26;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 8;
      inst.addAt('boltRing', DETAIL_GEOM.bolt, 'steel', TX + Math.cos(a) * (rr + 0.25), yy, TZ + Math.sin(a) * (rr + 0.25), { ry: -a, sx: 0.8, sy: 0.6, sz: 0.8 });
    }
  }

  world.anchors.tower = { x: TX, z: TZ, top: 64 };
}
