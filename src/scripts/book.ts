// The After hours bookshelf (src/pages/outside/index.astro).
//
// Everything is HTML and CSS, so the shelf is on screen with the page. A click
// (or Enter on a spine) takes the book off the shelf: it lifts, turns to face
// you and opens. The inside cover holds the hobby's photo; the first page is the
// hobby's own page, the real thing (fetched and laid out at full screen width),
// scaled down to fit the page. Scrolling then grows that page until it fills the
// screen, at which point it looks exactly like the hobby page, and we navigate
// there with no fade: the morph is the transition.
//
// Coming back (the "After hours" link, or scrolling up past the top of a hobby
// page) runs it backwards: the hobby page shrinks into the book, the book closes
// and goes back into its gap. Reduced motion skips straight to the pages.
import { gsap } from 'gsap';
import { navigate } from 'astro:transitions/client';
import { holdScroll } from './motion';
import { play, preloadBookSounds } from './sound';

const KEY = 'after-hours-book';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pathOf = (id: string) => `/outside/${id}/`;
const hobbySlug = () => location.pathname.match(/^\/outside\/([^/]+)\/?$/)?.[1] ?? null;
const spineFor = (id: string) =>
  document.querySelector<HTMLElement>(`[data-bookcase] [data-book="${CSS.escape(id)}"]`);

let bound = false;
let busy = false;

/* ---------- the hobby page in miniature ---------- */

// Fetched hobby pages, started on hover or focus so the page is ready by the time the book opens.
const pages = new Map<string, Promise<Document | null>>();
function fetchPage(id: string): Promise<Document | null> {
  let p = pages.get(id);
  if (!p) {
    p = fetch(pathOf(id))
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((html) => new DOMParser().parseFromString(html, 'text/html'))
      .catch(() => { pages.delete(id); return null; });
    pages.set(id, p);
  }
  return p;
}

// Each book's miniature, built ahead of time while the shelf sits idle, so taking a
// book down never has to stop for it (laying a page out takes a moment).
const minis = new Map<string, Promise<HTMLElement | null>>();
function prepMini(id: string): Promise<HTMLElement | null> {
  let m = minis.get(id);
  if (!m) { m = fetchPage(id).then((doc) => (doc ? miniFromFetched(doc) : null)); minis.set(id, m); }
  return m;
}

// What a hobby page shows at the top: the masthead and the first three bands
// (title, cover photo, story). Enough to fill any screen.
function topOf(doc: Document): HTMLElement[] {
  const out: HTMLElement[] = [];
  const mast = doc.querySelector<HTMLElement>('body > header.mast');
  if (mast) out.push(mast);
  const main = doc.querySelector('main');
  if (main) out.push(...([...main.children].slice(0, 3) as HTMLElement[]));
  return out;
}

function tidy(root: HTMLElement) {
  root.querySelectorAll('[popover], .bk-up').forEach((n) => n.remove());
  root.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  // A copy must not share the real masthead's view-transition name.
  root.querySelectorAll('[data-astro-transition-scope]').forEach((n) => n.removeAttribute('data-astro-transition-scope'));
  // Nor may the page's scripts pick it up (titles splitting in again, scenes, reels):
  // drop every data- hook but Astro's scoped-style marks.
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const a of [...el.attributes]) if (a.name.startsWith('data-') && !a.name.startsWith('data-astro-cid')) el.removeAttribute(a.name);
  }
  root.querySelectorAll('img').forEach((im) => { im.loading = 'eager'; });
  root.setAttribute('inert', '');
  root.setAttribute('aria-hidden', 'true');
}

// Measurements of a miniature, taken while it is laid out at full width: the
// masthead's height and the opener's natural height (what it is on the real page).
type Meta = { mastH: number; natH: number };
const metas = new WeakMap<HTMLElement, Meta>();
function measure(root: ParentNode): Meta {
  return {
    mastH: root.querySelector<HTMLElement>('header.mast')?.offsetHeight ?? 0,
    natH: root.querySelector<HTMLElement>('.opener')?.offsetHeight ?? 0,
  };
}
const openerOf = (mini: HTMLElement) => mini.querySelector<HTMLElement>('.opener');

