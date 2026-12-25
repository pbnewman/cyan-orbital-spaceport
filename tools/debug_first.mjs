import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1 },
  args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', `--use-angle=${process.env.ANGLE || 'vulkan'}`, '--enable-features=Vulkan', '--enable-webgl', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
page.on('pageerror', e => console.error('pageerror', e.message));
const q = process.argv[2] || 'freeze=1&ui=0&direct=1&t=29.5';
await page.goto(`http://127.0.0.1:8123/?${q}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__spaceport && window.__spaceport.ready === true', { timeout: 60000, polling: 100 });
const d = await page.evaluate(() => document.getElementById('view').toDataURL('image/png'));
fs.writeFileSync(process.argv[3] || '/tmp/first.png', Buffer.from(d.split(',')[1], 'base64'));
const info = await page.evaluate(() => {
  const gl = document.getElementById('view').getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {stats: window.__spaceport.stats, renderer: window.__spaceport.renderer.info.render,
    gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), samples: gl.getParameter(gl.SAMPLES)};
});
console.log(JSON.stringify(info));
await browser.close();