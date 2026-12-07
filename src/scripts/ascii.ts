// ASCII scope for the 404 page. Each frame a tiny brightness field is worked
// out per character cell (two traces plus noise, a "probe" glow under the
// pointer) and drawn as characters from a density ramp in Martian Mono.
// Only the traces near the probe get their waveform back; the rest is a
// noisy flat line. Stops off screen; with reduced motion it draws one frame
// and redraws on pointer move.
const RAMP = ' .:-=+*#%@';
let stop: (() => void) | null = null;

export function initAscii() {
  stop?.();
  stop = null;
  const cv = document.querySelector<HTMLCanvasElement>('[data-ascii]');
  if (!cv) return;
  const x = cv.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, cols = 0, rows = 0, cw = 0, ch = 0, raf = 0, visible = true;
  let px = 0.72, py = 0.42, pk = 0.35; // probe position and strength
  const font = getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace';

  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    cw = W < 640 ? 9 : 11; ch = cw * 1.7;
    cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
    x.font = `${Math.round(cw * 1.25)}px ${font}`;
    x.textBaseline = 'top';
  }
  const hash = (i: number, j: number, t: number) => {
    const s = Math.sin(i * 12.9898 + j * 78.233 + t * 3.1) * 43758.5453;
    return s - Math.floor(s);
  };
  function frame(now: number) {
    const t = now / 1000;
    x.clearRect(0, 0, W, H);
    const tk = Math.floor(t * 12);
    for (let j = 0; j < rows; j++) {
      const v = j / rows;
      for (let i = 0; i < cols; i++) {
        const u = i / cols;
        const near = Math.exp(-(((u - px) * 1.6) ** 2) * 18) * pk;
        // Trace 1: a sine that only comes back near the probe.
        const y1 = 0.38 + near * 0.16 * Math.sin(u * 40 - t * 3) + (hash(i, 0, tk) - 0.5) * 0.012;
        // Trace 2: a square wave, flattened to a line away from the probe.
        const y2 = 0.62 + near * 0.08 * Math.sign(Math.sin(u * 26 - t * 2)) + (hash(i, 1, tk) - 0.5) * 0.01;
        let b = Math.exp(-((v - y1) ** 2) * 2600) + 0.75 * Math.exp(-((v - y2) ** 2) * 3200);
        const d = Math.hypot((u - px) * (W / H), v - py);
        b += 0.28 * Math.exp(-d * d * 40) * pk;
        b += hash(i, j, tk) < 0.012 ? 0.25 : 0; // snow
        const k = Math.min(RAMP.length - 1, Math.floor(b * RAMP.length));
        if (k < 1) continue;
        x.fillStyle = d < 0.09 && pk > 0.5 ? '#e0b25a' : b > 0.55 ? 'rgba(236,231,221,0.9)' : 'rgba(236,231,221,0.38)';
        x.fillText(RAMP[k], i * cw, j * ch);
      }
    }
    pk += ((target ? 1 : 0.35) - pk) * 0.05;
    if (!still && visible) raf = requestAnimationFrame(frame);
  }
  let target = false;
  const area = cv.parentElement!;
  const move = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    px = (e.clientX - r.left) / r.width; py = (e.clientY - r.top) / r.height; target = true;
    if (still) { pk = 1; frame(performance.now()); }
  };
  const leave = () => { target = false; };
  area.addEventListener('pointermove', move);
  area.addEventListener('pointerleave', leave);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !still) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } });
  io.observe(cv);
  const ro = new ResizeObserver(() => { size(); if (still) frame(performance.now()); });
  ro.observe(cv);
  size();
  frame(performance.now());
  stop = () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); area.removeEventListener('pointermove', move); area.removeEventListener('pointerleave', leave); };
  document.addEventListener('astro:before-swap', () => { stop?.(); stop = null; }, { once: true });
}