// From a fetched page: its stylesheets come along as <link>s, ready before we show it.
async function miniFromFetched(doc: Document): Promise<HTMLElement> {
  const mini = document.createElement('div');
  mini.className = 'bk-mini';
  const loads: Promise<unknown>[] = [];
  doc.head.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style').forEach((n) => {
    const c = document.importNode(n, true) as HTMLElement;
    if (c instanceof HTMLLinkElement) loads.push(new Promise((r) => { c.onload = c.onerror = r; }));
    mini.appendChild(c);
  });
  for (const n of topOf(doc)) mini.appendChild(document.importNode(n, true));
  tidy(mini);
  // Park it off screen so the styles load and the photos decode.
  mini.style.cssText = `position:fixed;left:-99999px;top:0;width:${pageW()}px`;
  document.body.appendChild(mini);
  await Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, 1500))]);
  await Promise.race([
    Promise.all([...mini.querySelectorAll('img')].map((im) => im.decode().catch(() => {}))),
    new Promise((r) => setTimeout(r, 1200)),
  ]);
  metas.set(mini, measure(mini));
  mini.remove();
  mini.style.cssText = '';
  return mini;
}

// From the live hobby page (on the way back): the page is leaving anyway, so
// its top is moved, not copied. Photos stay decoded and the scene keeps its
// pixels, so nothing blinks. Its CSS is copied as text, so the moved nodes are
// styled on the very first frame after the shelf page replaces this one.
function miniFromLive(): HTMLElement {
  const mini = document.createElement('div');
  mini.className = 'bk-mini';
  let css = '';
  for (const sheet of [...document.styleSheets]) {
    try { for (const r of [...sheet.cssRules]) css += r.cssText + '\n'; } catch { /* cross-origin */ }
  }
  const style = document.createElement('style');
  style.textContent = css;
  mini.appendChild(style);
  metas.set(mini, measure(document));
  for (const n of topOf(document)) mini.appendChild(n);
  tidy(mini);
  return mini;
}

/* ---------- the book ---------- */

// narrow: phones and small tablets. The book opens on one big page (the cover
// swings away) instead of a two-page spread squeezed to half the screen each.
type Geo = { W: number; H: number; cx: number; cy: number; narrow: boolean };
// The page's own width, without a scrollbar (html keeps a stable gutter).
const pageW = () => document.documentElement.clientWidth || innerWidth;

function geo(): Geo {
  const vw = pageW(), vh = innerHeight;
  const narrow = !matchMedia('(min-width: 861px)').matches;
  // The open spread is two pages wide: keep it inside the screen with a margin.
  // Narrow screens show one page, as wide as the screen allows.
  const W = Math.round(narrow
    ? Math.min(440, vw - 40, (vh * 0.72) / 1.45)
    : Math.min(330, (vw - 36) / 2, (vh * 0.66) / 1.45));
  return { W, H: Math.round(W * 1.45), cx: vw / 2, cy: vh / 2, narrow };
}

// x, y: the book's top-left on screen; k: its scale; lid: cover angle (0 shut,
// 1 open); face: 0 shows the spine, 1 the cover; p: how far the page has grown.
// ly: an extra lift while it leaves the row; pe: p is already eased (the opening sets its own curve).
type State = { x: number; y: number; k: number; lid: number; face: number; p: number; ly?: number; pe?: boolean };
const growOf = (s: State) => (s.pe ? s.p : ease(s.p));

interface Open {
  id: string;
  stage: HTMLElement;
  bk: HTMLElement;
  page: HTMLElement;
  lid: HTMLElement;
  spine: HTMLElement;
  mini: HTMLElement | null;
  g: Geo;
  s: State;
  spineW: number;
  /** Wide screens: the miniature spans both pages of the open book (photo page + title page). */
  spread: boolean;
  wrap: HTMLElement | null;     // holds the miniature across the spread
  mirror: HTMLElement | null;   // the same miniature on the inside of the cover
  veil: HTMLElement | null;
}
let book: Open | null = null;

const ease = gsap.parseEase('power2.inOut');

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
// How far the masthead has opened up, over the last part of the grow.
const mastIn = (e: number) => { const t = Math.max(0, Math.min(1, (e - 0.6) / 0.4)); return t * t * (3 - 2 * t); };

