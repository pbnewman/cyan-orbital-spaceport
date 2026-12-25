#!/usr/bin/env node
// Screenshot harness for cyan-orbital-spaceport (Puppeteer + system Chrome,
// hardware WebGL through ANGLE/Vulkan on the AMD GPU).
//
// Usage:
//   node tools/shot.mjs --t=23 --out=shots/t23.png
//   node tools/shot.mjs --times=0,6,12,23,33 --prefix=reveal --outdir=shots
//   node tools/shot.mjs --url=http://127.0.0.1:8123/ --ui=0

import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).map(a => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), 'true'];
  })
);

const W = Number(args.w || 1280);
const H = Number(args.h || 720);
const BASE = args.url || 'http://127.0.0.1:8123/';
const UI = args.ui === undefined ? '0' : args.ui;
const times = args.times
  ? args.times.split(',').map(Number)
  : [Number(args.t ?? 0)];
const outdir = args.outdir || path.dirname(args.out || 'shots/shot.png');
const prefix = args.prefix || 'shot';
fs.mkdirSync(outdir, { recursive: true });

const chrome = args.chrome || '/usr/bin/google-chrome';
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'new',
  defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
  args: [
    '--no-sandbox',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    `--use-angle=${process.env.ANGLE || 'gl-egl'}`,
    '--enable-webgl',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${W},${H}`,
  ],
});

const errors = [];
const warnings = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => { errors.push(`pageerror: ${err.message}\n${err.stack || '(no stack)'}`); });
  page.on('console', (msg) => {
    const type = msg.type();
    const text = msg.text();
    if (type === 'error') errors.push(`console.error: ${text}`);
    else if (type === 'warning') warnings.push(text);
  });
  page.on('requestfailed', (req) => {
    errors.push(`requestfailed: ${req.url()} ${req.failure()?.errorText || ''}`);
  });

  const EXTRA = args.extra ? `&${args.extra}` : '';
  const url = `${BASE}?freeze=1&ui=${UI}&t=0${EXTRA}`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  try {
    await page.waitForFunction(
      'window.__spaceport && window.__spaceport.ready === true',
      { timeout: Number(process.env.BOOT_TIMEOUT_MS || 90000), polling: 100 }
    );
  } catch (bootErr) {
    console.error('BOOT TIMEOUT / FAILURE:', bootErr.message);
    if (errors.length) { console.error('Collected ERROR logs:'); for (const e of errors.slice(0, 40)) console.error(' -', e); }
    if (warnings.length) { console.error('Collected WARN logs:'); for (const w of warnings.slice(0, 20)) console.error(' -', w); }
    try {
      const dbgState = await page.evaluate(() => ({
        ready: window.__spaceport && window.__spaceport.ready,
        scripts: [...document.scripts].map(s => s.src),
        bodyClass: document.body.className,
      }));
      console.error('State:', JSON.stringify(dbgState));
    } catch {}
    if (process.env.DEBUG_SHOT === '1') {
      const dbg = path.join(outdir, 'debug_boot.png');
      try { await page.screenshot({ path: dbg }); console.error('Debug screenshot:', dbg); } catch {}
    }
    throw bootErr;
  }

  const gpu = await page.evaluate(() => {
    const gl = window.__spaceport.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const dbg = gl.getExtension('EXT_disjoint_timestep_query');
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      drawCalls: window.__spaceport.renderer.info.render.calls,
      tris: window.__spaceport.renderer.info.render.triangles,
      meshes: window.__spaceport.world.b.buckets.size,
      buckets: window.__spaceport.world.b.buckets.size,
      wireSegs: window.__spaceport.world.b.wireSegmentCount,
      instanced: window.__spaceport.world.inst.groups.size,
    };
  });
  console.log('GPU:', gpu.renderer);
  console.log('Vendor:', gpu.vendor);
  console.log('Buckets:', gpu.buckets, '| instanced groups:', gpu.instanced, '| wire segments:', gpu.wireSegs);

  const files = [];
  for (const t of times) {
    const PRER = Number(args.prerender || 1);
    await page.evaluate((tt, n) => {
      for (let i = 0; i < n; i++) window.__spaceport.setTime(tt);
    }, t, PRER);
    await page.evaluate(() => new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)));
    }));
    const fname = args.out && times.length === 1
      ? args.out
      : path.join(outdir, `${prefix}_t${String(t).padStart(4, '0').replace('.', '_')}.png`);
    fs.mkdirSync(path.dirname(fname), { recursive: true });
    if (args.dom === '1') {
      await page.screenshot({ path: fname });
    } else {
      // Read the WebGL canvas directly. Headless Chrome/Vulkan's compositor
      // screenshot path can return tiled garbage on repeated captures in one
      // page; canvas.toDataURL() goes straight to the GPU buffer.
      const dataUrl = await page.evaluate(() => document.getElementById('view').toDataURL('image/png'));
      const b64 = dataUrl.split(',')[1];
      fs.writeFileSync(fname, Buffer.from(b64, 'base64'));
    }
    const st = await page.evaluate(() => {
      const s = window.__spaceport;
      const gl = s.renderer.getContext();
      return {
        calls: s.renderer.info.render.calls,
        tris: s.renderer.info.render.triangles,
        revealR: s.revealUniforms.uRvRadius.value,
        cam: s.camera.position.toArray().map(n => +n.toFixed(2)),
        fov: +s.camera.fov.toFixed(2),
      };
    });
    files.push(fname);
    console.log(`t=${t}s -> ${fname} | calls=${st.calls} tris=${st.tris} radius=${st.revealR.toFixed(0)} cam=${st.cam.join(',')} fov=${st.fov}`);
  }

  try {
    await page.waitForFunction(() => window.__spaceport.stats !== null, { timeout: 8000, polling: 150 });
  } catch {}
  const stats = await page.evaluate(() => ({ stats: window.__spaceport.stats || null, last: window.__spaceport.renderer.info.render }));
  console.log('INFO:', JSON.stringify(stats.stats));
  console.log('GPU2:', process.env.ANGLE || 'gl-egl');
  if (warnings.length) {
    console.log('WARNINGS:', warnings.slice(0, 12).join(' | '));
  }
} finally {
  await browser.close();
  if (errors.length) {
    console.error('ERRORS:');
    for (const e of errors.slice(0, 40)) console.error(' -', e);
    process.exitCode = 2;
  }
}