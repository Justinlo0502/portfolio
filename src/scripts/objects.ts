// Small 3D objects on the After hours page.
//
//   [data-coin]  a team coin (Coin.astro): sways on its own, leans toward the
//                pointer, and is tossed over when tapped.
//   [data-tilt]  a flat object (the record sleeve) that leans toward the pointer.
//   [data-lean]  a photo print that leans a few degrees toward a mouse pointer
//                (fine pointers only; nothing on touch).
//
// Both write CSS custom properties (--rx, --ry, ...) and let CSS do the 3D.
// Off screen they stop. With reduced motion there's no idle sway and the coin
// turns over instantly.
import { gsap } from 'gsap';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let cleanups: (() => void)[] = [];

function follow(el: HTMLElement, area: HTMLElement, opts: { maxX: number; maxY: number; sway: boolean; onFrame?: (rx: number, ry: number) => void }) {
  let px = 0, py = 0, has = false, rx = 0, ry = 0, visible = false, t = Math.random() * 10;
  const move = (e: PointerEvent) => {
    const b = area.getBoundingClientRect();
    px = ((e.clientX - b.left) / b.width) * 2 - 1;
    py = ((e.clientY - b.top) / b.height) * 2 - 1;
    has = true;
    if (still()) frame(0);
  };
  const leave = () => { has = false; if (still()) frame(0); };
  const frame = (dt: number) => {
    t += dt;
    const sway = opts.sway && !still();
    const tx = has ? -py * opts.maxX : sway ? Math.sin(t * 0.45) * opts.maxX * 0.3 : 0;
    const ty = has ? px * opts.maxY : sway ? Math.sin(t * 0.6) * opts.maxY * 0.55 : 0;
    const k = still() || !dt ? 1 : 1 - Math.pow(0.002, dt);
    rx += (tx - rx) * k; ry += (ty - ry) * k;
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    // Light comes from the top left, so the highlight slides as the object turns.
    el.style.setProperty('--sx', `${30 + ry * 0.9}%`);
    el.style.setProperty('--sy', `${25 - rx * 0.9}%`);
    opts.onFrame?.(rx, ry);
  };
  const tick = (_: number, dms: number) => { if (visible) frame(Math.min(0.05, dms / 1000)); };
  gsap.ticker.add(tick);
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(el);
  area.addEventListener('pointermove', move);
  area.addEventListener('pointerleave', leave);
  frame(0);
  return () => { gsap.ticker.remove(tick); io.disconnect(); area.removeEventListener('pointermove', move); area.removeEventListener('pointerleave', leave); };
}

function coin(stage: HTMLElement) {
  const disc = stage.querySelector<HTMLElement>('.coin')!;
  const spin = { turn: 0, lift: 0 };
  const apply = (_rx: number, ry: number) => {
    disc.style.transform = `translateY(${-spin.lift}px) rotateX(var(--rx)) rotateY(${ry + spin.turn}deg)`;
    stage.style.setProperty('--lift', `${spin.lift}px`);
  };
  const stop = follow(stage, stage.parentElement ?? stage, { maxX: 22, maxY: 34, sway: true, onFrame: apply });
  let tl: gsap.core.Timeline | null = null;
  const toss = () => {
    const to = Math.round(spin.turn / 180) * 180 + 540; // three half turns: lands on the other face
    if (still()) { spin.turn = to; apply(0, 0); return; }
    tl?.kill();
    tl = gsap.timeline()
      .to(spin, { turn: to, duration: 1.05, ease: 'power3.out' }, 0)
      .to(spin, { lift: 90, duration: 0.42, ease: 'power2.out' }, 0)
      .to(spin, { lift: 0, duration: 0.63, ease: 'bounce.out' }, 0.42);
  };
  stage.addEventListener('click', toss);
  return () => { stop(); tl?.kill(); stage.removeEventListener('click', toss); };
}

export function initObjects() {
  cleanups.forEach((f) => f());
  cleanups = [
    ...[...document.querySelectorAll<HTMLElement>('[data-coin]')].map(coin),
    ...[...document.querySelectorAll<HTMLElement>('[data-tilt]')].map((el) => follow(el, el.parentElement ?? el, { maxX: 10, maxY: 16, sway: true })),
    ...(matchMedia('(hover: hover) and (pointer: fine)').matches
      ? [...document.querySelectorAll<HTMLElement>('[data-lean]')].map((el) => follow(el, el, { maxX: 4, maxY: 6, sway: false }))
      : []),
  ];
}

export function destroyObjects() {
  cleanups.forEach((f) => f());
  cleanups = [];
}