function render(b: Open) {
  const { g, s, bk, lid, spine, page } = b;
  const vw = pageW(), vh = innerHeight;
  let { x, y, k } = s;
  y += s.ly ?? 0;
  let ph = g.H;
  const meta = b.mini ? metas.get(b.mini) : undefined;
  if (b.spread && b.mini && b.wrap && meta) {
    // The whole spread (inside cover + first page) grows to the screen, and the
    // opener inside it reflows from the book's proportions to the page's own.
    const e = s.p > 0 ? growOf(s) : 0;
    const left0 = s.x - g.W, top0 = s.y;
    const left = lerp(left0, 0, e), top = lerp(top0, 0, e);
    const w = lerp(2 * g.W * s.k, vw, e);
    const hView = lerp(g.H * s.k, vh, e);
    if (s.p > 0) { k = w / (2 * g.W); x = left + g.W * k; y = top; }
    const sc = w / vw;                                   // the miniature's scale on screen
    // In the book there's no masthead: it opens up over the last stretch.
    const mh = meta.mastH * mastIn(e);
    const h0 = (g.H * s.k) / ((2 * g.W * s.k) / vw);
    const openerH = lerp(h0, meta.natH, e);
    const op = openerOf(b.mini);
    if (op) { op.style.height = `${openerH}px`; op.style.minHeight = '0'; }
    ph = Math.max(sc * (mh + openerH), hView) / k;
    b.wrap.style.height = `${ph}px`;
    b.mini.style.transform = `scale(${(2 * g.W) / vw})`;
    // Until the cover is fully open its inside shows the left half (the mirror);
    // once it's open the miniature takes the whole spread and the cover steps aside.
    const open = s.lid >= 0.999;
    b.wrap.style.clipPath = open ? 'none' : 'inset(0 0 0 50%)';
    lid.style.visibility = open ? 'hidden' : 'visible';
  } else if (s.p > 0) {
    // The page (right half of the spread) grows from its place to the whole screen.
    const e = growOf(s);
    const left = lerp(openX(g), 0, e);
    const top = lerp(g.cy - g.H / 2, 0, e);
    const w = lerp(g.W, vw, e);
    const h = lerp(g.H, vh, e);
    x = left; y = top; k = w / g.W;
    ph = Math.max(g.H, h / k);
  }
  bk.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
  page.style.setProperty('--ph', `${ph}px`);
  // In the book the page is a magazine page: the site's masthead only comes in
  // over the last stretch, as the page becomes the website.
  if (b.mini) {
    const m = b.mini.querySelector<HTMLElement>('header.mast');
    const meta2 = metas.get(b.mini);
    if (m && meta2) {
      const f = mastIn(growOf(s));
      // The bar itself stays solid paper (a half-transparent bar would tint); only its words fade.
      m.style.setProperty('--mast-in', String(f));
      m.style.height = f >= 1 ? '' : `${meta2.mastH * f}px`;
      m.style.overflow = f >= 1 ? '' : 'hidden';
      m.style.paddingBlock = f >= 1 ? '' : '0';
    }
  }
  // The room dims behind the book while it's out.
  if (b.veil) b.veil.style.opacity = String(Math.min(1, s.face * 1.2));
  page.style.setProperty('--bk-fold', String(1 - Math.min(1, s.p * 3)));
  // The cover swings open about its left edge; turning to face you, it comes in from edge-on.
  const turn = (1 - s.face) * 78;
  lid.style.transform = `rotateY(${-180 * s.lid + turn}deg)`;
  // One-page books (phones): the cover swings toward you and is gone by the time it's edge-on.
  const away = g.narrow ? Math.max(0, Math.min(1, (s.lid - 0.4) / 0.12)) : 0;
  lid.style.opacity = String(Math.min(1, s.face * 2.2) * (1 - away));
  spine.style.opacity = String(Math.max(0, 1 - s.face * 2.5));
  spine.style.width = `${b.spineW}px`;
  // The first page only shows once the cover starts to open.
  const show = s.lid > 0.001 ? '1' : '0';
  page.style.opacity = show;
  if (b.wrap) b.wrap.style.opacity = show;
  if (b.mini && !b.spread) {
    const mw = parseFloat(b.mini.style.width) || vw;
    b.mini.style.transform = `scale(${g.W / mw})`;
  }
}

