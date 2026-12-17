// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

// Half outline of the tree-shaped board (unit = board height), mirrored below.
const HALF = [[0, 0], [0.14, 0.28], [0.06, 0.28], [0.27, 0.56], [0.11, 0.56], [0.42, 0.86], [0.09, 0.86], [0.09, 1.04]];
const OUT = HALF.concat(HALF.slice(1).reverse().map(([x, y]) => [-x, y]));
const LEDS = [[0, 0.17], [-0.07, 0.4], [0.07, 0.4], [-0.16, 0.64], [0.16, 0.64], [-0.27, 0.8], [0.27, 0.8], [0, 0.8]];
const CHASE = [0, 1, 3, 5, 7, 6, 4, 2], CHIP = [0, 0.66];
const TRACES = LEDS.map(([lx, ly]) => {
  const dx = lx - CHIP[0], dy = ly - CHIP[1], ax = Math.abs(dx), ay = Math.abs(dy);
  return ax > ay ? [[CHIP[0] + Math.sign(dx) * (ax - ay), CHIP[1]], [lx, ly]] : [[CHIP[0], CHIP[1] + Math.sign(dy) * (ay - ax)], [lx, ly]];
});

export default function scene() {
  const r = rng(7);
  let built = '', orns = [], N = 0, fx, fy, fvy, fr, fph, fvx;
  let pwx = 0, pwy = 0, pv = 0;
  const pos = (o) => { const a = o.th, d = o.L + o.u * 0.5; return [o.px - Math.sin(a) * d, Math.cos(a) * d]; };

  const build = (s) => {
    const key = s.W + 'x' + s.H; if (key === built) return; built = key;
    const narrow = s.W < 640, n = narrow ? 5 : 7;
    const ubase = clamp(Math.min(s.W * 0.1, s.H * 0.2), 40, 140);
    const xs = narrow ? [0.1, 0.3, 0.52, 0.74, 0.92] : [0.07, 0.2, 0.34, 0.5, 0.64, 0.79, 0.93];
    const zs = [0.8, 1.05, 0.62, 0.95, 0.72, 1.12, 0.85], ls = narrow ? [0.1, 0.38, 0.06, 0.3, 0.14] : [0.1, 0.3, 0.05, 0.38, 0.14, 0.46, 0.22];
    orns = xs.slice(0, n).map((xf, i) => {
      const idx = Math.min(i, 6), z = zs[idx], u = ubase * z * (narrow ? 1.6 : 1);
      let L = ls[idx] * s.H; if (xf < 0.42) L = Math.min(L, s.H * 0.62 - u * 1.05);
      L = Math.max(L, 0.04 * s.H);
      return { px: xf * s.W, L, u, z, th: Math.sin(i * 2.1) * 0.12, om: 0, k: 6 * 250 / (L + u), mode: i % 3, flash: 0, ph: r() * 9, ph2: LEDS.map(() => r() * TAU), next: 5 + r() * 6, auto: i };
    });
    N = narrow ? 70 : clamp(Math.round(s.W * 0.17), 120, 240);
    fx = new Float32Array(N); fy = new Float32Array(N); fvy = new Float32Array(N); fr = new Float32Array(N); fph = new Float32Array(N); fvx = new Float32Array(N);
    for (let i = 0; i < N; i++) { fx[i] = r() * s.W; fy[i] = r() * s.H; fr[i] = 0.7 + r() * r() * 2.2; fvy[i] = 14 + fr[i] * 14; fph[i] = r() * TAU; }
  };

  const drawOrn = (g, s, o) => {
    const u = o.u, a = 0.4 + 0.5 * clamp((o.z - 0.55) / 0.55, 0, 1);
    g.save(); g.translate(o.px, 0); g.rotate(o.th);
    g.strokeStyle = rgba(s.ink, a * 0.5); g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, o.L + u * 0.075); g.stroke();
    g.translate(0, o.L);
    const P = ([x, y]) => [x * u, y * u];
    // board
    g.beginPath(); OUT.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    g.fillStyle = rgba(s.ink, 0.07 * a); g.fill();
    g.strokeStyle = rgba(s.ink, a); g.lineWidth = Math.max(1.2, u * 0.014); g.stroke();
    // mounting hole
    g.beginPath(); g.arc(0, u * 0.075, u * 0.022, 0, TAU); g.strokeStyle = rgba(s.ink, a); g.stroke();
    // traces and chip
    g.strokeStyle = rgba(s.ink, a * 0.32); g.lineWidth = Math.max(0.8, u * 0.008);
    g.beginPath(); for (const [p1, p2] of TRACES) { const [x0, y0] = P(CHIP), [x1, y1] = P(p1), [x2, y2] = P(p2); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); } g.stroke();
    g.fillStyle = rgba(s.ink, a * 0.8); g.fillRect(-u * 0.035, u * (CHIP[1] - 0.035), u * 0.07, u * 0.07);
    // mode button on the trunk, flashing on a change
    g.strokeStyle = rgba(s.ink, a * 0.8); g.strokeRect(-u * 0.03, u * 0.94, u * 0.06, u * 0.06);
    if (o.flash > 0.02) { g.fillStyle = rgba(s.accent2, o.flash); g.fillRect(-u * 0.03, u * 0.94, u * 0.06, u * 0.06); }
    // LEDs
    const t = s.t;
    for (let i = 0; i < 8; i++) {
      let v = 0, col = s.accent;
      if (o.mode === 0) { const rank = CHASE.indexOf(i), head = Math.floor(t * 9 + o.ph) % 8; v = rank === head ? 1 : rank === (head + 7) % 8 ? 0.4 : 0; }
      else if (o.mode === 1) { const ph = Math.floor(t * 2.2 + o.ph) % 2; v = i % 2 === ph ? 1 : 0; if (i % 2) col = s.accent2; }
      else v = clamp(Math.sin(t * (1.6 + i * 0.37) + o.ph2[i]) * 2.4 - 0.7, 0, 1);
      const [x, y] = P(LEDS[i]), rr = u * 0.026;
      g.beginPath(); g.arc(x, y, rr, 0, TAU);
      g.strokeStyle = rgba(s.ink, a * 0.55); g.lineWidth = 1; g.stroke();
      if (v > 0.02) { g.fillStyle = rgba(col, v * Math.min(1, a + 0.2)); g.beginPath(); g.arc(x, y, rr * 1.15, 0, TAU); g.fill(); }
    }
    g.restore();
  };

  return {
    pointer(s, x, y) { pv = Math.min(1500, Math.hypot(x - pwx, y - pwy) / Math.max(0.008, s.dt || 0.016)); pwx = x; pwy = y; },
    down(s, x, y) {
      let best = null, bd = 1e9;
      for (const o of orns) { const [cx, cy] = pos(o), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = o; } }
      if (best && bd < best.u * 1.2 + 60) { best.mode = (best.mode + 1) % 3; best.flash = 1; best.om += (x < best.px ? 1 : -1) * 0.7; }
    },
    draw(s) {
      const { g, W, H: Hh } = s; build(s);
      const dt = s.dt, wind = s.mx > -500; pv *= Math.exp(-dt * 3);
      // snow
      const R = Math.min(W, 1400) * 0.14 + 60;
      for (let i = 0; i < N; i++) {
        if (dt) {
          if (wind) {
            const dx = fx[i] - s.mx, dy = fy[i] - s.my, d = Math.hypot(dx, dy);
            if (d < R && d > 1) { const f = (1 - d / R); fvx[i] += (dx / d) * f * f * (500 + pv * 0.5) * dt; fy[i] += (dy / d) * f * f * 60 * dt; }
          }
          fvx[i] *= Math.exp(-dt * 1.4);
          fx[i] += (fvx[i] + Math.sin(s.t * 0.6 + fph[i]) * 9) * dt; fy[i] += fvy[i] * dt;
          if (fy[i] > Hh + 4) { fy[i] = -4; fx[i] = (fx[i] + 97) % W; }
          if (fx[i] < -4) fx[i] += W + 8; else if (fx[i] > W + 4) fx[i] -= W + 8;
        }
      }
      for (let b = 0; b < 3; b++) {
        g.fillStyle = rgba(s.ink, 0.28 + b * 0.22); g.beginPath();
        for (let i = 0; i < N; i++) { const rb = fr[i] < 1.1 ? 0 : fr[i] < 1.9 ? 1 : 2; if (rb !== b) continue; g.moveTo(fx[i] + fr[i], fy[i]); g.arc(fx[i], fy[i], fr[i], 0, TAU); }
        g.fill();
      }
      // A garland of fairy lights strung across the top, twinkling red and gold.
      for (let row = 0; row < 2; row++) {
        const y0 = Hh * (row ? 0.035 : 0.0), sag = Hh * (row ? 0.07 : 0.1), spans = W < 640 ? 2 : 3;
        for (let k = 0; k < spans; k++) {
          const xa = (k / spans) * W - (row ? W / spans / 2 : 0), xb = xa + W / spans;
          const yAt = (u) => y0 + Math.sin(Math.PI * u) * sag;
          g.strokeStyle = rgba(s.ink, 0.35); g.lineWidth = 1;
          g.beginPath(); for (let j = 0; j <= 24; j++) { const u = j / 24; j ? g.lineTo(lerp(xa, xb, u), yAt(u)) : g.moveTo(xa, yAt(0)); } g.stroke();
          const nb = 7;
          for (let j = 1; j < nb; j++) {
            const u = j / nb, x = lerp(xa, xb, u), y = yAt(u), id = row * 50 + k * 10 + j;
            const on = 0.35 + 0.65 * clamp(Math.sin(s.t * (0.9 + (id % 5) * 0.23) + id * 1.7) * 1.6, 0, 1);
            const col = id % 2 ? s.accent2 : s.accent, rr = W < 640 ? 2.6 : 3.4;
            g.fillStyle = rgba(col, on * 0.25); g.beginPath(); g.arc(x, y + rr * 1.6, rr * 3, 0, TAU); g.fill();
            g.fillStyle = rgba(col, on); g.beginPath(); g.ellipse(x, y + rr * 1.6, rr * 0.8, rr * 1.2, 0, 0, TAU); g.fill();
            g.fillStyle = rgba(s.ink, 0.5); g.fillRect(x - rr * 0.5, y, rr, rr * 0.7);
          }
        }
      }
      // ornaments
      for (const o of orns) {
        if (dt) {
          const [cx, cy] = pos(o);
          let F = Math.sin(s.t * 0.37 + o.ph) * 0.5 + Math.sin(s.t * 0.91 + o.ph * 2) * 0.2;
          if (wind) { const d = Math.hypot(cx - s.mx, cy - s.my), Rr = o.u * 2.4 + 90; if (d < Rr) F += Math.sign(cx - s.mx || 1) * (1 - d / Rr) * (3.2 + pv * 0.004); }
          o.om += (-o.k * Math.sin(o.th) - 0.35 * o.om + F * 0.6) * dt; o.th = clamp(o.th + o.om * dt, -1.1, 1.1);
          o.flash *= Math.exp(-dt * 3);
          o.next -= dt; if (o.next < 0) { o.mode = (o.mode + 1) % 3; o.flash = 1; o.next = 7 + Math.abs(Math.sin(o.ph)) * 5; }
        }
      }
      for (const o of orns.slice().sort((a, b) => a.z - b.z)) drawOrn(g, s, o);
    },
  };
}
