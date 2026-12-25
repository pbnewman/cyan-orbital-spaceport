import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Timeline: reveal opening (0..14s) flows directly into a one-shot tour and
// settles on the final overlook.
// ---------------------------------------------------------------------------
export const CAMERA_END = 59.0;        // clip length; final overlook holds from 56.2 to 59
export const TOUR_SETTLE = 56.2;

// Position keyframes: [time, x, y, z]
const P_KEYS = [
  [0.0, 0, 168, 690],
  [4.5, 0, 157, 560],
  [8.5, 0, 139, 435],
  [11.0, 0, 113, 320],
  [13.2, 0, 66, 175],
  [15.2, 0, 36, 100],
  [17.3, 0, 16, 52],
  [18.8, 0, 8.0, 26],
  [20.4, 2, 5.2, 16],
  [22.0, 9, 3.1, 5.5],
  [23.2, 24, 2.72, 1.0],
  // taxiway -> west gate -> concourse -> boarding level -> east gate -> jet bridge
  // all z = 0 (exact straight corridor axis)
  [24.4, 38, 2.65, 0],
  [26.0, 62, 2.62, 0],
  [27.2, 86, 2.62, 0],
  [28.2, 102, 2.64, 0],
  [29.6, 124, 2.70, 0],
  [31.0, 146, 2.80, 0],
  [32.6, 158, 3.90, 0],
  [33.7, 163.8, 6.80, 0],
  [34.7, 168.4, 9.20, 0],
  [35.6, 175.0, 9.90, 0],
  [36.4, 181.5, 9.85, 0],
  [38.0, 191.0, 9.95, 0],
  [39.6, 198.5, 10.05, 0],
  [41.0, 205.0, 10.10, 0],
  // pull up outside the bridge end, past the docked shuttle nose / collar
  [41.8, 206.4, 11.6, 0],
  [42.5, 207.4, 16.2, -0.4],
  [43.3, 206.3, 22.5, -4.5],
  [44.3, 199.0, 28.5, -12.5],
  [45.3, 178.0, 34.5, -40.0],
  [46.5, 142.0, 40.0, -66.0],
  [47.7, 92.0, 43.0, -76.0],
  [48.9, 44.0, 45.0, -58.0],
  // rising orbit beside the control tower observation pod (radius ~21-25m)
  // orbit the observation pod at glass-band height, then rise to the final overlook
  [50.0, 38.0, 55.0, -12.0],
  [51.2, 45.0, 59.0, -36.0],
  [52.3, 36.0, 59.8, -62.0],
  [53.4, 12.0, 63.0, -78.0],
  [54.6, -22.0, 88.0, -82.0],
  [55.4, -24.0, 110.0, -142.0],
  [56.2, -30.0, 128.0, -205.0],
];
const CORRIDOR_ZERO_FROM = 24.4;
const CORRIDOR_ZERO_TO = 41.0;

// Look-at target keyframes: [time, x, y, z]
const T_KEYS = [
  [0.0, 0, 95, -260],
  [4.5, 0, 90, -235],
  [8.5, 0, 80, -198],
  [11.0, 0, 68, -140],
  [13.2, 0, 16, -26],
  [15.2, 0, 10, -14],
  [17.3, 0, 6, -2],
  [18.8, 0, 5.5, 0],
  [20.4, 6, 4.2, 0],
  [22.0, 18, 3.0, 0],
  [23.2, 36, 2.7, 0],
  [24.4, 58, 2.65, 0],
  [26.0, 80, 2.62, 0],
  [27.2, 100, 2.62, 0],
  [28.2, 118, 2.64, 0],
  [29.6, 140, 2.72, 0],
  [31.0, 158, 2.85, 0],
  [32.6, 168, 4.6, 0],
  [33.7, 174, 7.6, 0],
  [34.7, 181, 9.8, 0],
  [35.6, 190, 9.9, 0],
  [36.4, 198, 9.9, 0],
  [38.0, 206, 9.35, 0],
  [39.6, 210, 9.50, 0],
  [41.0, 214, 9.60, 0],
  [41.8, 200, 18, -8],
  [42.5, 188, 24, -14],
  [43.3, 172, 26, -26],
  [44.3, 156, 28, -38],
  [45.3, 120, 30, -48],
  [46.5, 84, 32, -56],
  [47.7, 40, 38, -40],
  [48.9, 8, 44, -34],
  [50.0, 0, 57, -34],
  [51.2, 0, 59.0, -34],
  [52.3, 0, 59.2, -34],
  [53.4, 0, 64.2, -34],
  [54.6, 6, 62, -10],
  [55.4, 18, 54, 84],
  [56.2, 24, 50, 154],
];

// Vertical FOV in degrees (mapped from 35mm-equivalent focal length feel)
const F_KEYS = [
  [0.0, 33.4], [4.5, 33.4], [8.5, 33.8], [11.0, 34.2], [13.2, 34.8],
  [15.2, 36.8], [17.3, 38.2], [18.8, 38.5], [20.4, 38.0], [22.0, 37.2],
  [24.4, 36.5], [27.2, 36.0], [31.0, 35.5], [33.7, 36.0], [35.6, 35.0],
  [38.0, 34.4], [41.0, 34.2], [42.5, 35.0], [44.3, 37.0], [46.5, 38.5],
  [48.9, 37.0], [50.0, 35.5], [51.2, 34.8], [52.3, 34.5], [53.4, 33.6],
  [54.6, 34.6], [55.4, 35.4], [56.2, 36.0],
];