function build(id: string): Open | null {
  const spine = spineFor(id);
  const tpl = document.querySelector<HTMLTemplateElement>(`template[data-book-tpl="${CSS.escape(id)}"]`);
  if (!spine || !tpl) return null;
  const g = geo();
  const stage = document.createElement('div');
  stage.className = 'bk-stage';
  stage.setAttribute('aria-hidden', 'true');
  // The cloth texture lives on the section; carry it over.
  const cloth = spine.closest<HTMLElement>('section')?.style.getPropertyValue('--cloth');
  if (cloth) stage.style.setProperty('--cloth', cloth);
  const veil = document.createElement('div');
  veil.className = 'bk-veil';
  stage.appendChild(veil);
  stage.appendChild(tpl.content.cloneNode(true));
  document.body.appendChild(stage);
  const bk = stage.querySelector<HTMLElement>('.bk')!;
  bk.style.setProperty('--bw', `${g.W}px`);
  bk.style.setProperty('--bh', `${g.H}px`);
  const bs = bk.querySelector<HTMLElement>('.bk-spine')!;
  // Spine type at the same size as on the shelf.
  const cs = getComputedStyle(spine.querySelector('.st')!);
  const r = spine.getBoundingClientRect();
  const sc = r.height / g.H;
  bs.querySelector<HTMLElement>('.st')!.style.fontSize = `${parseFloat(cs.fontSize) / sc}px`;
  bs.querySelector<HTMLElement>('.au')!.style.fontSize = `${parseFloat(getComputedStyle(spine.querySelector('.au')!).fontSize) / sc}px`;
  bs.querySelector<HTMLElement>('.jl')!.style.fontSize = `${parseFloat(getComputedStyle(spine.querySelector('.jl')!).fontSize) / sc}px`;
  const spineW = r.width / sc;
  const b: Open = {
    id, stage, bk, g, spineW,
    page: bk.querySelector<HTMLElement>('.bk-page')!,
    lid: bk.querySelector<HTMLElement>('.bk-lid')!,
    spine: bs,
    mini: null,
    spread: false, wrap: null, mirror: null,
    veil: stage.querySelector<HTMLElement>('.bk-veil'),
    s: { ...onShelf(r, g), lid: 0, face: 0, p: 0 },
  };
  return b;
}

// Where the open book's first page sits: right of centre beside the open cover, or centred alone.
const openX = (g: Geo) => (g.narrow ? g.cx - g.W / 2 : g.cx);
const onShelf = (r: DOMRect, g: Geo) => ({ x: r.left, y: r.top, k: r.height / g.H });

function setMini(b: Open, mini: HTMLElement) {
  b.mini = mini;
  const vw = pageW();
  mini.style.width = `${vw}px`;
  // Wide screens get the magazine spread: the opener's photo page on the inside
  // of the cover, its title page on the first page.
  b.spread = matchMedia('(min-width: 861px)').matches && !!openerOf(mini) && !!metas.get(mini);
  if (!b.spread) { b.page.querySelector('.bk-mini')?.replaceWith(mini); return; }
  b.page.querySelector('.bk-mini')?.remove();
  const wrap = document.createElement('div');
  wrap.className = 'bk-spread';
  wrap.appendChild(mini);
  b.bk.insertBefore(wrap, b.lid);
  b.wrap = wrap;
  // The inside of the cover: a copy, cut to the left page.
  const inside = b.bk.querySelector<HTMLElement>('.bk-inside')!;
  const mirror = mini.cloneNode(true) as HTMLElement;
  const meta = metas.get(mini)!;
  const op = openerOf(mirror);
  if (op) { op.style.height = `${b.g.H / ((2 * b.g.W) / vw)}px`; op.style.minHeight = '0'; }
  const mm = mirror.querySelector<HTMLElement>('header.mast');
  if (mm) mm.style.display = 'none';
  mirror.style.transform = `scale(${(2 * b.g.W) / vw})`;
  inside.replaceChildren(mirror);
  inside.classList.add('mirrored');
  b.mirror = mirror;
}

function drop(b: Open | null) {
  if (!b) return;
  gsap.killTweensOf(b.s);
  b.stage.remove();
  if (book === b) book = null;
}

/* ---------- open, read in, put back ---------- */

