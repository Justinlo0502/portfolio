import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { setupDeck } from './deck';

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
  // Treat any frame longer than 200ms (page setup on a slow phone, a busy
  // first paint) as a normal 33ms frame, so a long frame can't skip a title's
  // reveal to its end. Lenis's usual lagSmoothing(0) did exactly that.
  gsap.ticker.lagSmoothing(200, 33);
}

// Expo-out, the site's one entrance curve: fast start, long soft settle.
const EASE = 'expo.out';

// Each kind of hook and the animation it gets. Kept in one table so every
// page uses the same vocabulary.
const BUILDERS: Record<string, (el: HTMLElement) => void> = {
  // Display titles: split into lines, each slides up out of its own mask.
  split: (el) => {
    // A title that just morphed in from the previous page (view transition) has
    // already had its entrance; sliding it in again would play two at once.
    if ('morphed' in el.dataset) return;
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit: (self) => {
        const tween = gsap.from(self.lines, { yPercent: 115, duration: 1.15, ease: EASE, stagger: 0.07, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
        // The lines now sit hidden in their masks, so the title can be shown (global.css hides it until now).
        el.dataset.splitReady = '';
        return tween;
      },
    });
  },
  // Credits lists type in row by row, like a readout.
  credits: (el) => {
    gsap.from(el.children, { autoAlpha: 0, x: -8, duration: 0.5, ease: 'power2.out', stagger: 0.035, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  },
  // Supporting copy rises a short way.
  rise: (el) => {
    gsap.from(el, { y: 24, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
  },
  // Gallery photos and board cards: uncovered by a wipe, like a print pulled from a sleeve.
  reveal: (el) => {
    gsap.from(el, { clipPath: 'inset(100% 0% 0% 0%)', y: 40, duration: 1.1, ease: EASE, scrollTrigger: { trigger: el, start: 'top 90%', once: true }, clearProps: 'clipPath' });
  },
  // Big stats count up from zero, Wrapped-style.
  count: (el) => {
    const to = Number(el.dataset.count) || 0;
    const n = { v: 0 };
    gsap.fromTo(n, { v: 0 }, {
      v: to,
      duration: 1.4,
      ease: 'power2.out',
      onStart: () => (el.textContent = '0'),
      onUpdate: () => (el.textContent = String(Math.round(n.v))),
      onComplete: () => (el.textContent = String(to)),
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  },
  // Photo piles: prints are tossed onto the table one by one.
  pile: (el) => {
    gsap.from(el.children, {
      y: 120,
      x: (i) => (i % 2 ? 60 : -60),
      rotation: (i) => (i % 2 ? 24 : -24),
      autoAlpha: 0,
      duration: 1.1,
      ease: EASE,
      stagger: 0.12,
      scrollTrigger: { trigger: el, start: 'top 80%', once: true },
    });
  },
  // Photos in a look drift slightly against the scroll.
  parallax: (el) => {
    gsap.fromTo(el, { yPercent: 5 }, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  },
  // Journal frames develop in, like prints in the tray.
  develop: (el) => {
    gsap.from(el.querySelectorAll('.frame:not(.blank)'), {
      filter: 'brightness(2.2) contrast(0.4)',
      opacity: 0.2,
      duration: 1.2,
      ease: 'power2.out',
      stagger: { each: 0.05, from: 'random' },
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  },
};
const HOOKS = Object.keys(BUILDERS).map((k) => `[data-${k}]`).join(',');

let mm: gsap.MatchMedia | null = null;
let refreshTimer = 0;

// Called on every page load (including after a view transition).
export function initMotion() {
  // The browser stops painting while a view transition swaps the page, so
  // GSAP's clock stalls, and the next frame can jump it ahead
  // by the whole stall. Tweens created now would start already finished
  // (titles appeared without their reveal after every navigation). Bring the
  // clock up to date first so new tweens start from zero.
  gsap.ticker.tick();
  ensureLenis();
  lenis?.resize();
  mm?.revert();
  mm = gsap.matchMedia();

  // Everything lives inside matchMedia, so switching on reduced motion
  // reverts it all and leaves the content plainly visible.
  mm.add({ motion: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 861px)' }, (c) => {
    const { motion, wide } = c.conditions as { motion: boolean; wide: boolean };
    // Card decks shuffle in both modes; with reduced motion the Shuffle button swaps cards instantly.
    const cleanups = [...document.querySelectorAll<HTMLElement>('[data-deck]')].map((d) => setupDeck(d, !motion));
    if (!motion) return () => cleanups.forEach((f) => f());

    // Build in document order, top to bottom, as ScrollTrigger expects.
    document.querySelectorAll<HTMLElement>(HOOKS).forEach((el) => {
      for (const k in BUILDERS) if (k in el.dataset) BUILDERS[k](el);
    });

    // On wide screens each home chapter's photo pile drifts as you scroll through it.
    if (wide) {
      document.querySelectorAll<HTMLElement>('[data-chapter] [data-deck] .stack').forEach((el) => {
        gsap.fromTo(el, { yPercent: 6 }, { yPercent: -6, ease: 'none', scrollTrigger: { trigger: el.closest('[data-chapter]'), start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    }
    return () => cleanups.forEach((f) => f());
  });

  // Fonts and photos change the page height after load; re-measure once they settle.
  const refresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
  };
  document.fonts?.ready.then(refresh);
  document.querySelectorAll('img').forEach((img) => {
    if (!img.complete) img.addEventListener('load', refresh, { once: true });
  });
}

// Before a view transition swaps pages: flag titles on the incoming page that
// share a morph name with a title on the current one. The morph is their entrance.
export function markMorphs(next: Document) {
  const here = new Set([...document.querySelectorAll<HTMLElement>('[data-morph]')].map((el) => el.dataset.morph));
  next.querySelectorAll<HTMLElement>('[data-morph]').forEach((el) => {
    if (here.has(el.dataset.morph)) el.dataset.morphed = '';
  });
}

export function scrollToTop() {
  lenis?.scrollTo(0, { immediate: true });
}
