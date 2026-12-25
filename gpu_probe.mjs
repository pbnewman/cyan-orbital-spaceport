import puppeteer from 'puppeteer-core';
const flagsets = [
  ['--headless=new','--no-sandbox','--enable-gpu','--ignore-gpu-blocklist','--use-angle=gl-egl','--enable-webgl'],
  ['--headless=new','--no-sandbox','--enable-gpu','--ignore-gpu-blocklist','--use-angle=vulkan','--enable-features=Vulkan'],
  ['--headless=new','--no-sandbox','--enable-gpu','--ignore-gpu-blocklist','--use-angle=gl','--disable-gpu-sandbox'],
  ['--headless=new','--no-sandbox','--disable-gpu','--use-angle=swiftshader'],
];
for (const args of flagsets){
  try {
    const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:false, args});
    const p = await b.newPage();
    await p.goto('file:///tmp/webgl_test.html');
    await new Promise(r=>setTimeout(r,1200));
    console.log(args[4]||args[3], '=>', await p.evaluate(()=>document.body.textContent));
    await b.close();
  } catch(e){ console.log('FAIL', args[2], e.message.slice(0,300)); }
}
