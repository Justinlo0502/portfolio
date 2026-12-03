// Slideshows (src/components/Reel.astro). Each new frame is wiped in over the
// last one from the side it came from, the hairline timer sweeps while a
// frame is held, and the reel only plays while it's on screen and nobody is
// hovering, focusing or has asked for reduced motion.

type Reel = { destroy: () => void };
let reels: Reel[] = [];

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad = (n: number) => String(n).padStart(2, '0');

function setup(root: HTMLElement): Reel {
  const frames = [...root.querySelectorAll<HTMLElement>('.frame')];
  const caps = [...root.querySelectorAll<HTMLElement>('.cap')];
  const thumbs = [...root.querySelectorAll<HTMLButtonElement>('[data-reel-go]')];
  const stage = root.querySelector<HTMLElement>('.stage')!;
  const strip = root.querySelector<HTMLElement>('.strip');
  const now = root.querySelector<HTMLElement>('[data-reel-now]');
  const timer = root.querySelector<HTMLElement>('[data-reel-timer]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-reel-play]');
  const n = frames.length;
  let at = 0;
  let userPaused = still();
  let hovering = false;
  let focused = false;
  let visible = false;
  const off: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, ev: K | string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(ev, fn, opts);
    off.push(() => el.removeEventListener(ev, fn, opts));
  };

  const playing = () => !userPaused && !hovering && !focused && visible && n > 1 && !document.hidden;
  function sync() {
    root.classList.toggle('paused', !playing());
    playBtn?.setAttribute('aria-pressed', String(userPaused));
    playBtn?.setAttribute('aria-label', userPaused ? 'Play slideshow' : 'Pause slideshow');
  }
  function restartTimer() {
    if (!timer) return;
    timer.classList.remove('run');
    void timer.offsetWidth; // restart the CSS animation
    if (n > 1) timer.classList.add('run');
  }

  function go(to: number, dir = to > at ? 1 : -1) {
    to = (to + n) % n;
    if (to === at) return;
    const prev = frames[at];
    const next = frames[to];
    frames.forEach((f) => f.classList.remove('out'));
    prev.classList.remove('on');
    prev.classList.add('out');
    prev.setAttribute('aria-hidden', 'true');
    next.classList.add('on');
    next.setAttribute('aria-hidden', 'false');
    if (!still()) {
      // Wipe in from the side it came from, the photo settling as it lands.
      const from = dir > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
      const a = next.animate([{ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }], { duration: 760, easing: 'cubic-bezier(.16, 1, .3, 1)' });
      next.querySelector('img')?.animate([{ transform: `translateX(${dir * 3}%) scale(1.04)` }, { transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(.16, 1, .3, 1)' });
      a.onfinish = () => prev.classList.remove('out');
    } else prev.classList.remove('out');
    caps[at]?.classList.remove('on');
    caps[to]?.classList.add('on');
    thumbs[at]?.classList.remove('on');
    thumbs[at]?.removeAttribute('aria-current');
    thumbs[to]?.classList.add('on');
    thumbs[to]?.setAttribute('aria-current', 'true');
    if (now) now.textContent = pad(to + 1);
    // Keep the active print in view on the strip without moving the page.
    const t = thumbs[to];
    if (strip && t) {
      const left = t.offsetLeft - strip.clientWidth / 2 + t.clientWidth / 2;
      strip.scrollTo({ left, behavior: still() ? 'auto' : 'smooth' });
    }
    at = to;
    restartTimer();
  }

  root.querySelectorAll('[data-reel-prev]').forEach((b) => on(b, 'click', () => go(at - 1, -1)));
  root.querySelectorAll('[data-reel-next]').forEach((b) => on(b, 'click', () => go(at + 1, 1)));
  thumbs.forEach((b) => on(b, 'click', () => go(Number(b.dataset.reelGo))));
  if (playBtn) on(playBtn, 'click', () => { userPaused = !userPaused; sync(); });
  if (timer) on(timer, 'animationend', () => { if (playing()) go(at + 1, 1); });

  on(root, 'keydown', (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { go(at + 1, 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { go(at - 1, -1); e.preventDefault(); }
  });
  // Hover pauses with a mouse only; a tap on a phone shouldn't stop it for good.
  on(root, 'pointerenter', (e: PointerEvent) => { if (e.pointerType === 'mouse') { hovering = true; sync(); } });
  on(root, 'pointerleave', () => { hovering = false; sync(); });
  on(root, 'focusin', (e: FocusEvent) => { focused = (e.target as HTMLElement).matches(':focus-visible'); sync(); });
  on(root, 'focusout', () => { focused = false; sync(); });
  on(document, 'visibilitychange', sync);

  // Swipe on touch screens.
  let x0: number | null = null;
  let swiped = false;
  on(stage, 'pointerdown', (e: PointerEvent) => { swiped = false; if (e.pointerType !== 'mouse') x0 = e.clientX; });
  on(stage, 'pointerup', (e: PointerEvent) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); }
  });
  // A swipe ends on one of the half-width hit areas; don't let it count as a tap too.
  on(stage, 'click', (e: MouseEvent) => { if (swiped) { swiped = false; e.stopPropagation(); } }, { capture: true });

  const full = root.querySelector<HTMLButtonElement>('[data-reel-full]');
  if (full) {
    if (!document.fullscreenEnabled) full.hidden = true;
    on(full, 'click', () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.()));
  }

  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.35 });
  io.observe(stage);

  // #frame-3 opens the reel on that frame.
  const m = location.hash.match(/^#frame-(\d+)$/);
  if (m) {
    const i = Number(m[1]) - 1;
    if (i > 0 && i < n) go(i, 1);
    stage.scrollIntoView({ block: 'center' });
  }
  restartTimer();
  sync();

  return { destroy: () => { io.disconnect(); off.forEach((f) => f()); } };
}

export function initReels() {
  destroyReels();
  reels = [...document.querySelectorAll<HTMLElement>('[data-reel]')].map(setup);
}

export function destroyReels() {
  reels.forEach((r) => r.destroy());
  reels = [];
}
