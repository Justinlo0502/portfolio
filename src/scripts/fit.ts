// Display titles never break inside a word. Panchang is so wide that a long
// word ("ENGINEERING") can be wider than its column on a phone, so instead of
// letting the browser chop it, shrink that title until its longest word fits.
// Titles that already fit keep their CSS size.
//
// Runs before SplitText (motion.ts) so the line masks are cut at the final
// size, and again when web fonts finish loading or the window is resized.

const SELECTOR = '.display';
// Leave a hair of room so sub-pixel rounding never clips the last letter.
const SLACK = 0.985;

function contentWidth(el: HTMLElement) {
  const cs = getComputedStyle(el);
  return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
}

function fitOne(el: HTMLElement, probe: HTMLSpanElement) {
  el.style.removeProperty('font-size');
  el.style.removeProperty('max-width');
  const avail = contentWidth(el);
  if (avail <= 0) return;
  const cs = getComputedStyle(el);

  // A no-wrap title is one unbreakable unit; otherwise each word is.
  const text = (el.textContent ?? '').trim();
  const units = cs.whiteSpace.startsWith('nowrap') ? [text] : text.split(/\s+/);

  el.appendChild(probe);
  let widest = 0;
  for (const u of units) {
    probe.textContent = u;
    widest = Math.max(widest, probe.getBoundingClientRect().width);
  }
  probe.remove();
  if (widest <= avail) return;

  // Some titles cap their measure in ch. If the column has room, widen the
  // measure just enough for the long word and keep the size.
  const column = el.parentElement ? contentWidth(el.parentElement) : avail;
  if (column > avail) {
    el.style.maxWidth = `${Math.min(column, Math.ceil(widest) + 1)}px`;
    if (contentWidth(el) >= widest) return;
  }
  // Still too wide: pin the measure in px (so a ch cap can't shrink with the
  // type) and scale the title down until the long word fits.
  const room = contentWidth(el);
  el.style.maxWidth = `${el.clientWidth}px`;
  const size = parseFloat(cs.fontSize) * (room / widest) * SLACK;
  el.style.fontSize = `${Math.floor(size * 10) / 10}px`;
}

export function fitTitles(root: ParentNode = document) {
  const probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;';
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => fitOne(el, probe));
}

let bound = false;
let lastWidth = 0;

// Fit now, and keep fitting on font load and resize. Safe to call on every page load.
export function initFit() {
  fitTitles();
  if (bound) return;
  bound = true;
  lastWidth = window.innerWidth;
  // Registered before SplitText's own font listener, so this resolves first.
  document.fonts?.ready.then(() => fitTitles());
  window.addEventListener('resize', () => {
    // Phones fire resize when the URL bar slides; only width matters here.
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    // Synchronous on purpose: SplitText re-splits from a ResizeObserver,
    // which runs after this, so it always cuts lines at the fitted size.
    fitTitles();
  });
}