async function take(id: string) {
  const href = pathOf(id);
  if (reduced()) { navigate(href); return; }
  const b = build(id);
  if (!b) { navigate(href); return; }
  busy = true;
  book = b;
  preloadBookSounds();
  const spine = spineFor(id)!;
  spine.classList.add('gone');
  try { sessionStorage.setItem(KEY, id); } catch {}
  render(b);
  const pageReady = prepMini(id);
  minis.delete(id);   // this copy goes into the book; the next opening builds a fresh one

  const { g, s } = b;
  s.ly = 0;
  s.pe = true;
  // One unbroken motion, no stops: it lifts out of the row, flies to the middle
  // turning to face you, the cover swings open as it arrives, and the page is
  // already growing as the cover settles, until it fills the screen and is the
  // hobby page. Every stage starts before the last one ends, so the book never
  // comes to rest. (No scrolling asked of you: Justin, 2026-12-18.)
  document.documentElement.classList.add('bk-reading');
  holdScroll(true);
  const tl = gsap.timeline({ onUpdate: () => render(b), paused: true });
  const lift = Math.min(60, g.H * s.k * 0.18);
  // The cover opens once it has nearly finished turning to face you.
  const OPEN = 0.74;
  tl.to(s, { ly: -lift, duration: 0.3, ease: 'power2.out' }, 0)
    .to(s, { ly: 0, duration: 0.6, ease: 'power2.inOut' }, 0.3)
    .to(s, { x: g.cx - g.W / 2, y: g.cy - g.H / 2, k: 1, duration: 0.85, ease: 'power2.inOut' }, 0.1)
    .to(s, { face: 1, duration: 0.6, ease: 'power2.inOut' }, 0.25)
    // The page must be in the book before the cover lifts; it nearly always is
    // (it's fetched from the moment the book is pointed at or touched).
    .add(() => {
      if (b.mini) return;
      waiting = true;
      void pageReady.then((m) => {
        if (book !== b) return;
        if (!m) { navigate(href); return; }
        if (!b.mini) setMini(b, m);
        waiting = false;
      });
    }, OPEN - 0.02)
    .add(() => play('book-open'), OPEN)
    .to(s, { lid: 1, x: openX(g), duration: g.narrow ? 0.7 : 0.85, ease: 'power1.inOut' }, OPEN)
    // The grow takes over while the cover is still settling, so there's no rest between them.
    .to(s, { p: 1, duration: 1.4, ease: 'sine.inOut' }, OPEN + (g.narrow ? 0.2 : 0.5));
  // Put the page in the book as soon as it's here (hidden until the cover lifts), so the
  // work of laying it out happens mid-flight, not at the moment the cover opens.
  void pageReady.then((m) => { if (m && book === b && !b.mini) setMini(b, m); });
  // Stepped by frames with a capped time step: if the browser is busy for a moment,
  // the motion slows for that moment instead of jumping ahead.
  let waiting = false;
  await new Promise<void>((done) => {
    let last = 0;
    const step = (now: number) => {
      if (book !== b) return done();
      const dt = last ? Math.min(1 / 40, (now - last) / 1000) : 0;
      last = now;
      if (!waiting) tl.time(tl.time() + dt);
      if (tl.progress() >= 1) return done();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  if (book !== b) return;
  document.documentElement.classList.remove('bk-reading');
  holdScroll(false);
  arrive(b);
}

async function putBack(b: Open): Promise<void> {
  busy = true;
  const spine = spineFor(b.id);
  const { s, g } = b;
  const tl = gsap.timeline({ onUpdate: () => render(b) });
  if (s.p > 0) tl.to(s, { p: 0, duration: 0.5, ease: 'power3.inOut' });
  const r = spine?.getBoundingClientRect();
  const to = r ? onShelf(r, g) : { x: g.cx, y: innerHeight, k: 0.3 };
  tl.add(() => play('book-close'))
    .to(s, { lid: 0, x: g.cx - g.W / 2, duration: 0.7, ease: 'power3.inOut' })
    .to(s, { face: 0, duration: 0.6, ease: 'power3.inOut' })
    .to(s, { x: to.x, y: to.y - Math.min(60, g.H * to.k * 0.18), k: to.k, duration: 0.8, ease: 'expo.inOut' }, '<')
    .to(s, { y: to.y, duration: 0.3, ease: 'power2.inOut' })
    .add(() => play('book-shelve'), '-=0.12');
  await tl.then();
  spine?.classList.remove('gone');
  drop(b);
  busy = false;
  try { sessionStorage.removeItem(KEY); } catch {}
}

let reading: Open | null = null;
let target = 0, current = 0, tickRaf = 0, touchY = 0, lastT = 0;
let hint: HTMLElement | null = null;

function startReading(b: Open) {
  reading = b;
  target = 0; current = 0;
  document.documentElement.classList.add('bk-reading');
  holdScroll(true);
  hint = document.createElement('div');
  hint.className = 'bk-hint';
  const touch = matchMedia('(pointer: coarse)').matches;
  hint.innerHTML = `<span>${touch ? 'Swipe up to read \u2191' : 'Scroll to read \u2193'}</span><button type="button">Put it back</button>`;
  hint.querySelector('button')!.addEventListener('click', (e) => { e.stopPropagation(); putBackNow(); });
  document.body.appendChild(hint);
  requestAnimationFrame(() => hint?.classList.add('on'));
  addEventListener('wheel', onWheel, { passive: false, capture: true });
  addEventListener('touchstart', onTouchStart, { passive: true });
  addEventListener('touchmove', onTouchMove, { passive: false });
  addEventListener('keydown', onKey);
  addEventListener('click', onTap, true);
}

function stopReading() {
  reading = null;
  cancelAnimationFrame(tickRaf); tickRaf = 0; lastT = 0;
  document.documentElement.classList.remove('bk-reading');
  holdScroll(false);
  hint?.remove(); hint = null;
  removeEventListener('wheel', onWheel, { capture: true });
  removeEventListener('touchstart', onTouchStart);
  removeEventListener('touchmove', onTouchMove);
  removeEventListener('keydown', onKey);
  removeEventListener('click', onTap, true);
}

function putBackNow() {
  const b = reading;
  stopReading();
  if (b) void putBack(b).then(() => spineFor(b.id)?.focus({ preventScroll: true }));
}

function nudge(d: number) {
  if (!reading) return;
  target += d;
  if (target < -0.12 && current < 0.02) { putBackNow(); return; }
  target = Math.min(1, Math.max(0, target));
  if (!tickRaf) tickRaf = requestAnimationFrame(tick);
}

// Ease toward the scrolled position, so a flick of the wheel feels smooth.
function tick(now: number) {
  tickRaf = 0;
  const b = reading;
  if (!b) return;
  const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 1 / 60;
  lastT = now;
  current += (target - current) * (1 - Math.exp(-dt / 0.12));
  if (Math.abs(target - current) < 0.002) current = target;
  b.s.p = current;
  render(b);
  hint?.classList.toggle('on', current < 0.04);
  if (current >= 0.999) {
    stopReading();
    arrive(b);
    return;
  }
  if (current !== target) tickRaf = requestAnimationFrame(tick);
  else lastT = 0;
}

// The page fills the screen and is the hobby page: swap to it with no fade.
function arrive(b: Open) {
  busy = true;
  swallowWheel();
  try { sessionStorage.setItem(KEY, b.id); } catch {}
  document.documentElement.classList.add('bk-cut');
  cut = 'in';
  navigate(pathOf(b.id));
}

// A flick of the wheel (or a trackpad's momentum) keeps sending scroll events
// after the page has filled the screen. Eat them until they stop, so the hobby
// page arrives at its top instead of scrolling away underneath you.
let swallowUntil = 0, swallowLast = 0, swallowing = false, landed = false;
const QUIET = 260;
function endSwallow() {
  if (!swallowing) return;
  swallowing = false;
  removeEventListener('wheel', onSwallow, { capture: true });
  removeEventListener('touchmove', onSwallow, { capture: true });
  holdScroll(false);
}
const onSwallow = (e: Event) => {
  swallowLast = performance.now();
  e.preventDefault();
  e.stopImmediatePropagation();
};
function swallowWheel() {
  swallowing = true;
  landed = false;
  swallowLast = performance.now();
  swallowUntil = swallowLast + 2500;
  holdScroll(true);
  addEventListener('wheel', onSwallow, { passive: false, capture: true });
  addEventListener('touchmove', onSwallow, { passive: false, capture: true });
  document.addEventListener('astro:page-load', () => { landed = true; scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, { once: true });
  // Let go once the new page is up and the wheel has gone quiet.
  const check = () => {
    if (!swallowing) return;
    const now = performance.now();
    if ((landed && now - swallowLast > QUIET) || now > swallowUntil) endSwallow();
    else setTimeout(check, 80);
  };
  setTimeout(check, 120);
}

const onWheel = (e: WheelEvent) => {
  e.preventDefault();
  e.stopPropagation();
  const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
  nudge(px / (innerHeight * 1.3));
};
const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0]?.clientY ?? 0; };
const onTouchMove = (e: TouchEvent) => {
  const y = e.touches[0]?.clientY ?? touchY;
  e.preventDefault();
  nudge((touchY - y) / (innerHeight * 0.6));
  touchY = y;
};
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') { putBackNow(); return; }
  if (['ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); nudge(e.key === 'Enter' ? 1 : 0.25); }
  if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); nudge(-0.25); }
};
const onTap = (e: MouseEvent) => {
  if ((e.target as HTMLElement).closest?.('.bk-hint')) return;
  e.preventDefault();
  e.stopPropagation();
  nudge(1);
};

/* ---------- coming back: the hobby page shrinks into the book ---------- */

let carry: { id: string; mini: HTMLElement; cover: HTMLElement } | null = null;
let cut: 'in' | 'out' | null = null;

function backToShelf() {
  const slug = hobbySlug();
  if (!slug || busy) return;
  if (reduced()) { navigate('/outside/'); return; }
  busy = true;
  unbindPageUp();
  scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  const mini = miniFromLive();
  // Hold the page as it is while the shelf loads underneath.
  const cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:90;overflow:hidden;pointer-events:none';
  mini.style.width = `${pageW()}px`;
  cover.appendChild(mini);
  document.body.appendChild(cover);
  carry = { id: slug, mini, cover };
  try { sessionStorage.setItem(KEY, slug); } catch {}
  document.documentElement.classList.add('bk-cut');
  cut = 'out';
  navigate('/outside/');
}

function closeFrom(id: string, mini: HTMLElement) {
  const b = build(id);
  if (!b) return;
  book = b;
  spineFor(id)?.classList.add('gone');
  setMini(b, mini);
  Object.assign(b.s, { x: openX(b.g), y: b.g.cy - b.g.H / 2, k: 1, lid: 1, face: 1, p: 1 });
  render(b);
  busy = true;
  // Start once the new page has loaded and painted twice: page start-up can hold
  // the main thread for a moment, and the shrink shouldn't skip ahead through it.
  const go = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (book !== b) return;
    // Stepped by frames with a capped time step, so a busy first moment on the
    // new page slows the shrink down instead of skipping part of it.
    let t = 0, last = 0;
    const D = 0.95;
    const step = (now: number) => {
      if (book !== b) return;
      t += last ? Math.min(1 / 50, (now - last) / 1000) : 0;
      last = now;
      b.s.p = 1 - Math.min(1, t / D);
      render(b);
      if (t < D) requestAnimationFrame(step);
      else void putBack(b);
    };
    requestAnimationFrame(step);
  }));
  document.addEventListener('astro:page-load', go, { once: true });
}

