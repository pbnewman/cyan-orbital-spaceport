#!/usr/bin/env node
// Deterministic frame-by-frame render of the silent one-shot tour.
// Captures the WebGL canvas as JPEG frames, then encodes 1920x1080 H.264 MP4.
// Usage: node tools/record.mjs [--w=1920 --h=1080 --fps=30 --dur=59 --q=0.94 --limit=0] [--encode=1] [--out=renders/cyan_orbital_spaceport_tour_1080p.mp4]

import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = Object.fromEntries(
  process.argv.slice(2).map(a => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), 'true'];
  })
);
const W = Number(args.w || 1920);
const H = Number(args.h || 1080);
const FPS = Number(args.fps || 30);
const DUR = Number(args.dur || 59);
const Q = Number(args.q || 0.94);
const LIMIT = Number(args.limit || 0);
const fdir = args['frames-dir'] || '/home/pnewman/.hermes/cache/scratch/cos-frames';
const out = args.out || 'renders/cyan_orbital_spaceport_tour_1080p.mp4';
const N = LIMIT > 0 ? LIMIT : Math.round(DUR * FPS);

fs.mkdirSync(fdir, { recursive: true });
for (const f of fs.readdirSync(fdir)) if (/^f_\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(fdir, f));
if (LIMIT === 0) fs.mkdirSync(path.dirname(out), { recursive: true });

const chrome = '/usr/bin/google-chrome';
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'new',
  defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
  args: [
    '--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist',
    `--use-angle=${process.env.ANGLE || 'gl-egl'}`, '--enable-webgl',
    '--disable-dev-shm-usage', '--hide-scrollbars',
    '--force-device-scale-factor=1', `--window-size=${W},${H}`,
  ],
});
const errors = [];
const t0 = Date.now();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  await page.goto('http://127.0.0.1:8123/?freeze=1&ui=0&t=0', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.__spaceport && window.__spaceport.ready === true', { timeout: 90000, polling: 150 });
  console.log(`boot ${((Date.now() - t0) / 1000).toFixed(1)}s | ${W}x${H} ${FPS}fps ${LIMIT || DUR}s`);

  for (let i = 0; i < N; i++) {
    const t = i / FPS;
    await page.evaluate((tt) => window.__spaceport.setTime(tt), t);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))));
    const dataUrl = await page.evaluate((q) => document.getElementById('view').toDataURL('image/jpeg', q), Q);
    fs.writeFileSync(path.join(fdir, `f_${String(i).padStart(6, '0')}.jpg`), Buffer.from(dataUrl.split(',')[1], 'base64'));
    if (i % 60 === 0 || i === N - 1) {
      const el = (Date.now() - t0) / 1000;
      const eta = (el / (i + 1)) * (N - i - 1);
      console.log(`frame ${i + 1}/${N} t=${t.toFixed(2)}s | ${el.toFixed(0)}s elapsed, eta ${eta.toFixed(0)}s`);
    }
  }
  const renderSec = (Date.now() - t0) / 1000;
  console.log(`captured ${N} frames in ${renderSec.toFixed(1)}s`);

  if (LIMIT === 0 && args.encode !== '0') {
    const ff = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-framerate', String(FPS), '-start_number', '0', '-i', path.join(fdir, 'f_%06d.jpg'),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an',
      out,
    ], { stdio: 'inherit' });
    if (ff.status !== 0) throw new Error('ffmpeg failed with status ' + ff.status);
    console.log(`encoded ${out} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`);
  }
  try {
    await page.waitForFunction(() => window.__spaceport.stats !== null, { timeout: 8000, polling: 150 });
    const stats = await page.evaluate(() => window.__spaceport.stats);
    console.log('INFO:', JSON.stringify(stats));
  } catch {}
  if (errors.length) console.error('ERRORS:', errors.slice(0, 20));
} finally { await browser.close(); }
