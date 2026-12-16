// The After hours bookcase (src/pages/outside/index.astro).
//
// With WebGL and motion allowed, the shelf is drawn in three.js (book3d.ts): a
// click (or Enter on a spine, or a pick in the canvas) pulls the book off the
// shelf, opens it and grows the title page to fill the screen in the hobby's
// colour. Then we navigate to the hobby page, whose header is that same colour.
// Coming back, the same open book is already on screen and plays its close into
// its gap on the shelf.
//
// Without WebGL the CSS shelf (the spines in the page) runs the same story with
// flat CSS 3D boxes, as before. Reduced motion skips straight to the page.
import { gsap } from 'gsap';
import { navigate } from 'astro:transitions/client';
import type { BookData, Shelf3D } from './book3d';
import { holdScroll } from './motion';

const KEY = 'after-hours-book';
let bound = false;
let busy = false;
let shelf: Shelf3D | null = null;     // the live three.js shelf on /outside/
let mountToken = 0;                   // bumped on teardown so a late mount disposes itself
let pendingClose: string | null = null;
let flood: HTMLElement | null = null;  // the colour that covers the screen between pages

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let hasWebgl: boolean | null = null;
function webgl(): boolean {
  if (hasWebgl === null) {
    try {
      const c = document.createElement('canvas');
      hasWebgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      hasWebgl = false;
    }
  }
  return hasWebgl;
}

/* ---------- CSS fallback (no WebGL): flat CSS 3D boxes ---------- */

type Geo = { s: DOMRect; W: number; H: number; D: number; sc: number; cx: number; cy: number };

function geometry(spine: HTMLElement): Geo {
  const s = spine.getBoundingClientRect();
  const vw = innerWidth, vh = innerHeight;
  // Open spread is two covers wide: keep it inside the screen with a margin.
  const W = Math.min(340, (vw - 40) / 2, (vh * 0.66) / 1.42);
  const H = W * 1.42;
  const sc = s.height / H;
  // Depth chosen so the turned book's spine is exactly the shelf spine.
  const D = s.width / sc;
  return { s, W, H, D, sc, cx: vw / 2, cy: vh / 2 - H / 2 };
}

function build(spine: HTMLElement, g: Geo) {
  const stage = document.createElement('div');
  stage.className = 'bk-stage';
  stage.setAttribute('aria-hidden', 'true');
  const { W, H, D, sc, s } = g;
  const style = spine.getAttribute('style') ?? '';
  const book = document.createElement('div');
  book.className = 'bk';
  book.setAttribute('style', `${style};width:${W}px;height:${H}px`);
  const title = spine.dataset.title ?? '';
  const where = spine.dataset.where ?? '';
  const cover = spine.dataset.cover;
  const icon = spine.querySelector('.foot svg')?.outerHTML ?? '';
  const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  book.innerHTML = `
    <div class="back" style="transform:translateZ(${-D / 2}px)"></div>
    <div class="edge" style="width:${D - 4}px;transform:translateZ(${-D / 2 + 2}px) rotateY(90deg)"></div>
    <div class="first" style="transform:translateZ(${D / 2 - 2}px)">${where ? `<small>${esc(where)}</small>` : ''}<b>${esc(title)}</b></div>
    <div class="lid" style="transform:translateZ(${D / 2}px)">
      <div class="out"><div class="ph">${cover ? `<img src="${esc(cover)}" alt="">` : icon}</div><b>${esc(title)}</b></div>
      <div class="in"></div>
    </div>
    <div class="sp" style="width:${D}px;transform:translateZ(${-D / 2}px) rotateY(-90deg)"></div>`;
  // The spine face is a copy of the shelf spine, scaled so it matches exactly.
  const face = spine.cloneNode(true) as HTMLElement;
  face.removeAttribute('href');
  face.classList.remove('gone');
  face.style.cssText += `;width:${s.width}px;height:${s.height}px;transform:scale(${1 / sc})`;
  book.querySelector('.sp')!.appendChild(face);
  stage.appendChild(book);
  document.body.appendChild(stage);
  return { stage, book, lid: book.querySelector<HTMLElement>('.lid')!, first: book.querySelector<HTMLElement>('.first')! };
}

