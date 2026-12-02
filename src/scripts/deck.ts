// Shuffling card decks ([data-deck]). The top card slides off to the side and
// tucks in at the back; the rest step forward. Runs on its own every few
// seconds while the deck is on screen, pauses while you hover or focus it,
// and the Shuffle button deals the next card by hand.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const EVERY = 2.8; // seconds between automatic shuffles

export function setupDeck(deck: HTMLElement, reduced: boolean): () => void {
  const stack = deck.querySelector<HTMLElement>('.stack');
  if (!stack) return () => {};
  // The last card in the markup is on top.
  let order = [...stack.children].reverse() as HTMLElement[];
  if (order.length < 2) return () => {};
  const tilt = order.map((_, i) => [-3, 2.5, -1.5, 3.5, -2.5, 1][i % 6]);
  const tiltOf = new Map(order.map((c, i) => [c, tilt[i]]));

  const pose = (c: HTMLElement, depth: number) => ({
    x: depth * 8,
    y: depth * -8,
    rotation: (tiltOf.get(c) ?? 0) + depth * 2,
    zIndex: order.length - depth,
  });
  const layout = (duration: number) =>
    order.forEach((c, d) => gsap.to(c, { ...pose(c, d), duration, ease: 'expo.out', overwrite: 'auto' }));

  layout(0);

  // A chapter marked [data-deck-follow] wears the colours of whichever card is
  // on top (each company in its own colourway) and swaps its caption to match.
  const host = deck.closest<HTMLElement>('[data-deck-follow]');
  const caption = host?.querySelector<HTMLElement>('[data-deck-caption]');
  const first = order[0];
  const follow = (card: HTMLElement, instant = reduced) => {
    if (!host) return;
    const { bg, ink, accent, caption: line } = card.dataset;
    const canvases = host.querySelectorAll('canvas[data-signal]');
    const recolor = () => canvases.forEach((c) => c.dispatchEvent(new Event('signal:recolor')));
    if (bg && ink) {
      const to = { backgroundColor: bg, color: ink, '--bg': bg, '--fg': ink, '--look': accent ?? ink };
      if (instant) { gsap.killTweensOf(host); gsap.set(host, to); recolor(); }
      else gsap.to(host, { ...to, duration: 0.8, ease: 'power2.inOut', overwrite: 'auto', onUpdate: recolor });
    }
    if (caption && line && (instant || caption.textContent !== line)) {
      if (instant) { gsap.killTweensOf(caption); gsap.set(caption, { autoAlpha: 1, y: 0 }); caption.textContent = line; }
      else gsap.timeline()
        .to(caption, { autoAlpha: 0, y: -8, duration: 0.22, ease: 'power2.in', overwrite: 'auto' })
        .add(() => { caption.textContent = line; })
        .fromTo(caption, { y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'expo.out' });
    }
  };

  let busy = false, queued = false;
  const shuffle = () => {
    // A press during a shuffle is kept and played straight after it.
    if (busy) { queued = true; return; }
    busy = true;
    const top = order[0];
    order = [...order.slice(1), top];
    follow(order[0]);
    if (reduced) {
      layout(0);
      busy = false;
      return;
    }
    gsap.timeline({ onComplete: () => { busy = false; if (queued) { queued = false; shuffle(); } } })
      .to(top, { xPercent: 112, rotation: 16, duration: 0.42, ease: 'power2.in' })
      .add(() => {
        gsap.set(top, { zIndex: 0 });
        order.slice(0, -1).forEach((c, d) => gsap.to(c, { ...pose(c, d), duration: 0.6, ease: 'expo.out' }));
      })
      .to(top, { ...pose(top, order.length - 1), xPercent: 0, duration: 0.7, ease: 'expo.out' });
  };

  const next = deck.querySelector<HTMLButtonElement>('[data-deck-next]');
  const onNext = () => { shuffle(); timer?.restart(true); };
  next?.addEventListener('click', onNext);

  // Automatic shuffling: only on screen, never under the pointer or focus.
  let timer: gsap.core.Tween | null = null;
  let held = false, onScreen = false;
  const tick = () => { if (onScreen && !held && !document.hidden) shuffle(); timer = gsap.delayedCall(EVERY, tick); };
  const hold = () => { held = true; };
  const release = () => { held = false; };
  let st: ScrollTrigger | null = null;
  if (!reduced) {
    timer = gsap.delayedCall(EVERY + 0.8, tick);
    st = ScrollTrigger.create({ trigger: deck, start: 'top 85%', end: 'bottom 10%', onToggle: (s) => { onScreen = s.isActive; } });
    stack.addEventListener('pointerenter', hold);
    stack.addEventListener('pointerleave', release);
    deck.addEventListener('focusin', hold);
    deck.addEventListener('focusout', release);

    // Deal the cards in the first time the deck arrives.
    gsap.from(order.slice().reverse(), {
      y: 140, x: (i) => (i % 2 ? 70 : -70), rotation: (i) => (i % 2 ? 22 : -22), autoAlpha: 0,
      duration: 1.1, ease: 'expo.out', stagger: 0.1,
      scrollTrigger: { trigger: deck, start: 'top 82%', once: true },
    });
  }

  return () => {
    // Back to the first card's colours, matching the reset stack on the next setup.
    follow(first, true);
    timer?.kill();
    st?.kill();
    next?.removeEventListener('click', onNext);
    stack.removeEventListener('pointerenter', hold);
    stack.removeEventListener('pointerleave', release);
    deck.removeEventListener('focusin', hold);
    deck.removeEventListener('focusout', release);
  };
}