let upAcc = 0, upTimer = 0, upTouchY = 0, upHint: HTMLElement | null = null;
function pullUp(px: number) {
  if (swallowing) return;
  if (scrollY > 0 || px <= 0) { upAcc = 0; upHint?.classList.remove('pull'); return; }
  upAcc += px;
  upHint?.classList.add('pull');
  clearTimeout(upTimer);
  upTimer = window.setTimeout(() => { upAcc = 0; upHint?.classList.remove('pull'); }, 500);
  if (upAcc > Math.min(260, innerHeight * 0.3)) backToShelf();
}
const onPageWheel = (e: WheelEvent) => pullUp(-(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY));
const onPageTouchStart = (e: TouchEvent) => { upTouchY = e.touches[0]?.clientY ?? 0; upAcc = 0; };
const onPageTouchMove = (e: TouchEvent) => {
  const y = e.touches[0]?.clientY ?? upTouchY;
  pullUp(y - upTouchY);
  upTouchY = y;
};
const onPageScroll = () => upHint?.classList.toggle('on', scrollY < 40);
const onBackLink = (e: MouseEvent) => {
  const a = (e.target as HTMLElement).closest?.('a.back[href="/outside/"]');
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  e.stopPropagation();
  backToShelf();
};

function bindPageUp() {
  unbindPageUp();
  if (!hobbySlug() || reduced()) return;
  upHint = document.createElement('div');
  upHint.className = 'bk-up';
  upHint.textContent = matchMedia('(pointer: coarse)').matches ? 'Pull down at the top to put the book back' : 'Scroll up to put the book back';
  document.body.appendChild(upHint);
  requestAnimationFrame(() => upHint?.classList.toggle('on', scrollY < 40));
  addEventListener('wheel', onPageWheel, { passive: true });
  addEventListener('touchstart', onPageTouchStart, { passive: true });
  addEventListener('touchmove', onPageTouchMove, { passive: true });
  addEventListener('scroll', onPageScroll, { passive: true });
  document.addEventListener('click', onBackLink, true);
}
function unbindPageUp() {
  upAcc = 0;
  upHint?.remove(); upHint = null;
  removeEventListener('wheel', onPageWheel);
  removeEventListener('touchstart', onPageTouchStart);
  removeEventListener('touchmove', onPageTouchMove);
  removeEventListener('scroll', onPageScroll);
  document.removeEventListener('click', onBackLink, true);
}