// Where the book sits on the shelf: turned 90 degrees about its left edge, so
// only the spine faces us, at the spine's place and size.
const onShelf = (g: Geo) => ({ x: g.s.left + g.s.width / 2, y: g.s.top + g.s.height / 2 - g.H / 2, rotationY: 90, scale: g.sc });

function clipFor(r: DOMRect) {
  return `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)`;
}

function openCss(spine: HTMLElement) {
  const href = spine.getAttribute('href')!;
  busy = true;
  const g = geometry(spine);
  const { book, lid, first } = build(spine, g);
  gsap.set(book, { ...onShelf(g), transformOrigin: '0% 50%' });
  spine.classList.add('gone');
  try { sessionStorage.setItem(KEY, spine.dataset.book!); } catch {}

  const f = document.createElement('div');
  f.className = 'bk-flood';
  f.setAttribute('style', spine.getAttribute('style') ?? '');
  f.style.visibility = 'hidden';
  document.body.appendChild(f);

  gsap.timeline({ onComplete: () => navigate(href) })
    .to(book, { y: '-=36', duration: 0.22, ease: 'power4.out' })
    .to(book, { x: g.cx - g.W / 2, y: g.cy, rotationY: 0, scale: 1, duration: 0.7, ease: 'expo.inOut' })
    .to(lid, { rotationY: -165, duration: 0.75, ease: 'power3.inOut' }, '-=0.08')
    .to(book, { x: g.cx, duration: 0.75, ease: 'power3.inOut' }, '<')
    .add(() => {
      gsap.set(f, { visibility: 'visible', clipPath: clipFor(first.getBoundingClientRect()) });
    })
    .to(f, { clipPath: 'inset(0px 0px 0px 0px)', duration: 0.55, ease: 'expo.inOut' });
}

// Back on the shelf: rebuild the open book under a full flood, then reverse.
function closeCss(spine: HTMLElement) {
  const g = geometry(spine);
  const { stage, book, lid, first } = build(spine, g);
  gsap.set(book, { x: g.cx, y: g.cy, rotationY: 0, scale: 1, transformOrigin: '0% 50%' });
  gsap.set(lid, { rotationY: -165 });
  spine.classList.add('gone');
  const f = document.createElement('div');
  f.className = 'bk-flood';
  f.setAttribute('style', spine.getAttribute('style') ?? '');
  f.style.clipPath = 'inset(0px 0px 0px 0px)';
  document.body.appendChild(f);
  busy = true;
  const done = () => { stage.remove(); f.remove(); spine.classList.remove('gone'); busy = false; spine.focus({ preventScroll: true }); };
  // Wait a frame so the page under it has laid out.
  requestAnimationFrame(() => {
    gsap.timeline({ onComplete: done, delay: 0.1 })
      .to(f, { clipPath: clipFor(first.getBoundingClientRect()), duration: 0.45, ease: 'expo.inOut' })
      .set(f, { visibility: 'hidden' })
      .to(lid, { rotationY: 0, duration: 0.5, ease: 'power3.inOut' })
      .to(book, { x: g.cx - g.W / 2, duration: 0.5, ease: 'power3.inOut' }, '<')
      .to(book, { ...onShelf(g), duration: 0.55, ease: 'expo.inOut' });
  });
}

/* ---------- three.js shelf ---------- */

const spineFor = (id: string) =>
  document.querySelector<HTMLElement>(`[data-bookcase] [data-book="${CSS.escape(id)}"]`);

