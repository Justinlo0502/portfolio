// The home cover's slideshow (src/pages/index.astro). The cover pins while you
// scroll; each stretch of scroll deals the next photo onto the cover (wiped up
// from below like a print pulled from a sleeve, while the last one is pushed
// back and fades) and washes the whole cover in that photo's section colours.
// The matching cover line lights up. Snaps to whole slides. Only runs with
// motion allowed; otherwise the first photo simply sits there.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const pad = (n: number) => String(n).padStart(2, '0');

export function setupCover(root: HTMLElement): () => void {
  const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
  if (slides.length < 2) return () => {};
  const lines = [...root.querySelectorAll<HTMLElement>('[data-cover-line]')];
  const now = root.querySelector<HTMLElement>('[data-show-now]');
  const label = root.querySelector<HTMLElement>('[data-show-label]');
  const bar = root.querySelector<HTMLElement>('[data-show-bar]');
  const canvas = root.querySelector<HTMLCanvasElement>('canvas');
  const paper = getComputedStyle(document.body);
  const start = { bg: paper.backgroundColor, fg: paper.color, accent: getComputedStyle(root).getPropertyValue('--clay').trim() || '#b4573a' };

  root.classList.add('is-show');
  let at = -1;
  const mark = (i: number) => {
    if (i === at) return;
    at = i;
    const s = slides[i];
    if (now) now.textContent = pad(i + 1);
    if (label) label.textContent = s.dataset.label ?? '';
    lines.forEach((l) => l.classList.toggle('now-on', l.dataset.coverLine === s.dataset.slide));
  };

  // Step 0 washes the paper into the first slide's colours; step k deals slide k.
  const steps = slides.length;
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  gsap.set(root, { backgroundColor: start.bg, color: start.fg, '--accent-c': start.accent });
  gsap.set(slides, { autoAlpha: 0 });
  gsap.set(slides[0], { autoAlpha: 1 });
  const paint = (s: HTMLElement) => ({ backgroundColor: s.dataset.bg, color: s.dataset.fg, '--accent-c': s.dataset.accent, duration: 1, ease: 'power1.inOut' });

  tl.to(root, paint(slides[0]), 0);
  slides.forEach((s, k) => {
    if (k === 0) return;
    const prev = slides[k - 1];
    tl.to(prev, { scale: 0.86, yPercent: -6, rotation: k % 2 ? -4 : 4, autoAlpha: 0, duration: 1, ease: 'power2.in' }, k)
      .fromTo(s, { autoAlpha: 1, clipPath: 'inset(100% 0% 0% 0%)', yPercent: 14, rotation: k % 2 ? 3 : -3 },
        { clipPath: 'inset(0% 0% 0% 0%)', yPercent: 0, rotation: 0, duration: 1, ease: 'power3.out' }, k)
      .to(root, paint(s), k);
  });
  // A short hold on the last photo before the cover lets go.
  tl.to({}, { duration: 0.3 });
  if (bar) tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: tl.duration() }, 0);

  const total = tl.duration();
  let lastPaint = 0;
  const st = ScrollTrigger.create({
    trigger: root,
    start: 'top top',
    end: () => `+=${steps * window.innerHeight * 0.6}`,
    pin: true,
    scrub: 0.6,
    animation: tl,
    // Snap to whole slides, or to the very end so the cover can let go.
    snap: { snapTo: (v) => (v * total > steps + 0.15 ? 1 : Math.round(v * total) / total), duration: { min: 0.25, max: 0.6 }, delay: 0.08, ease: 'power2.inOut' },
    onUpdate: (self) => {
      const t = self.progress * total;
      // Slide k is fully dealt at t = k + 1 (step 0 is the colour wash).
      mark(Math.max(0, Math.min(slides.length - 1, Math.floor(t - 0.5))));
      // The signal re-reads its colour, at most every 80 ms.
      const ms = performance.now();
      if (canvas && ms - lastPaint > 80) { lastPaint = ms; canvas.dispatchEvent(new Event('signal:recolor')); }
    },
  });
  mark(0);

  return () => {
    st.kill();
    tl.kill();
    root.classList.remove('is-show');
    gsap.set([root, ...slides], { clearProps: 'all' });
    lines.forEach((l) => l.classList.remove('now-on'));
    canvas?.dispatchEvent(new Event('signal:recolor'));
  };
}
