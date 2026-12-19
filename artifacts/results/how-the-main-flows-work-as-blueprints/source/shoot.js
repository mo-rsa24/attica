// node shoot.js fig1 fig2 ... renders figN.svg to figN.png at 2x. Needs playwright from frontend/node_modules.
const { chromium } = require('../../../../frontend/node_modules/playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  for (const f of process.argv.slice(2)) {
    const svg = fs.readFileSync(f + '.svg', 'utf8');
    const m = svg.match(/width="(\d+)" height="(\d+)"/);
    const p = await b.newPage({ viewport: { width: +m[1], height: +m[2] }, deviceScaleFactor: 2 });
    await p.setContent('<html><body style="margin:0">' + svg + '</body></html>');
    await p.screenshot({ path: f + '.png' });
    await p.close();
  }
  await b.close();
})();
