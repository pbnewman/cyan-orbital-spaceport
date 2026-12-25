import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-angle=gl-egl', '--enable-webgl', '--ignore-gpu-blocklist', '--window-size=1280,720'],
});
const page = await browser.newPage();
await page.goto('http://127.0.0.1:8123/?freeze=1&ui=0&t=34.2', { waitUntil: 'load' });
await page.waitForFunction('window.__spaceport && window.__spaceport.ready', { timeout: 90000 });
const out = await page.evaluate(() => {
  const { scene } = window.__spaceport;
  const rows = [];
  scene.traverse((o) => {
    if (o.isMesh && o.material && String(o.material.name).startsWith('label:')) {
      const g = o.geometry;
      g.computeBoundingBox();
      const bb = g.boundingBox;
      const m = o.material;
      let imgInfo = null;
      if (m.map && m.map.image) {
        const c = m.map.image;
        const ctx = c.getContext('2d');
        const d = ctx.getImageData(0,0,c.width,c.height).data;
        let nonBg = 0, bright = 0;
        for (let i=0;i<d.length;i+=4) {
          if (d[i]>60 || d[i+1]>60 || d[i+2]>60) nonBg++;
          if (d[i]>180 && d[i+1]>180) bright++;
        }
        imgInfo = { w: c.width, h: c.height, nonBg, bright };
      }
      rows.push({
        mesh: o.name, mat: m.name, visible: o.visible, frustumCulled: o.frustumCulled,
        bs: o.material.side, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite,
        emissiveIntensity: m.emissiveIntensity, hasMap: !!m.map, hasEm: !!m.emissiveMap, imgInfo,
        bb: [bb.min.x.toFixed(1),bb.min.y.toFixed(1),bb.min.z.toFixed(1), bb.max.x.toFixed(1),bb.max.y.toFixed(1),bb.max.z.toFixed(1)],
        pos: [o.position.x.toFixed(1), o.position.y.toFixed(1), o.position.z.toFixed(1)],
        verts: g.attributes.position.count,
      });
    }
  });
  return rows.slice(0, 30);
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
