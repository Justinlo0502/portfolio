import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenis: Lenis | null = null;
let ctx: gsap.Context | null = null;

// Smooth scroll, created once and kept across view transitions.
function ensureLenis() {
  if (lenis || still()) return;
  lenis = new Lenis({ lerp: 0.1, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Called on every page load (including after a view transition).
export function initMotion() {
  ensureLenis();
  lenis?.resize();
  ctx?.revert();
  if (still()) return;

  ctx = gsap.context(() => {
    // Display titles: split into lines, each slides up out of its own mask.
    gsap.utils.toArray<HTMLElement>('[data-split]').forEach((el) => {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.lines, {
            yPercent: 115,
            duration: 1.15,
            ease: 'expo.out',
            stagger: 0.07,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          }),
      });
    });

    // Credits lists type in row by row, like a readout.
    gsap.utils.toArray<HTMLElement>('[data-credits]').forEach((el) => {
      gsap.from(el.children, {
        opacity: 0,
        x: -8,
        duration: 0.5,
        ease: 'power2.out',
        stagger: 0.035,
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });

    // Photos in a look drift slightly against the scroll.
    gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
      gsap.fromTo(el, { yPercent: 5 }, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    // Journal frames develop in, like prints in the tray.
    gsap.utils.toArray<HTMLElement>('[data-develop]').forEach((el) => {
      gsap.from(el.querySelectorAll('.frame:not(.blank)'), {
        filter: 'brightness(2.2) contrast(0.4)',
        opacity: 0.2,
        duration: 1.2,
        ease: 'power2.out',
        stagger: { each: 0.05, from: 'random' },
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      });
    });
  });
}

export function scrollToTop() {
  lenis?.scrollTo(0, { immediate: true });
}
