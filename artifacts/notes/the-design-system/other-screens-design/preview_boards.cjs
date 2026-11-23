// Renders the design boards with a small local stand-in for the canvas, so they can be looked at headless.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = process.argv[2];
const out = process.argv[3];
const exe = process.argv[4];
const logo = process.argv[5];
const boards = process.argv[6].split(',');
const sizes = process.env.TABLET ? { tablet: { width: 1000, height: 730 }, small: { width: 870, height: 730 } } : { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const setups = {
  'My-Work': process.env.SELECT_MARKET ? 'c.renderVals().rows[3].pick();' : '',
  'Provider-Work': 'c.renderVals().requests[0].openPropose();',
  Workspace: "c.renderVals().days[5].slots[8].pick(); c.renderVals().onPopName({ target: { value: 'Afrobeat Summer Fest' } }); c.renderVals().onPopGuests({ target: { value: '200' } }); c.renderVals().onPopEnd({ target: { value: '23:00' } }); c.renderVals().popContinue(); c.renderVals().on.description({ target: { type: 'text', value: 'An evening of Afrobeat.' } }); c.renderVals().sAbout.next(); c.renderVals().sWhere.next(); c.renderVals().artistRows[0].preview({ target: { value: 'counter' } }); c.renderVals().serviceRows[0].preview({ target: { value: 'approved' } });",
  Availability: '',
};


const flows = {
  'My-Work': [['tab', /Needs you/, 'Sunday Market'], ['tab', /^Requests/, 'Sample Sound Hire'], ['tab', /^Bookings/, 'Sample Terrace'], ['tab', /^All/, 'Comedy Night'], ['button', /Comedy Night/, "Who's taking part"], ['button', /^Cancel, Sample Hall/, 'Yes, cancel'], ['button', /^Yes, cancel/, 'Cancelled']],
  'Event-Page': [['button', 'One ticket more', 'R 300'], ['button', /Reserve 2 tickets/, 'View my tickets']],
  'Provider-Work': [['button', /^Propose a new time, Afrobeat/, 'Send new time'], ['button', /^Send new time/, 'New time proposed'], ['button', /^Accept, Garden/, 'Previous requests'], ['tab', /^Bookings/, 'Past bookings'], ['tab', /^Calendar/, 'Next 30 days'], ['tab', /^My bookings/, 'Corporate Year End']],
  Availability: [['button', /^Add window/, 'overlaps'], ['button', /Blackout dates/, 'Add blackout'], ['button', /Your profile/, 'Display name'], ['button', /How you take bookings/, 'Booking mode'], ['button', /^Save and go/, 'Saved']],
  'My-Tickets': [['button', /Afrobeat Summer Fest/, 'In the app this opens']],
};
function audit() {
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { rgb: m.slice(0, 3), a: m[3] === undefined ? 1 : m[3] }; };
  const bg = (el) => { for (let n = el; n; n = n.parentElement) { const st = getComputedStyle(n); if (st.backgroundImage !== 'none') return null; const c = parse(st.backgroundColor); if (c.a >= 0.99) return c.rgb; } return [255, 255, 255]; };
  const low = new Set();
  for (const el of document.querySelectorAll('#root *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
    const st = getComputedStyle(el); if (st.visibility === 'hidden' || el.getClientRects().length === 0 || el.closest('[disabled]')) continue;
    const back = bg(el); if (!back) continue;
    const a = lum(parse(st.color).rgb), b = lum(back); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const px = parseFloat(st.fontSize); const large = px >= 24 || (px >= 18.66 && Number(st.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) low.add(`${el.textContent.trim().slice(0, 24)} ${ratio.toFixed(2)}`);
  }
  const controls = [...document.querySelectorAll('#root button, #root input, #root select, #root textarea')].filter((e) => e.getClientRects().length && e.type !== 'checkbox');
  const small = controls.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 24 || r.width < 24; }).map((e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).slice(0, 24));
  const unnamed = controls.filter((e) => { if (e.getAttribute('aria-label') || e.textContent.trim()) return false; if (e.id && document.querySelector(`label[for="${e.id}"]`)) return false; return !e.closest('label'); }).map((e) => e.outerHTML.slice(0, 70));
  return { lowContrast: [...low], under24px: small, unnamed };
}