function bookData(): BookData[] {
  return [...document.querySelectorAll<HTMLElement>('[data-bookcase] [data-book]')].map((s) => ({
    id: s.dataset.book!,
    title: s.dataset.title ?? '',
    where: s.dataset.where ?? '',
    bg: s.style.getPropertyValue('--bg').trim(),
    fg: s.style.getPropertyValue('--fg').trim(),
    accent: s.style.getPropertyValue('--look').trim(),
    cover: s.dataset.cover ?? '',
    height: parseFloat(s.closest<HTMLElement>('li')?.style.getPropertyValue('--h') ?? '') || 1,
  }));
}

// A flat screen of the book's colour, shown between the CSS shelf and the 3D one.
function showFlood(spine: HTMLElement) {
  removeFlood();
  flood = document.createElement('div');
  flood.className = 'bk-flood';
  flood.style.setProperty('--bg', spine.style.getPropertyValue('--bg'));
  document.body.appendChild(flood);
}

function removeFlood() {
  flood?.remove();
  flood = null;
}

// Take the book off the shelf in 3D. It opens on its title page and waits:
// scrolling (wheel, a swipe up, or the arrow keys) reads in, growing the page
// until it fills the screen and becomes the hobby page. A tap reads all the
// way in; scrolling back past the start, Escape or "Put it back" returns it.
async function openOnShelf(id: string, href: string) {
  busy = true;
  try { await shelf?.take(id); } catch {}
  busy = false;
  if (shelf?.isOpen()) startReading(id, href);
}

let reading: { id: string; href: string } | null = null;
let target = 0, current = 0, tickRaf = 0, touchY = 0, lastT = 0;
let hint: HTMLElement | null = null;

function startReading(id: string, href: string) {
  reading = { id, href };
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
  addEventListener('click', onTap);
}

function stopReading() {
  reading = null;
  cancelAnimationFrame(tickRaf); tickRaf = 0;
  document.documentElement.classList.remove('bk-reading');
  holdScroll(false);
  hint?.remove(); hint = null;
  removeEventListener('wheel', onWheel, { capture: true });
  removeEventListener('touchstart', onTouchStart);
  removeEventListener('touchmove', onTouchMove);
  removeEventListener('keydown', onKey);
  removeEventListener('click', onTap);
}

function putBackNow() {
  const id = reading?.id;
  stopReading();
  busy = true;
  void shelf?.putBack().then(() => {
    busy = false;
    if (id) spineFor(id)?.focus({ preventScroll: true });
  });
}

function nudge(d: number) {
  if (!reading) return;
  target += d;
  if (target < -0.15 && current < 0.02) { putBackNow(); return; }
  target = Math.min(1, Math.max(0, target));
  if (!tickRaf) tickRaf = requestAnimationFrame(tick);
}

// Ease toward the scrolled position, so a flick of the wheel feels smooth.
function tick(now: number) {
  tickRaf = 0;
  if (!reading || !shelf) return;
  const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 1 / 60;
  lastT = now;
  current += (target - current) * (1 - Math.exp(-dt / 0.11));
  if (Math.abs(target - current) < 0.002) current = target;
  shelf.setProgress(current);
  hint?.classList.toggle('on', current < 0.04);
  if (current >= 0.999) {
    const { id, href } = reading;
    stopReading();
    try { sessionStorage.setItem(KEY, id); } catch {}
    navigate(href);
    return;
  }
  if (current !== target) tickRaf = requestAnimationFrame(tick);
  else lastT = 0;
}

const onWheel = (e: WheelEvent) => {
  e.preventDefault();
  e.stopPropagation();
  const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
  nudge(px / (innerHeight * 1.4));
};
const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0]?.clientY ?? 0; };
const onTouchMove = (e: TouchEvent) => {
  const y = e.touches[0]?.clientY ?? touchY;
  e.preventDefault();
  nudge((touchY - y) / (innerHeight * 0.8));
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
  nudge(1);
};

function open(spine: HTMLElement) {
  const href = spine.getAttribute('href')!;
  if (reduced()) { navigate(href); return; }
  if (shelf) { void openOnShelf(spine.dataset.book!, href); return; }
  openCss(spine);
}

function pickFromShelf(id: string) {
  const spine = spineFor(id);
  if (spine && !busy) open(spine);
}

