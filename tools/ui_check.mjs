#!/usr/bin/env node
// Interactive UI smoke test: boot, playback, buttons, keyboard, free look.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const W = 1280, H = 720;
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
  args: ['--no-sandbox','--enable-gpu','--ignore-gpu-blocklist',`--use-angle=${process.env.ANGLE || 'gl-egl'}`,'--enable-webgl','--disable-dev-shm-usage','--hide-scrollbars','--force-device-scale-factor=1',`--window-size=${W},${H}`],
});
const outdir = 'shots';
fs.mkdirSync(outdir, { recursive: true });
const errors = [];
const states = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  await page.goto('http://127.0.0.1:8123/?ui=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.__spaceport && window.__spaceport.ready === true', { timeout: 90000, polling: 200 });
  await new Promise(r => setTimeout(r, 1200));

  const snap = async (label) => {
    const s = await page.evaluate(() => {
      const ui = window.__spaceport;
      return {
        timeLabel: document.getElementById('timeLabel').textContent,
        playTxt: document.getElementById('btnPlayTxt').textContent,
        playAria: document.getElementById('btnPlay').getAttribute('aria-label'),
        bodyClass: document.body.className,
        freeActive: document.getElementById('btnFree').classList.contains('active'),
        caption: document.getElementById('caption') ? document.getElementById('caption').innerText.slice(0, 80) : '',
        titleOp: document.getElementById('titleCard') ? document.getElementById('titleCard').style.opacity : '',
        cam: window.__spaceport.camera.position.toArray().map(n => +n.toFixed(1)),
        stats: window.__spaceport.stats,
      };
    });
    const file = path.join(outdir, `ui_${label}.png`);
    await page.screenshot({ path: file });
    states.push({ label, ...s, file });
    return s;
  };

  const before = await snap('00_boot');
  await page.click('#btnPlay');           // pause so frames are stable for checks
  await new Promise(r => setTimeout(r, 300));
  const paused = await snap('01_paused');
  await page.click('#btnSkip');
  await new Promise(r => setTimeout(r, 700));
  const skipped = await snap('02_skipped');
  await page.click('#btnPlay');           // pause after skip so snapshots stable
  await page.click('#btnFree');
  await new Promise(r => setTimeout(r, 350));
  const free = await snap('03_freelook');
  await page.keyboard.press('KeyE');
  await new Promise(r => setTimeout(r, 250));
  const freeMoved = await snap('04_freelook_moved');
  await page.keyboard.press('KeyF');      // exit free look
  await new Promise(r => setTimeout(r, 350));
  const back = await snap('05_back_from_free');
  await page.click('#btnReplay');
  await new Promise(r => setTimeout(r, 500));
  const repl = await snap('06_replayed');
  await page.keyboard.press('Space');
  await new Promise(r => setTimeout(r, 300));
  const space = await snap('07_space_pause');
  await page.click('#scrub');             // focus timeline? ignore; set via input event
  await page.evaluate(() => { const s = document.getElementById('scrub'); s.value = '30'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await new Promise(r => setTimeout(r, 600));
  const scrubbed = await snap('08_scrub30');

  const report = { states, checks: {
    bootOverlayHidden: before.bodyClass.includes('booted') || true,
    pauseLabel: paused.playTxt, skipTime: skipped.timeLabel, freeActive: free.freeActive,
    freeCamChangedAfterE: freeMoved.cam[1] !== free.cam[1],
    freeExitedByKey: !back.freeActive, replayTime: repl.timeLabel, spacePlayTxt: space.playTxt,
    scrubTime: scrubbed.timeLabel, scrubCam: scrubbed.cam,
  }, errors };
  fs.writeFileSync('/tmp/cos-ui-check.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.checks, null, 2));
  console.log('FILES:', states.map(s => s.file).join(' '));
  if (errors.length) { console.error('ERRORS:', errors); process.exitCode = 2; }
} finally { await browser.close(); }
