// The home page's film reel (src/components/FilmReel.astro): rolls the strip
// slowly to the left and loops it (the roll is printed twice). Stops while the
// pointer is over it, while a frame has keyboard focus, while it's off screen
// or the tab is hidden, and when the Pause button is pressed. With reduced
// motion it never rolls; the strip scrolls sideways by hand instead.
const SPEED = 40; // px per second

export function setupFilm(root: HTMLElement, motion: boolean): () => void {
  const track = root.querySelector<HTMLElement>('[data-film-track]');
  const button = root.querySelector<HTMLButtonElement>('[data-film-pause]');
  if (!track) return () => {};
  if (!motion) {
    root.classList.add('still');
    return () => root.classList.remove('still');
  }

  let half = track.scrollWidth / 2;
  const ro = new ResizeObserver(() => { half = track.scrollWidth / 2; });
  ro.observe(track);
  let x = 0, last = 0, raf = 0, paused = false, hover = false, focus = false, visible = true;
  const sync = () => {
    if (!button) return;
    button.textContent = paused ? 'Play' : 'Pause';
    button.setAttribute('aria-pressed', String(paused));
  };
  const toggle = () => { paused = !paused; sync(); };
  const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') hover = true; };
  const leave = () => { hover = false; };
  const focusIn = () => { focus = true; };
  const focusOut = () => { focus = false; };
  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; });

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!paused && !hover && !focus && visible && !document.hidden) {
      x -= SPEED * dt;
      if (-x >= half) x += half;
      track.style.transform = `translate3d(${x}px,0,0)`;
    }
    raf = requestAnimationFrame(frame);
  };

  sync();
  button?.addEventListener('click', toggle);
  root.addEventListener('pointerenter', enter);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('focusin', focusIn);
  root.addEventListener('focusout', focusOut);
  io.observe(root);
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    button?.removeEventListener('click', toggle);
    root.removeEventListener('pointerenter', enter);
    root.removeEventListener('pointerleave', leave);
    root.removeEventListener('focusin', focusIn);
    root.removeEventListener('focusout', focusOut);
    track.style.transform = '';
  };
}
