const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium', args:['--no-sandbox']});
  try {
    const page = await browser.newPage({baseURL:'http://pellicule',deviceScaleFactor:0.65});
    page.on('pageerror', e => {console.error(e.message); process.exitCode = 1});
    await page.goto('/titre?type=tv&id=95396');
    await page.waitForSelector('.similar-grid a');
    for (const width of [320,375,390,430,768,1024,1440,1920,2560]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      const cards = await page.evaluate(()=>[...document.querySelectorAll('.cast-grid article,.similar-grid a,.title-columns form')].every(el=>el.offsetWidth>0 && el.scrollWidth<=el.clientWidth+1));
      assert.ok(cards,'Débordement sur une carte à '+width+' px');
      if (process.env.PREVIEW && [390,1440].includes(width)) {
        await page.evaluate(async()=> {
          await document.fonts.ready;
          await Promise.all([...document.images].map(img=>{ img.loading='eager'; return img.decode().catch(()=>{}); }));
        });
        await page.screenshot({path:'/preview/severance-'+width+'.jpg',quality:85,fullPage:true});
      }
    }
    await page.click('.trailer-play');
    await page.waitForSelector('dialog[open] iframe');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog iframe',{state:'detached'});
    await page.click('.similar-grid a');
    await page.waitForSelector('.title-hero h1');
    console.log('Severance : 9 largeurs, ouverture et fermeture vidéo, navigation similaire OK');
  } finally { await browser.close(); }
})();
