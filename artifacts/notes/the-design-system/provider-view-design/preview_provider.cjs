// Renders the provider view with a small stand-in for the canvas, clicks its main paths and audits each state.
// Usage: NODE_PATH=<node_modules> node preview_provider.cjs <this folder> <out folder> <chrome> <screens.css>
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const [, , root, out, exe, screensCss] = process.argv;
const css = fs.readFileSync(screensCss, 'utf8') + fs.readFileSync(path.join(root, 'provider.css'), 'utf8');
const source = fs.readFileSync(path.join(root, 'Provider-View.dc.html'), 'utf8');
const template = source.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1];
const script = source.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
const blank = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="45" height="25"%3E%3Crect width="45" height="25" fill="%23db2777"/%3E%3C/svg%3E';

function mount({ template, script, blank }) {
  class DCLogic { constructor(p) { this.props = p || {}; } setState(next) { Object.assign(this.state, next); draw(); } }
  const Component = new Function('DCLogic', `${script}; return Component;`)(DCLogic);
  const c = new Component({});
  window.__board = c;
  const doc = new DOMParser().parseFromString(`<body>${template}</body>`, 'text/html');
  const look = (expr, scope) => expr.trim().split('.').reduce((o, k) => (o == null ? o : o[k]), scope);
  const missing = new Set();
  const fill = (text, scope) => text.replace(/\{\{\s*([\w$.]+)\s*\}\}/g, (_, e) => { const v = look(e, scope); if (v === undefined) missing.add(e); return v == null ? '' : String(v); });
  const single = (text) => { const m = (text || '').match(/^\s*\{\{\s*([\w$.]+)\s*\}\}\s*$/); return m ? m[1] : null; };
  function walk(node, scope, parent) {
    if (node.nodeType === 3) { parent.appendChild(document.createTextNode(fill(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'helmet') return;
    if (tag === 'sc-if') { if (look(single(node.getAttribute('value')), scope)) node.childNodes.forEach((n) => walk(n, scope, parent)); return; }
    if (tag === 'sc-for') { const list = look(single(node.getAttribute('list')), scope) || []; const as = node.getAttribute('as'); list.forEach((item) => node.childNodes.forEach((n) => walk(n, { ...scope, [as]: item }, parent))); return; }
    const el = document.createElement(tag);
    let value; let focus = false;
    for (const { name, value: raw } of [...node.attributes]) {
      const hole = single(raw); const low = name.toLowerCase();
      if (low.startsWith('on')) { const fn = hole && look(hole, scope); if (typeof fn === 'function') el.addEventListener(low === 'onchange' ? 'change' : low.slice(2), fn); else missing.add(hole || name); continue; }
      if (low === 'value') { value = hole ? look(hole, scope) : raw; continue; }
      if (low === 'autofocus') { focus = true; continue; }
      el.setAttribute(name, fill(raw, scope));
    }
    if (tag === 'img' && String(el.getAttribute('src')).startsWith('/_blob')) el.src = blank;
    node.childNodes.forEach((n) => walk(n, scope, el));
    if (value !== undefined) el.value = value == null ? '' : value;
    parent.appendChild(el);
    if (focus) window.__focus = el;
  }
  function draw() {
    const host = document.getElementById('root');
    const key = document.activeElement && document.activeElement.getAttribute('aria-label');
    window.__focus = null;
    host.textContent = '';
    doc.body.childNodes.forEach((n) => walk(n, c.renderVals(), host));
    const again = key && [...host.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === key);
    if (window.__focus && !(again && again.closest('.pv-light'))) window.__focus.focus();
    else if (again) again.focus();
    window.__missing = [...missing];
  }
  draw();
}

function audit() {
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { rgb: m.slice(0, 3), a: m[3] === undefined ? 1 : m[3] }; };
  const bg = (el) => { for (let n = el; n; n = n.parentElement) { const st = getComputedStyle(n); if (st.backgroundImage !== 'none') return null; const c = parse(st.backgroundColor); if (c.a >= 0.6) return c.rgb.map((v) => v * c.a + 255 * (1 - c.a)); } return [255, 255, 255]; };
  const low = new Set();
  for (const el of document.querySelectorAll('#root *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
    const st = getComputedStyle(el); if (st.visibility === 'hidden' || !el.getClientRects().length || el.closest('[disabled]')) continue;
    const back = bg(el); if (!back) continue;
    const a = lum(parse(st.color).rgb), b = lum(back); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const px = parseFloat(st.fontSize); const large = px >= 24 || (px >= 18.66 && Number(st.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) low.add(`${el.textContent.trim().slice(0, 22)} ${ratio.toFixed(2)}`);
  }
  const controls = [...document.querySelectorAll('#root button, #root select')].filter((e) => e.getClientRects().length);
  const small = controls.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 24 || r.width < 24; }).map((e) => (e.getAttribute('aria-label') || e.textContent).slice(0, 24));
  const unnamed = controls.filter((e) => !e.getAttribute('aria-label') && !e.textContent.trim()).length;
  const broken = [...document.images].filter((i) => i.complete && !i.naturalWidth).length;
  const clipped = [...document.querySelectorAll('.pv-title h1, .btn, .pv-row b')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 20));
  return { overflowPx: document.documentElement.scrollWidth - innerWidth, low: [...low], small, unnamed, broken, clipped, missingValues: window.__missing };
}

const flows = {
  desktop: [
    ['button', 'Request Sample DJ for Fri 18:00', 'Waiting for reply'], ['button', 'Withdraw request to Sample DJ', 'Request for Fri 18:00'],
    ['button', 'Open Live set, video', '1 of 10'], ['button', 'Next photo', '2 of 10'], ['key', 'ArrowRight', '3 of 10'], ['key', 'ArrowLeft', '2 of 10'], ['key', 'Escape', 'Request for Fri 18:00'],
    ['tab', 'Posts', 'Sold out in Durban'], ['tab', 'Reviews', 'read the room'], ['tab', 'Events', 'Jazz on the Terrace'], ['tab', 'Photos', 'Request for Fri 18:00'],
    ['button', 'View Sample Hall, Rosebank', 'Holds'], ['tab', 'About', 'Virtual tour'], ['button', 'View Sample Sound Hire', 'No photos yet'], ['button', 'View Sample Live Band', 'Afro-soul'],
  ],
  phone: [
    ['button', 'Request Sample DJ for Fri 18:00', 'Waiting for reply'], ['button', 'Withdraw request to Sample DJ', 'Request for Fri 18:00'],
    ['button', 'Open Live set, video', '1 of 10'], ['button', 'Close photos', 'Photos'], ['button', 'Back to event', 'Sample Caterer'], ['button', 'View Sample Caterer', 'Catering'],
  ],
};
const states = [['event', 'full'], ['event', 'nobanner'], ['event', 'none'], ['event', 'failed'], ['event', 'loading'], ['page', 'full'], ['owner', 'full'], ['owner', 'none']];

(async () => {
  const browser = await chromium.launch({ executablePath: exe });
  const open = async (viewport) => { const page = await browser.newPage({ viewport, reducedMotion: 'reduce' }); page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message.slice(0, 120))); await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body><div id="root"></div></body></html>`); await page.evaluate(mount, { template, script, blank }); await page.waitForTimeout(120); return page; };
  for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, tablet: { width: 1000, height: 730 }, phone: { width: 390, height: 844 } })) {
    let bad = 0;
    for (const id of ['dj', 'band', 'hall', 'terrace', 'caterer', 'sound']) {
      for (const [mode, media] of states) {
        const page = await open(viewport);
        await page.evaluate(([i, m, d]) => window.__board.setState({ id: i, mode: m, media: d }), [id, mode, media]);
        await page.waitForTimeout(40);
        const a = await page.evaluate(audit);
        const faults = Object.entries(a).filter(([, v]) => (Array.isArray(v) ? v.length : v > 0));
        if (faults.length || page.errors.length) { bad += 1; if (bad <= 4) console.log(size, id, mode, media, JSON.stringify(Object.fromEntries(faults)), page.errors); }
        if (id === 'dj' || (id === 'hall' && media === 'full' && mode === 'event') || (id === 'sound' && mode === 'event' && media === 'full')) await page.screenshot({ path: path.join(out, `${size}-${id}-${mode}-${media}.png`) });
        await page.close();
      }
    }
    console.log(size, 'states checked', 6 * states.length, 'with a fault', bad);
    if (flows[size]) {
      const page = await open(viewport);
      let done = 0; const fail = [];
      for (const [role, name, see] of flows[size]) {
        try {
          if (role === 'key') await page.keyboard.press(name);
          else await page.getByRole(role, { name, exact: true }).first().click({ timeout: 2000 });
          await page.getByText(see).locator('visible=true').first().waitFor({ timeout: 1200 });
          done += 1;
        } catch (err) { fail.push(`${name} -> ${see}: ${String(err.message).split('\n')[0].slice(0, 80)}`); }
      }
      console.log(size, 'clicks', `${done}/${flows[size].length}`, fail.length ? JSON.stringify(fail) : 'clean', page.errors);
      await page.close();
    }
  }
  const lb = await open({ width: 1440, height: 900 });
  await lb.getByRole('button', { name: 'Open Sound check', exact: true }).click().catch(() => {});
  await lb.waitForTimeout(100);
  await lb.screenshot({ path: path.join(out, 'desktop-lightbox.png') });
  await lb.close();
  await browser.close();
})();