// Build time-parameterised cubic Hermite splines (C1 in time, no arc-length
// reparameterisation). Tangents are Catmull-Rom in time; corridor z tangents
// are pinned to 0 so the trajectory stays exactly on z = 0 inside corridors.
function buildSpline(keys, dims, opts = {}) {
  const n = keys.length;
  const times = keys.map(k => k[0]);
  const vals = keys.map(k => k.slice(1, 1 + dims));
  const m = Array.from({ length: n }, () => new Array(dims).fill(0));
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      const dt = times[1] - times[0];
      for (let d = 0; d < dims; d++) m[i][d] = (vals[1][d] - vals[0][d]) / dt * (opts.startFactor ?? 1.0);
    } else if (i === n - 1) {
      const dt = times[n - 1] - times[n - 2];
      for (let d = 0; d < dims; d++) m[i][d] = (vals[n - 1][d] - vals[n - 2][d]) / dt * (opts.endFactor ?? 0.0);
    } else {
      const dt = times[i + 1] - times[i - 1];
      for (let d = 0; d < dims; d++) m[i][d] = (vals[i + 1][d] - vals[i - 1][d]) / dt;
    }
    if (opts.zeroCorridor && times[i] >= CORRIDOR_ZERO_FROM - 1e-6 && times[i] <= CORRIDOR_ZERO_TO + 1e-6) {
      // z is index 2 for vec3 splines, index 1 for vec2
      const zIdx = dims === 3 ? 2 : 1;
      m[i][zIdx] = 0;
    }
  }
  return {
    times, vals, m, dims,
    sample(t) {
      if (t <= times[0]) return vals[0].slice();
      if (t >= times[n - 1]) return vals[n - 1].slice();
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (times[mid] <= t) lo = mid; else hi = mid;
      }
      const t0 = times[lo], t1 = times[hi];
      const dt = t1 - t0;
      const u = (t - t0) / dt;
      const u2 = u * u, u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = (u3 - 2 * u2 + u) * dt;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = (u3 - u2) * dt;
      const out = new Array(dims);
      for (let d = 0; d < dims; d++) {
        out[d] = h00 * vals[lo][d] + h10 * m[lo][d] + h01 * vals[hi][d] + h11 * m[hi][d];
      }
      return out;
    },
  };
}

const posSpline = buildSpline(P_KEYS, 3, { startFactor: 1.0, endFactor: 0.0, zeroCorridor: true });
const tgtSpline = buildSpline(T_KEYS, 3, { startFactor: 1.0, endFactor: 0.0, zeroCorridor: true });
const fovSpline = buildSpline(F_KEYS, 1, { startFactor: 1.0, endFactor: 0.0 });

const _pos = new THREE.Vector3();
const _tgt = new THREE.Vector3();

/** Evaluate camera state at time t (seconds). */
export function cameraStateAt(tRaw) {
  const t = THREE.MathUtils.clamp(tRaw, 0, CAMERA_END);
  const p = posSpline.sample(t);
  const q = tgtSpline.sample(t);
  const f = fovSpline.sample(t)[0];
  _pos.set(p[0], p[1], p[2]);
  _tgt.set(q[0], q[1], q[2]);
  return { pos: _pos.clone(), target: _tgt.clone(), fov: f };
}

/** Apply camera state at t to a THREE.PerspectiveCamera. */
export function applyCameraAt(camera, t) {
  const s = cameraStateAt(t);
  camera.position.copy(s.pos);
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(s.target);
  camera.updateMatrixWorld(true);
  return s;
}

export const CHAPTERS = [
  { t0: 0.0, t1: 14.0, id: '01', title: 'WAVEFRONT REVEAL', sub: 'wireframe · clay · grayscale · full colour' },
  { t0: 14.0, t1: 23.2, id: '02', title: 'PLAZA DIVE', sub: 'central plaza & armillary pass' },
  { t0: 23.2, t1: 27.0, id: '03', title: 'TAXIWAY RUN', sub: 'straight into terminal gate 04' },
  { t0: 27.0, t1: 36.4, id: '04', title: 'TERMINAL CONCOURSE', sub: 'check-in islands · holo displays · café' },
  { t0: 36.4, t1: 41.8, id: '05', title: 'GLASS JET BRIDGE', sub: 'boarding corridor to docked shuttle' },
  { t0: 41.8, t1: 53.5, id: '06', title: 'CONTROL TOWER RISE', sub: 'pull-up past tower pod & mast' },
  { t0: 53.5, t1: 59.0, id: '07', title: 'HIGH OVERLOOK', sub: 'stargate · rocket · SkyNet · mothership · towers' },
];

export function chapterAt(t) {
  for (const c of CHAPTERS) if (t >= c.t0 && t < c.t1) return c;
  return CHAPTERS[CHAPTERS.length - 1];
}