function mount({ template, script, logoData, setup }) {
  class DCLogic { constructor(p) { this.props = p || {}; } setState(next) { Object.assign(this.state, next); draw(); } }
  const Component = new Function('DCLogic', `${script}; return Component;`)(DCLogic);
  const c = new Component({});
  const doc = new DOMParser().parseFromString(`<body>${template}</body>`, 'text/html');
  const look = (expr, scope) => expr.trim().split('.').reduce((o, k) => (o == null ? o : o[k]), scope);
  const fill = (text, scope) => text.replace(/\{\{\s*([\w$.]+)\s*\}\}/g, (_, e) => { const v = look(e, scope); return v == null ? '' : String(v); });
  const single = (text) => { const m = text.match(/^\s*\{\{\s*([\w$.]+)\s*\}\}\s*$/); return m ? m[1] : null; };
  function walk(node, scope, parent) {
    if (node.nodeType === 3) { parent.appendChild(document.createTextNode(fill(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'helmet') return;
    if (tag === 'sc-if') { if (look(single(node.getAttribute('value')), scope)) node.childNodes.forEach((n) => walk(n, scope, parent)); return; }
    if (tag === 'sc-for') {
      const list = look(single(node.getAttribute('list')), scope) || [];
      const as = node.getAttribute('as');
      list.forEach((item) => node.childNodes.forEach((n) => walk(n, { ...scope, [as]: item }, parent)));
      return;
    }
    const el = document.createElement(tag);
    let value;
    for (const { name, value: raw } of [...node.attributes]) {
      const hole = single(raw);
      const low = name.toLowerCase();
      if (low.startsWith('on')) { const fn = hole && look(hole, scope); if (typeof fn === 'function') el.addEventListener(low === 'onchange' ? 'change' : low.slice(2), fn); continue; }
      if (low === 'value') { value = hole ? look(hole, scope) : raw; continue; }
      if (['checked', 'disabled', 'autofocus', 'multiple'].includes(low)) { if (hole ? look(hole, scope) : true) el.setAttribute(low, ''); continue; }
      el.setAttribute(name, fill(raw, scope));
    }
    if (tag === 'img') el.src = logoData;
    node.childNodes.forEach((n) => walk(n, scope, el));
    if (value !== undefined) el.value = value == null ? '' : value;
    parent.appendChild(el);
  }
  function draw() {
    const host = document.getElementById('root');
    host.textContent = '';
    const vals = c.renderVals();
    doc.body.childNodes.forEach((n) => walk(n, vals, host));
  }
  draw();
  if (setup) new Function('c', setup)(c);
  draw();
  const over = document.documentElement.scrollWidth - window.innerWidth;
  const clipped = [...document.querySelectorAll('button, .chip, .item-name, .page-title')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length;
  return { horizontalOverflowPx: over, clippedElements: clipped, height: document.documentElement.scrollHeight };
}

(async () => {
  const logoData = `data:image/png;base64,${fs.readFileSync(logo).toString('base64')}`;
  const css = fs.readFileSync(path.join(root, process.env.CSS || 'screens.css'), 'utf8');
  const browser = await chromium.launch({ executablePath: exe });
  for (const board of boards) {
    const source = fs.readFileSync(path.join(root, `${board}.dc.html`), 'utf8');
    const template = source.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1];
    const script = source.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
    for (const [name, viewport] of Object.entries(sizes)) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body><div id="root"></div></body></html>`);
      const stats = await page.evaluate(mount, { template, script, logoData, setup: setups[board] || '' });
      await page.screenshot({ path: path.join(out, `${board}-${name}.png`) });
      if (board === 'Workspace' && name === 'tablet') {
        await page.evaluate(() => { const c = document.querySelector('[data-slot="0-18"]'); return c && c.focus(); });
        const r = await page.evaluate(() => [...document.querySelectorAll('.slot')].filter((e) => e.tabIndex === 0).length);
        console.log('slot tab stops', r);
      }
      console.log(board, name, JSON.stringify(stats), errors.length ? errors : 'no errors');
      if (process.env.FLOW) {
        const test = await browser.newPage({ viewport, reducedMotion: 'reduce' });
        const bad = [];
        test.on('pageerror', (e) => bad.push(e.message));
        await test.setContent(`<!doctype html><html><head><style>${css}</style></head><body><div id="root"></div></body></html>`);
        await test.evaluate(mount, { template, script, logoData, setup: '' });
        const a = await test.evaluate(audit);
        let passed = 0;
        for (const [role, name, see] of flows[board] || []) {
          try {
            await test.getByRole(role, { name }).first().click({ timeout: 2500 });
            await test.getByText(see).first().waitFor({ timeout: 1500 });
            passed += 1;
          } catch (err) { bad.push(`${String(name)} -> ${see}: ${String(err.message).split('\n').find((l) => /intercepts|Timeout|waiting for/.test(l)) || ''}`.slice(0, 170)); }
        }
        console.log('FLOW', board, name, `${passed}/${(flows[board] || []).length} clicks`, JSON.stringify(a), bad.length ? JSON.stringify(bad) : 'clean');
        await test.close();
      }
      await page.close();
    }
  }
  await browser.close();
})();
