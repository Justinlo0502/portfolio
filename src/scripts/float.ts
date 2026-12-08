// The home cover's floating photos (src/pages/index.astro). They sit between
// the signal and the words and are always gently moving: each drifts and tilts
// on its own slow loop, the whole field leans away from the pointer (near
// photos more than far ones, for depth), and as you scroll off the cover they
// part at different speeds. Only runs with motion allowed; otherwise the
// photos simply rest where they're placed.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function setupFloat(field: HTMLElement): () => void {
  const prints = [...field.querySelectorAll<HTMLElement>('.print')];
  const cover = field.parentElement as HTMLElement;
  const tweens: gsap.core.Animation[] = [];
  const movers: { x: gsap.QuickToFunc; y: gsap.QuickToFunc; d: number }[] = [];

  prints.forEach((p, i) => {
    const d = Number(p.dataset.depth) || 0.6;
    const drift = p.querySelector<HTMLElement>('.drift')!;
    const lean = p.querySelector<HTMLElement>('.lean')!;
    // Deal in: each print floats up into place, nearest first.
    tweens.push(gsap.from(p, { y: 60 + 60 * d, autoAlpha: 0, duration: 1.4, ease: 'expo.out', delay: 0.25 + (1 - d) * 0.5 + i * 0.05 }));
    // Idle drift: a slow, never-quite-repeating bob (x and y loop at different rates).
    const amp = 8 + 16 * d;
    tweens.push(gsap.to(drift, { y: `+=${amp}`, duration: gsap.utils.random(4.5, 7), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -gsap.utils.random(0, 5) }));
    tweens.push(gsap.to(drift, { x: `+=${amp * 0.6}`, duration: gsap.utils.random(6, 9.5), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -gsap.utils.random(0, 5) }));
    // Scroll: near photos rise faster than far ones as the cover leaves.
    tweens.push(gsap.to(p, { y: -(60 + 220 * d), ease: 'none', immediateRender: false, scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: true } }));
    movers.push({ x: gsap.quickTo(lean, 'x', { duration: 1.2, ease: 'power3.out' }), y: gsap.quickTo(lean, 'y', { duration: 1.2, ease: 'power3.out' }), d });
  });

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const r = cover.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    movers.forEach((m) => { m.x(-nx * 46 * m.d); m.y(-ny * 30 * m.d); });
  };
  const onLeave = () => movers.forEach((m) => { m.x(0); m.y(0); });
  cover.addEventListener('pointermove', onMove);
  cover.addEventListener('pointerleave', onLeave);

  return () => {
    cover.removeEventListener('pointermove', onMove);
    cover.removeEventListener('pointerleave', onLeave);
    tweens.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); });
    gsap.set(prints.flatMap((p) => [p, ...p.querySelectorAll<HTMLElement>('.lean, .drift')]), { clearProps: 'x,y,opacity,visibility' });
  };
}
