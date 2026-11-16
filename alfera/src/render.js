const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, '_geom.json')));
const url = f => 'file://' + f;
(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage();
  await pg.goto(url(path.join(ROOT, 'output/alfera-dieline.html'))); await pg.waitForTimeout(300);
  await pg.pdf({ path: path.join(ROOT, 'output/alfera-dieline.pdf'), width: G.PAGE_W + 'mm', height: G.PAGE_H + 'mm', printBackground: true });
  const scale = 12; // px/mm
  const ctx = await br.newContext({ viewport: { width: Math.ceil(G.PAGE_W * 96 / 25.4), height: Math.ceil(G.PAGE_H * 96 / 25.4) }, deviceScaleFactor: scale * 25.4 / 96 });
  const p2 = await ctx.newPage();
  await p2.goto(url(path.join(ROOT, 'output/alfera-dieline.html'))); await p2.waitForTimeout(300);
  await p2.screenshot({ path: path.join(ROOT, 'output/alfera-dieline.png') });
  await p2.goto(url(path.join(__dirname, '_art.html'))); await p2.waitForTimeout(300);
  await p2.screenshot({ path: path.join(__dirname, '_art.png') });
  await br.close(); console.log('rendered');
})();
