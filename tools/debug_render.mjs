import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1 },
  args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan', '--enable-webgl', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
page.on('pageerror', e => console.error('pageerror', e.message));
const mode = process.argv[2] || 'direct=1&noupd=1';
const url = `http://127.0.0.1:8123/?freeze=1&ui=0&t=0&${mode}`;
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__spaceport && window.__spaceport.ready === true', { timeout: 60000, polling: 100 });
const cap = async (label) => {
  const d = await page.evaluate(() => document.getElementById('view').toDataURL('image/png'));
  fs.writeFileSync(`/tmp/dbg_${label}.png`, Buffer.from(d.split(',')[1], 'base64'));
  console.log('captured', label);
};
await page.evaluate(() => window.__spaceport.setTime(29.5)); await cap('a');
await page.evaluate(() => window.__spaceport.render()); await cap('b');
await page.evaluate(() => window.__spaceport.render()); await cap('c');
await page.evaluate(() => window.__spaceport.setTime(29.5)); await cap('d');
await page.evaluate(() => window.__spaceport.render()); await cap('e');
await browser.close();