// Mount the 3D shelf on /outside/ (lazy: three.js loads only here). If we came
// back from a book, play its close as soon as the shelf is up.
async function mountShelf() {
  const token = ++mountToken;
  const host = document.querySelector<HTMLElement>('[data-shelf3d]');
  const section = host?.closest<HTMLElement>('section') ?? null;
  if (!host || !section || reduced() || !webgl()) {
    if (pendingClose) {
      // Nothing to mount on this page: finish the close in CSS if we can.
      const spine = spineFor(pendingClose);
      pendingClose = null;
      removeFlood();
      if (spine) closeCss(spine);
    }
    return;
  }
  let s: Shelf3D | null = null;
  try {
    const mod = await import('./book3d');
    s = await mod.mountShelf3D(host, bookData(), { onPick: pickFromShelf });
  } catch (err) {
    console.warn('After hours: 3D shelf unavailable, using the CSS shelf.', err);
  }
  if (token !== mountToken) { s?.dispose(); return; }
  if (!s) {
    const slug = pendingClose;
    pendingClose = null;
    removeFlood();
    const spine = slug ? spineFor(slug) : null;
    if (spine) closeCss(spine);
    return;
  }
  shelf = s;
  section.classList.add('is-3d');
  if (pendingClose) {
    const id = pendingClose;
    pendingClose = null;
    const done = s.closeFrom(id);
    removeFlood();   // the open book now fills the screen
    await done;
  }
}

// On a hobby page, scrolling up past the top puts the book back: we go to the
// shelf, which starts on this book's full-screen title page and closes it.
let upAcc = 0, upTimer = 0, upTouchY = 0, upHint: HTMLElement | null = null;
const hobbySlug = () => location.pathname.match(/^\/outside\/([^/]+)\/?$/)?.[1] ?? null;

function backToShelf() {
  const slug = hobbySlug();
  if (!slug) return;
  unbindPageUp();
  try { sessionStorage.setItem(KEY, slug); } catch {}
  navigate('/outside/');
}
function pullUp(px: number) {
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
}
function unbindPageUp() {
  upAcc = 0;
  upHint?.remove(); upHint = null;
  removeEventListener('wheel', onPageWheel);
  removeEventListener('touchstart', onPageTouchStart);
  removeEventListener('touchmove', onPageTouchMove);
  removeEventListener('scroll', onPageScroll);
}

function teardown() {
  mountToken++;
  stopReading();
  unbindPageUp();
  shelf?.dispose();
  shelf = null;
  removeFlood();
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
      if (!busy) open(spine);
    }, true);
    // Keyboard focus on a spine lifts the matching 3D book.
    document.addEventListener('focusin', (e) => {
      const a = (e.target as HTMLElement).closest?.<HTMLElement>('[data-bookcase] [data-book]');
      if (a) shelf?.highlight(a.dataset.book!);
    });
    document.addEventListener('focusout', (e) => {
      if ((e.target as HTMLElement).closest?.('[data-bookcase] [data-book]')) shelf?.highlight(null);
    });
    document.addEventListener('astro:before-swap', teardown);
    // Arriving back on the shelf from the book you opened: close it.
    document.addEventListener('astro:after-swap', () => {
      busy = false;
      let slug: string | null = null;
      try { slug = sessionStorage.getItem(KEY); } catch {}
      if (!slug) return;
      const path = location.pathname.replace(/\/?$/, '/');
      // Still inside the book you opened: keep the bookmark.
      if (path === `/outside/${slug}/`) return;
      try { sessionStorage.removeItem(KEY); } catch {}
      if (path !== '/outside/' || reduced()) return;
      const spine = spineFor(slug);
      if (!spine) return;
      if (webgl() && document.querySelector('[data-shelf3d]')) {
        // Cover the screen in the book's colour until the 3D shelf takes over.
        pendingClose = slug;
        showFlood(spine);
        return;
      }
      closeCss(spine);
    });
  }
  void mountShelf();
  bindPageUp();
}
