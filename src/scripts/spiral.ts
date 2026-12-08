// Spiral gallery (src/components/Spiral.astro). Photos sit on a helix: each one
// turns a fixed step around the axis and drops a little. It turns slowly on its
// own while on screen; dragging spins it with a bit of momentum. A tap (not a
// drag) opens the slideshow on that frame. Keyboard focus swings the focused
// photo to the front. Reduced motion: no idle turn, drag still works.

type Spiral = { destroy: () => void };
let spirals: Spiral[] = [];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEP = 360 / 6.5; // degrees between neighbours: about six and a half photos per turn

function setup(root: HTMLElement): Spiral {
  const prints = [...root.querySelectorAll<HTMLElement>('.print')];
  const n = prints.length;
  root.style.setProperty('--n', String(n));
  let rot = 0, vel = 0, target: number | null = null, visible = false, raf = 0;
  let drag: { x: number; rot: number; moved: boolean; last: number; t: number } | null = null;
  const idle = () => (still() ? 0 : 0.08);

  function place() {
    const css = getComputedStyle(root);
    const h = parseFloat(css.getPropertyValue('--h')) || 132;
    const dy = parseFloat(css.getPropertyValue('--dy')) || 30;
    const R = Math.max(h * 1.4, Math.min(root.clientWidth * 0.34, h * 2.6));
    prints.forEach((p, i) => {
      const a = i * STEP + rot;
      const c = Math.cos((a * Math.PI) / 180);
      p.style.transform = `translate(-50%, -50%) translateY(${(i - (n - 1) / 2) * dy}px) rotateY(${a}deg) translateZ(${R}px)`;
      p.style.opacity = (0.3 + 0.7 * ((c + 1) / 2)).toFixed(2);
    });
  }
  function loop() {
    if (target !== null) {
      rot += (target - rot) * 0.12;
      if (Math.abs(target - rot) < 0.1) target = null;
    } else if (!drag) {
      rot += vel;
      vel += (idle() - vel) * 0.04;
    }
    place();
    raf = visible ? requestAnimationFrame(loop) : 0;
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(loop); };

  const down = (e: PointerEvent) => {
    drag = { x: e.clientX, rot, moved: false, last: e.clientX, t: performance.now() };
    target = null;
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; root.classList.add('dragging'); root.setPointerCapture(e.pointerId); }
    if (!drag.moved) return;
    const now = performance.now();
    vel = ((e.clientX - drag.last) * 0.35) / Math.max(1, (now - drag.t) / 16);
    drag.last = e.clientX; drag.t = now;
    rot = drag.rot + dx * 0.35;
    if (still()) place();
  };
  const up = () => {
    if (drag?.moved) {
      // Swallow the click that follows a drag so it doesn't open a photo.
      root.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
    }
    drag = null;
    root.classList.remove('dragging');
    if (still()) vel = 0;
  };
  // Focus swings that photo round to the front.
  const focus = (e: FocusEvent) => {
    const i = prints.indexOf(e.target as HTMLElement);
    if (i < 0) return;
    const want = -i * STEP;
    target = rot + ((((want - rot) % 360) + 540) % 360) - 180;
    if (still()) { rot = target; target = null; place(); }
  };

  // Open the slideshow ourselves: smooth scroll and the router both intercept
  // same-page hash links, so set the hash and tell the reel directly.
  const open = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.print');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    history.replaceState(history.state, '', a.getAttribute('href')!);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
  root.addEventListener('click', open);
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('focusin', focus);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); });
  io.observe(root);
  const ro = new ResizeObserver(() => place());
  ro.observe(root);
  vel = idle();
  place();

  return {
    destroy: () => {
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      root.removeEventListener('click', open);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('focusin', focus);
    },
  };
}

export function initSpirals() {
  destroySpirals();
  spirals = [...document.querySelectorAll<HTMLElement>('[data-spiral]')].map(setup);
}
export function destroySpirals() {
  spirals.forEach((s) => s.destroy());
  spirals = [];
}