/* ---------- wiring ---------- */

function onBeforeSwap() {
  stopReading();
  unbindPageUp();
  // The book goes with the old page (its last frame is the new page's first).
  if (book) { gsap.killTweensOf(book.s); book = null; }
}

function onAfterSwap() {
  busy = false;
  const root = document.documentElement;
  if (cut) {
    // The swap copies the new page's <html> attributes: put the no-fade flag back for this transition.
    root.classList.add('bk-cut');
    const c = cut;
    cut = null;
    if (c === 'in') {
      // Arriving from the book: the top of the page is already on screen, so it doesn't animate in again.
      document.body.dataset.still = '';
      document.querySelectorAll<HTMLElement>('main canvas[data-scene]').forEach((cv) => gsap.from(cv, { autoAlpha: 0, duration: 0.9, ease: 'power2.out' }));
    }
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => root.classList.remove('bk-cut'), 400)));
  }
  let slug: string | null = null;
  try { slug = sessionStorage.getItem(KEY); } catch {}
  const path = location.pathname.replace(/\/?$/, '/');
  if (slug && path === pathOf(slug)) { carry = null; return; }   // still inside the book you opened
  try { sessionStorage.removeItem(KEY); } catch {}
  const c = carry;
  carry = null;
  if (path === '/outside/' && c && !reduced()) closeFrom(c.id, c.mini);
}

