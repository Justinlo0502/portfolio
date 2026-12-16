// The After hours bookcase (src/pages/outside/index.astro).
//
// Open: the clicked spine becomes a 3D book that lifts off the shelf, turns to
// show its cover, swings the cover open on its hinge, and the first page grows
// to fill the screen in the hobby's colour. Then we navigate to the hobby page,
// whose header is that same colour, so the page is what the book opened into.
//
// Close: when you come back to /outside/ from the hobby you opened, the page
// shrinks back into the open book, the cover closes, and the book turns and
// slides back into its gap on the shelf.
//
// Easing follows Emil Kowalski's rules: strong ease-out to start, ease-in-out
// for on-screen travel, the flood is a clip-path (no layout work), and the
// close runs faster than the open. Reduced motion skips straight to the page.
import { gsap } from 'gsap';
import { navigate } from 'astro:transitions/client';

const KEY = 'after-hours-book';
let bound = false;
let busy = false;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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

function open(spine: HTMLElement) {
  const href = spine.getAttribute('href')!;
  if (reduced()) { navigate(href); return; }
  busy = true;
  const g = geometry(spine);
  const { book, lid, first } = build(spine, g);
  gsap.set(book, { ...onShelf(g), transformOrigin: '0% 50%' });
  spine.classList.add('gone');
  try { sessionStorage.setItem(KEY, spine.dataset.book!); } catch {}

  const flood = document.createElement('div');
  flood.className = 'bk-flood';
  flood.setAttribute('style', spine.getAttribute('style') ?? '');
  flood.style.visibility = 'hidden';
  document.body.appendChild(flood);

  gsap.timeline({ onComplete: () => navigate(href) })
    .to(book, { y: '-=36', duration: 0.22, ease: 'power4.out' })
    .to(book, { x: g.cx - g.W / 2, y: g.cy, rotationY: 0, scale: 1, duration: 0.7, ease: 'expo.inOut' })
    .to(lid, { rotationY: -165, duration: 0.75, ease: 'power3.inOut' }, '-=0.08')
    .to(book, { x: g.cx, duration: 0.75, ease: 'power3.inOut' }, '<')
    .add(() => {
      gsap.set(flood, { visibility: 'visible', clipPath: clipFor(first.getBoundingClientRect()) });
    })
    .to(flood, { clipPath: 'inset(0px 0px 0px 0px)', duration: 0.55, ease: 'expo.inOut' });
}

// Back on the shelf: rebuild the open book under a full flood, then reverse.
function close(spine: HTMLElement) {
  const g = geometry(spine);
  const { stage, book, lid, first } = build(spine, g);
  gsap.set(book, { x: g.cx, y: g.cy, rotationY: 0, scale: 1, transformOrigin: '0% 50%' });
  gsap.set(lid, { rotationY: -165 });
  spine.classList.add('gone');
  const flood = document.createElement('div');
  flood.className = 'bk-flood';
  flood.setAttribute('style', spine.getAttribute('style') ?? '');
  flood.style.clipPath = 'inset(0px 0px 0px 0px)';
  document.body.appendChild(flood);
  busy = true;
  const done = () => { stage.remove(); flood.remove(); spine.classList.remove('gone'); busy = false; spine.focus({ preventScroll: true }); };
  // Wait a frame so the page under it has laid out.
  requestAnimationFrame(() => {
    gsap.timeline({ onComplete: done, delay: 0.1 })
      .to(flood, { clipPath: clipFor(first.getBoundingClientRect()), duration: 0.45, ease: 'expo.inOut' })
      .set(flood, { visibility: 'hidden' })
      .to(lid, { rotationY: 0, duration: 0.5, ease: 'power3.inOut' })
      .to(book, { x: g.cx - g.W / 2, duration: 0.5, ease: 'power3.inOut' }, '<')
      .to(book, { ...onShelf(g), duration: 0.55, ease: 'expo.inOut' });
  });
}

export function initBooks() {
  if (!location.pathname.startsWith('/outside/')) {
    try { sessionStorage.removeItem(KEY); } catch {}
  }
  if (bound) return;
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
    const spine = document.querySelector<HTMLElement>(`[data-bookcase] [data-book="${CSS.escape(slug)}"]`);
    if (spine) close(spine);
  });
}
