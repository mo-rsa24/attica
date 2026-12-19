// node shoot_html.js fig8 fig9 ... renders figN.html (the screens figures) to figN.png at 2x.
const { chromium } = require('../../../../frontend/node_modules/playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  for (const n of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 });
    await p.goto('file://' + path.resolve(n + '.html'));
    await p.screenshot({ path: n + '.png', fullPage: true });
    await p.close();
  }
  await b.close();
})();