export function initBooks() {
  if (!location.pathname.startsWith('/outside/')) {
    try { sessionStorage.removeItem(KEY); } catch {}
  }
  if (!bound) {
    bound = true;
    document.addEventListener('click', (e) => {
      const spine = (e.target as HTMLElement).closest?.<HTMLElement>('[data-bookcase] [data-book]');
      if (!spine || e.defaultPrevented) return;
      const m = e as MouseEvent;
      if (m.button !== 0 || m.metaKey || m.ctrlKey || m.shiftKey || m.altKey) return;
      // Capture phase, ahead of Astro's router, which would navigate at once.
      e.preventDefault();
      e.stopPropagation();
      if (!busy && !book) void take(spine.dataset.book!);
    }, true);
    // Start fetching a hobby page as soon as its book is pointed at or focused.
    const warm = (e: Event) => {
      const spine = (e.target as HTMLElement).closest?.<HTMLElement>('[data-bookcase] [data-book]');
      if (spine) { void fetchPage(spine.dataset.book!); preloadBookSounds(); }
    };
    document.addEventListener('pointerover', warm, { passive: true });
    document.addEventListener('focusin', warm);
    document.addEventListener('touchstart', warm, { passive: true });
    document.addEventListener('astro:before-swap', onBeforeSwap);
    document.addEventListener('astro:after-swap', onAfterSwap);
    addEventListener('resize', () => {
      minis.clear();   // built for the old width
      const b = book;
      if (!b || !b.mini) return;
      b.g = geo();
      b.bk.style.setProperty('--bw', `${b.g.W}px`);
      b.bk.style.setProperty('--bh', `${b.g.H}px`);
      b.mini.style.width = `${pageW()}px`;
      if (!busy) { b.s.x = openX(b.g); b.s.y = b.g.cy - b.g.H / 2; b.s.k = 1; }
      render(b);
    });
  }
  bindPageUp();
  // On the shelf, fetch every book's page while idle, so an opening never waits on the network.
  if (document.querySelector('[data-bookcase]')) {
    const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 600));
    // One at a time, each in an idle moment, so the shelf itself never stutters.
    const ids = [...document.querySelectorAll<HTMLElement>('[data-bookcase] [data-book]')].map((el) => el.dataset.book!);
    const next = () => { const id = ids.shift(); if (id && location.pathname === '/outside/') void prepMini(id).then(() => idle(next)); };
    idle(next);
  }
}
