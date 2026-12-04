/*
 * What a screen does with its width. Runs inside the page, so the full-width test
 * and the sweep over every route read the same numbers.
 *
 * "Content" is what a person can see: words, fields, buttons, pictures and any box
 * with an edge or a shadow. A page-wide background alone does not count, so a
 * narrow column on a wide grey page measures as narrow.
 */
function measurePage() {
  const width = document.documentElement.clientWidth;
  const rail = document.querySelector('nav.side-rail');
  const railRight = rail ? rail.getBoundingClientRect().right : 0;
  const scope = document.querySelector('.app-content') || document.body;
  const room = document.documentElement.clientWidth - railRight;
  let left = Infinity;
  let right = -Infinity;
  const hidden = [];

  const shown = (element) => {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    }
    return true;
  };
  // A thing inside a sideways scroller or a clipping box counts only as far as that box.
  const clipped = (element, rect) => {
    let { left: a, right: b } = rect;
    for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
      if (getComputedStyle(node).overflowX !== 'visible') {
        const box = node.getBoundingClientRect();
        a = Math.max(a, box.left);
        b = Math.min(b, box.right);
      }
    }
    return [a, b];
  };
  const add = (element, rect) => {
    if (rect.width < 2 || rect.height < 2) return;
    const [a, b] = clipped(element, rect);
    if (b - a < 2) return;
    left = Math.min(left, a);
    right = Math.max(right, b);
    if (rail && a < railRight - 1) hidden.push((element.textContent || element.tagName).trim().slice(0, 50) || element.tagName);
  };

  for (const element of scope.querySelectorAll('*')) {
    if (element.closest('.sr-only, .leaflet-pane') || !shown(element)) continue;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    if (box.width < 2 || box.height < 2 || box.right <= 0 || box.left >= width) continue;
    const edged = ['Top', 'Right', 'Bottom', 'Left'].filter((side) => parseFloat(style[`border${side}Width`]) > 0
      && !/rgba\(.*, 0\)|transparent/.test(style[`border${side}Color`])).length;
    const card = (edged >= 3 || style.boxShadow !== 'none');
    if (card || /^(IMG|SVG|VIDEO|CANVAS|INPUT|SELECT|TEXTAREA|BUTTON|IFRAME)$/i.test(element.tagName)
      || element.classList.contains('leaflet-container')) add(element, box);
    for (const child of element.childNodes) {
      if (child.nodeType !== 3 || !child.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(child);
      for (const rect of range.getClientRects()) add(element, rect);
    }
  }
  const strip = document.querySelector('header.top-strip');
  const span = right > left ? right - left : 0;
  return {
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    hasRail: Boolean(rail),
    underRail: [...new Set(hidden)].slice(0, 5),
    underStrip: strip && window.scrollY === 0 && scope.getBoundingClientRect().top < strip.getBoundingClientRect().bottom - 1,
    room: Math.round(room),
    span: Math.round(span),
    share: room ? Math.round((span / room) * 1000) / 10 : 0,
  };
}

module.exports = { measurePage };
