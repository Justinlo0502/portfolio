// After hours scenes: each hobby gets its own background instead of the signal.
// Drawn on a plain canvas 2D as printed linework in the section's ink, with the
// look's accent spent on one detail per scene.
//
//   <canvas data-scene="boats|staves|barbells|viewfinder|pitch">
//
// Ink = the canvas's CSS `color`; accent = `--look` on the parent section.
// Scenes pause off screen. Under prefers-reduced-motion each scene draws one
// still frame and redraws only when the pointer moves.

type Kind = 'boats' | 'staves' | 'barbells' | 'viewfinder' | 'pitch';
// Page backgrounds (one per engineering page) live in ./backgrounds/ and load only
// on the page that uses them.
const PAGE_SCENES: Record<string, () => Promise<{ default: () => Scene }>> = {
  'hpv-circuit': () => import('./backgrounds/hpv-circuit'),
  'agilex-package': () => import('./backgrounds/agilex-package'),
  'fpga-fabric': () => import('./backgrounds/fpga-fabric'),
  'edl-rover': () => import('./backgrounds/edl-rover'),
  'riscv-coherence': () => import('./backgrounds/riscv-coherence'),
  'healfy-route': () => import('./backgrounds/healfy-route'),
  'rover-drive': () => import('./backgrounds/rover-drive'),
  'squat-judges': () => import('./backgrounds/squat-judges'),
  'ssb-waterfall': () => import('./backgrounds/ssb-waterfall'),
  'ornament-snow': () => import('./backgrounds/ornament-snow'),
  'synth-keys': () => import('./backgrounds/synth-keys'),
  'site-press': () => import('./backgrounds/site-press'),
};
type RGB = [number, number, number];

type S = {
  g: CanvasRenderingContext2D;
  W: number;
  H: number;
  t: number;   // seconds
  dt: number;
  mx: number;  // smoothed pointer, CSS px; < -500 means no pointer
  my: number;
  ink: RGB;
  accent: RGB;
  accent2: RGB; // second colour (`--look2`), where a club has one
  still: boolean;
  quiet: boolean; // drawn behind words: keep solid shapes darker than the copy
};
type Scene = { draw: (s: S) => void; pointer?: (s: S, x: number, y: number) => void; down?: (s: S, x: number, y: number) => void };

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const smooth = (u: number) => u * u * (3 - 2 * u);
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`;

function parse(c: string, fallback: RGB): RGB {
  const hex = c.trim().match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as RGB;
  const m = c.match(/[\d.]+/g)?.map(Number);
  return m && m.length >= 3 ? [m[0], m[1], m[2]] : fallback;
}

// Small seeded random, so every visit draws the same music and the same crews.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Dragon boat: three crews pulling across engraved water, near ones bigger.
// Paddles catch, pull and recover in time; every stroke surges the boat and
// leaves puddles behind. The pointer drops ripples on the water.

function boats(): Scene {
  type Ripple = { x: number; y: number; r: number; max: number; life: number; age: number };
  const lanes = [
    { y: 0.4, s: 0.55, v: 26, rate: 0.95, x: 0.6 },
    { y: 0.62, s: 0.8, v: 34, rate: 1.08, x: 0.05 },
    { y: 0.86, s: 1.1, v: 42, rate: 1.18, x: 0.42 },
  ].map((l) => ({ ...l, px: -1, phase: l.x, last: 0 }));
  const ripples: Ripple[] = [];
  let lastPointer = { x: -999, y: -999 };
  const SEATS = 10, PULL = 0.42;

  const len = (s: S) => clamp(Math.min(s.W, 1400) * 0.4, 230, 560);
  const horizon = (s: S) => s.H * 0.3;

  const addRipple = (x: number, y: number, max: number, life = 1.8) => {
    if (ripples.length > 70) ripples.shift();
    ripples.push({ x, y, r: 2, max, life, age: 0 });
  };

  // Blade position (relative to the paddler's hip) and torso lean for a phase 0..1.
  const stroke = (p: number, L: number) => {
    if (p < PULL) {
      const u = smooth(p / PULL);
      return { bx: lerp(0.07, -0.02, u) * L, by: 0.022 * L, lean: lerp(0.62, -0.12, u), wet: true };
    }
    const u = (p - PULL) / (1 - PULL);
    return { bx: lerp(-0.02, 0.07, smooth(u)) * L, by: (0.022 - Math.sin(Math.PI * Math.min(1, u * 1.08)) * 0.05) * L, lean: lerp(-0.12, 0.62, smooth(u)), wet: false };
  };

  const drawBoat = (s: S, x: number, wl: number, L: number, phase: number, alpha: number) => {
    const { g } = s;
    const ink = rgba(s.ink, alpha), acc = rgba(s.accent, Math.min(1, alpha * 1.15)), acc2 = rgba(s.accent2, Math.min(1, alpha * 1.15));
    const P = (u: number) => x + u * L, Y = (v: number) => wl + v * L;

    // Wake: two dashed lines spreading behind the stern.
    g.save();
    g.setLineDash([L * 0.03, L * 0.02]);
    g.lineWidth = Math.max(0.8, L * 0.0025);
    for (const side of [-1, 1]) {
      const grad = g.createLinearGradient(P(0), 0, P(-0.9), 0);
      grad.addColorStop(0, rgba(s.ink, alpha * 0.7));
      grad.addColorStop(1, rgba(s.ink, 0));
      g.strokeStyle = grad;
      g.beginPath();
      g.moveTo(P(0.02), Y(0.012));
      g.quadraticCurveTo(P(-0.4), Y(0.012 + side * 0.01), P(-0.9), Y(0.012 + side * 0.05 + (side > 0 ? 0.02 : 0)));
      g.stroke();
    }
    g.restore();

    // Steerer at the stern, standing, with the long sweep oar.
    g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round';
    g.lineWidth = Math.max(1.2, L * 0.0075);
    g.beginPath(); g.moveTo(P(0.075), Y(-0.03)); g.lineTo(P(0.08), Y(-0.088)); g.stroke();
    g.beginPath(); g.arc(P(0.081), Y(-0.1), L * 0.011, 0, TAU); g.fill();
    g.lineWidth = Math.max(1, L * 0.004);
    g.beginPath(); g.moveTo(P(0.1), Y(-0.075)); g.lineTo(P(-0.07), Y(0.018)); g.stroke();
    g.lineWidth = Math.max(1.5, L * 0.01);
    g.beginPath(); g.moveTo(P(-0.035), Y(0.0)); g.lineTo(P(-0.075), Y(0.022)); g.stroke();

    // Paddlers: torso, head and paddle, all in time with the drum.
    for (let i = 0; i < SEATS; i++) {
      const hip = 0.2 + (i / (SEATS - 1)) * 0.58;
      const st = stroke(phase, L);
      const tl = 0.045 * L;
      const sx = P(hip) + Math.sin(st.lean) * tl, sy = Y(-0.032) - Math.cos(st.lean) * tl;
      g.lineWidth = Math.max(1.4, L * 0.009);
      g.beginPath(); g.moveTo(P(hip), Y(-0.032)); g.lineTo(sx, sy); g.stroke();
      g.beginPath(); g.arc(sx + Math.sin(st.lean) * L * 0.012, sy - L * 0.012, L * 0.0095, 0, TAU); g.fill();
      // Top hand rides ahead of the shoulder; the shaft runs down to the blade.
      const hx = sx + L * 0.016, hy = sy - L * 0.008;
      const bx = P(hip) + st.bx, by = wl + st.by;
      g.lineWidth = Math.max(0.9, L * 0.0035);
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(bx, by); g.stroke();
      g.lineWidth = Math.max(1.6, L * 0.011);
      g.beginPath(); g.moveTo(lerp(hx, bx, 0.68), lerp(hy, by, 0.68)); g.lineTo(bx, by); g.stroke();
    }

    // Hull: a long low crescent.
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(P(0.015), Y(-0.034));
    g.quadraticCurveTo(P(0.5), Y(-0.02), P(0.965), Y(-0.04));
    g.lineTo(P(0.95), Y(0.006));
    g.quadraticCurveTo(P(0.5), Y(0.024), P(0.05), Y(0.008));
    g.closePath(); g.fill();
    // A painted scale line along the side, in the club's second colour.
    g.strokeStyle = rgba(s.accent2, alpha * 0.9);
    g.lineWidth = Math.max(0.8, L * 0.003);
    g.setLineDash([L * 0.012, L * 0.008]);
    g.beginPath(); g.moveTo(P(0.06), Y(-0.012)); g.quadraticCurveTo(P(0.5), Y(-0.0), P(0.93), Y(-0.018)); g.stroke();
    g.setLineDash([]);

    // Dragon head at the bow in the accent; the curled tail at the stern and the drum in the second colour.
    g.fillStyle = acc;
    g.beginPath();
    g.moveTo(P(0.935), Y(-0.036));
    g.bezierCurveTo(P(0.985), Y(-0.05), P(0.995), Y(-0.09), P(0.992), Y(-0.118));
    g.lineTo(P(1.052), Y(-0.114));
    g.lineTo(P(1.06), Y(-0.1));
    g.lineTo(P(1.022), Y(-0.099));
    g.lineTo(P(1.048), Y(-0.083));
    g.bezierCurveTo(P(1.005), Y(-0.074), P(0.99), Y(-0.04), P(0.958), Y(-0.01));
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(P(0.99), Y(-0.116)); g.lineTo(P(0.962), Y(-0.15)); g.lineTo(P(1.0), Y(-0.122));
    g.closePath(); g.fill();
    g.fillStyle = acc2;
    g.beginPath();
    g.moveTo(P(0.03), Y(-0.03));
    g.bezierCurveTo(P(-0.008), Y(-0.04), P(-0.028), Y(-0.07), P(-0.016), Y(-0.105));
    g.bezierCurveTo(P(-0.004), Y(-0.08), P(0.012), Y(-0.058), P(0.055), Y(-0.034));
    g.closePath(); g.fill();

    // Drummer facing the crew, striking on the catch.
    const hit = phase < 0.12 ? 1 - phase / 0.12 : 0;
    g.fillStyle = acc2;
    g.beginPath(); g.ellipse(P(0.905), Y(-0.05), L * 0.012, L * 0.014, 0, 0, TAU); g.fill();
    g.fillStyle = ink; g.strokeStyle = ink;
    g.lineWidth = Math.max(1.4, L * 0.009);
    g.beginPath(); g.moveTo(P(0.875), Y(-0.034)); g.lineTo(P(0.872), Y(-0.08)); g.stroke();
    g.beginPath(); g.arc(P(0.872), Y(-0.094), L * 0.0095, 0, TAU); g.fill();
    g.lineWidth = Math.max(0.9, L * 0.004);
    const ang = lerp(-1.1, 0.25, hit);
    g.beginPath(); g.moveTo(P(0.874), Y(-0.072)); g.lineTo(P(0.874) + Math.cos(ang) * L * 0.035, Y(-0.072) + Math.sin(ang) * L * 0.035); g.stroke();
  };

  const towers = (() => {
    const r = rng(416);
    const out: { x: number; w: number; h: number }[] = [];
    for (let x = 0.5; x < 0.95; ) { const w = 0.008 + r() * 0.018; out.push({ x, w, h: 0.04 + r() * r() * 0.16 }); x += w + r() * 0.004; }
    return out;
  })();
  const drawShore = (s: S, hz: number) => {
    const { g, W } = s;
    const u = Math.min(W, 1400);
    g.fillStyle = rgba(s.ink, 0.12);
    g.strokeStyle = rgba(s.ink, 0.4);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(W * 0.42, hz);
    for (const b of towers) {
      const x = W * b.x, h = b.h * u * 0.32;
      g.lineTo(x, hz); g.lineTo(x, hz - h); g.lineTo(x + W * b.w, hz - h); g.lineTo(x + W * b.w, hz);
    }
    g.lineTo(W, hz);
    g.closePath(); g.fill(); g.stroke();
    // The tower: a tapering shaft, the pod, then the mast.
    const cx = W * 0.62, th = Math.min(hz * 0.78, u * 0.24), bw = Math.max(5, u * 0.008);
    g.beginPath();
    g.moveTo(cx - bw, hz); g.lineTo(cx - bw * 0.35, hz - th * 0.62); g.lineTo(cx + bw * 0.35, hz - th * 0.62); g.lineTo(cx + bw, hz);
    g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(cx, hz - th * 0.64, bw * 1.6, bw * 0.75, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(cx, hz - th * 0.68); g.lineTo(cx, hz - th); g.stroke();
  };

  return {
    pointer: (s, x, y) => {
      if (y < horizon(s)) return;
      if (Math.hypot(x - lastPointer.x, y - lastPointer.y) < 36) return;
      lastPointer = { x, y };
      const depth = (y - horizon(s)) / (s.H - horizon(s));
      addRipple(x, y, lerp(24, 70, depth), 2.2);
    },
    draw: (s) => {
      const { g, W, H, t, dt } = s;
      const L0 = len(s), hz = horizon(s);

      // Move the crews: each stroke surges the boat, the recovery glides.
      const order = lanes.map((l) => {
        const L = L0 * l.s;
        l.phase = (l.phase + dt * l.rate) % 1;
        const surge = l.phase < PULL ? Math.sin((Math.PI * l.phase) / PULL) : 0;
        if (l.px < 0) l.px = l.x * W;
        l.px += l.v * l.s * (0.55 + 0.9 * surge) * dt * (W < 600 ? 0.7 : 1);
        if (l.px > W + L * 0.15) l.px = -L * 1.1;
        // Puddles where every other blade leaves the water.
        if (!s.still && l.last < PULL && l.phase >= PULL) {
          for (let i = 0; i < SEATS; i += 2) {
            const hip = 0.2 + (i / (SEATS - 1)) * 0.58;
            addRipple(l.px + (hip - 0.02) * L, H * l.y + 0.02 * L, L * 0.05, 1.6);
          }
        }
        l.last = l.phase;
        return { l, L, wl: H * l.y };
      });

      // The far shore: a low Toronto skyline on the horizon, tower and all.
      drawShore(s, hz);

      // Engraved water: lines crowd toward the horizon, each dashed and drifting.
      const N = W < 600 ? 22 : 30;
      const lines: { y: number; k: number }[] = [];
      for (let k = 0; k < N; k++) lines.push({ y: hz + (H - hz) * Math.pow(k / (N - 1), 1.55), k });
      const drawLine = (ln: { y: number; k: number }) => {
        const depth = ln.k / (N - 1);
        g.strokeStyle = rgba(s.ink, lerp(0.22, 0.6, depth));
        g.lineWidth = lerp(0.6, 1.25, depth);
        g.setLineDash([lerp(18, 70, depth) + (ln.k % 3) * 9, lerp(8, 26, depth) + (ln.k % 4) * 5]);
        g.lineDashOffset = -t * lerp(4, 16, depth) - ln.k * 37;
        g.beginPath();
        const amp = lerp(0.6, 3.2, depth), f = lerp(0.03, 0.011, depth);
        for (let x = -10; x <= W + 10; x += 6) {
          let y = ln.y + Math.sin(x * f + t * 0.9 + ln.k * 1.3) * amp;
          for (const r of ripples) {
            const ry = (r.y - ln.y) / Math.max(4, r.r * 0.3);
            if (Math.abs(ry) > 1.5) continue;
            const d = Math.hypot((x - r.x) / r.r, ry) - 1;
            y += Math.exp(-d * d * 18) * 3 * (1 - r.age / r.life);
          }
          x <= -10 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
      };
      // Interleave water and boats by depth so near water passes over far hulls.
      let li = 0;
      for (const o of order) {
        while (li < lines.length && lines[li].y < o.wl) drawLine(lines[li++]);
        g.setLineDash([]);
        drawBoat(s, o.l.px, o.wl, o.L, o.l.phase, lerp(0.7, 1, o.l.s));
      }
      while (li < lines.length) drawLine(lines[li++]);
      g.setLineDash([]);

      // Ripples: flattened rings spreading and fading.
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.age += dt;
        r.r = lerp(2, r.max, 1 - Math.pow(1 - r.age / r.life, 2));
        if (r.age >= r.life) { ripples.splice(i, 1); continue; }
        const a = (1 - r.age / r.life) * 0.7;
        g.strokeStyle = rgba(s.ink, a);
        g.lineWidth = 1;
        g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, TAU); g.stroke();
        if (r.r > 10) { g.strokeStyle = rgba(s.ink, a * 0.5); g.beginPath(); g.ellipse(r.x, r.y, r.r * 0.6, r.r * 0.15, 0, 0, TAU); g.stroke(); }
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Music: staves drift like a page lifting in a breeze; the tune scrolls past in
// swing time and each note lights up as it crosses the playhead. The pointer
// bends the staves near it.

function staves(): Scene {
  type Note = { beat: number; step: number; kind: 'q' | 'e' | 'h' | 'r'; pair?: number };
  const MEASURES = 12;
  const tunes = [11, 29, 47].map((seed) => {
    const r = rng(seed);
    const notes: Note[] = [];
    let step = 4;
    for (let b = 0; b < MEASURES * 4; ) {
      const roll = r();
      const walk = () => (step = clamp(step + Math.round((r() - 0.5) * 5), -2, 10));
      if (roll < 0.14 && b % 4 < 3) { notes.push({ beat: b, step: walk(), kind: 'h' }); b += 2; }
      else if (roll < 0.5) { const a = walk(); const c = walk(); notes.push({ beat: b, step: a, kind: 'e', pair: c }); b += 1; }
      else if (roll < 0.58) { notes.push({ beat: b, step: 4, kind: 'r' }); b += 1; }
      else { notes.push({ beat: b, step: walk(), kind: 'q' }); b += 1; }
    }
    return notes;
  });
  const rows = [0.24, 0.55, 0.84];

  return {
    draw: (s) => {
      const { g, W, H, t } = s;
      const gap = clamp(H * 0.011, 7, 11);
      const bw = W < 600 ? 34 : 50;
      const period = MEASURES * 4 * bw;
      const play = W * (W < 600 ? 0.2 : 0.28);

      rows.forEach((row, k) => {
        const y0 = H * row;
        const speed = 28 + k * 6;
        const shift = (t * speed + k * 300) % period;
        const centre = (x: number) => {
          let y = y0 + Math.sin(x * 0.0042 + t * 0.35 + k * 2.1) * 16 + Math.sin(x * 0.011 - t * 0.5 + k) * 4;
          if (s.mx > -500) {
            const near = Math.exp(-(((x - s.mx) / 140) ** 2)) * Math.exp(-(((y0 - s.my) / 180) ** 2));
            y += (s.my - y0) * 0.22 * near;
          }
          return y;
        };
        const yAt = (x: number, st: number) => centre(x) + (4 - st) * (gap / 2);

        // Five lines.
        g.strokeStyle = rgba(s.ink, 0.55);
        g.lineWidth = 1;
        for (let l = 0; l < 5; l++) {
          g.beginPath();
          for (let x = -10; x <= W + 10; x += 8) {
            const y = yAt(x, l * 2);
            x <= -10 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();
        }

        // Barlines every four beats.
        g.lineWidth = 1.2;
        for (let m = 0; m < MEASURES; m++) {
          let x = m * 4 * bw - bw * 0.4 - shift;
          x = ((x % period) + period) % period - bw;
          if (x < -20 || x > W + 20) continue;
          g.beginPath(); g.moveTo(x, yAt(x, 0)); g.lineTo(x, yAt(x, 8)); g.stroke();
        }

        // Notes. Swing: the second eighth of each pair lands late (2:1).
        const head = (x: number, y: number, hollow: boolean, col: string, scale = 1) => {
          g.save();
          g.translate(x, y); g.rotate(-0.38); g.scale(scale, scale);
          g.beginPath(); g.ellipse(0, 0, gap * 0.64, gap * 0.44, 0, 0, TAU);
          if (hollow) { g.strokeStyle = col; g.lineWidth = 1.6; g.stroke(); } else { g.fillStyle = col; g.fill(); }
          g.restore();
        };
        const ledgers = (x: number, st: number) => {
          g.lineWidth = 1;
          for (let l = st <= -2 ? -2 : 10; st <= -2 ? l >= st : l <= st; l += st <= -2 ? -2 : 2) {
            const y = yAt(x, l);
            g.beginPath(); g.moveTo(x - gap, y); g.lineTo(x + gap, y); g.stroke();
          }
        };
        for (const n of tunes[k]) {
          let x = n.beat * bw - shift;
          x = ((x % period) + period) % period - bw;
          if (x < -40 || x > W + 40) continue;
          const lit = Math.exp(-(((x - play) / 26) ** 2));
          const col = lit > 0.25 ? rgba(s.accent, 1) : rgba(s.ink, 0.85);
          g.strokeStyle = col;
          if (n.kind === 'r') {
            // Quarter rest: a little zigzag.
            const y = centre(x);
            g.lineWidth = 1.8;
            g.beginPath();
            g.moveTo(x - gap * 0.2, y - gap * 1.4); g.lineTo(x + gap * 0.35, y - gap * 0.6);
            g.lineTo(x - gap * 0.25, y + gap * 0.1); g.lineTo(x + gap * 0.3, y + gap * 0.9);
            g.quadraticCurveTo(x - gap * 0.4, y + gap * 0.6, x, y + gap * 1.5);
            g.stroke();
            continue;
          }
          const steps = n.kind === 'e' ? [n.step, n.pair!] : [n.step];
          const xs = n.kind === 'e' ? [x, x + bw * (2 / 3)] : [x];
          const up = (steps[0] + (steps[1] ?? steps[0])) / 2 < 4;
          const stemLen = gap * 3.3;
          const tops: [number, number][] = [];
          steps.forEach((st, j) => {
            const nx = xs[j], ny = yAt(nx, st);
            const l2 = Math.exp(-(((nx - play) / 26) ** 2));
            const c2 = l2 > 0.25 ? rgba(s.accent, 1) : rgba(s.ink, 0.85);
            g.strokeStyle = rgba(s.ink, 0.55);
            if (st <= -2 || st >= 10) ledgers(nx, st);
            head(nx, ny, n.kind === 'h', c2, 1 + l2 * 0.35);
            const sx = nx + (up ? gap * 0.58 : -gap * 0.58);
            const ey = ny + (up ? -stemLen : stemLen);
            g.strokeStyle = c2; g.lineWidth = 1.3;
            g.beginPath(); g.moveTo(sx, ny + (up ? -gap * 0.15 : gap * 0.15)); g.lineTo(sx, ey); g.stroke();
            tops.push([sx, ey]);
          });
          if (n.kind === 'e') {
            // Beam the pair.
            g.strokeStyle = col; g.lineWidth = gap * 0.42; g.lineCap = 'butt';
            const [a, b] = tops;
            const ey = up ? Math.min(a[1], b[1]) : Math.max(a[1], b[1]);
            g.beginPath(); g.moveTo(a[0] - 0.6, ey); g.lineTo(b[0] + 0.6, ey + (b[1] - a[1]) * 0.25); g.stroke();
            // Restretch stems to the beam.
            g.lineWidth = 1.3;
            g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0], ey); g.moveTo(b[0], b[1]); g.lineTo(b[0], ey + (b[1] - a[1]) * 0.25); g.stroke();
            g.lineCap = 'round';
          }
        }
      });

      // Playhead: a faint dashed rule the notes light up against.
      g.save();
      g.strokeStyle = rgba(s.ink, 0.22);
      g.setLineDash([3, 7]);
      g.beginPath(); g.moveTo(play, 0); g.lineTo(play, H); g.stroke();
      g.restore();
    },
  };
}

// ---------------------------------------------------------------------------
// Gym: loaded barbells doing reps, shot like a Muybridge chronophotograph:
// ghost exposures trail each bar. Slow down, short pause, drive up. The bar
// whips at the bottom; the depth line flashes when it is hit.

function barbells(): Scene {
  type Bar = { x: number; plates: number[]; tempo: number; off: number; trail: number[]; acc: number; vy: number; py: number; lastSample: number };
  const make = (x: number, plates: number[], tempo: number, off: number): Bar => ({ x, plates, tempo, off, trail: [], acc: 0, vy: 0, py: NaN, lastSample: 0 });
  const wide = [make(0.18, [1, 1, 0.7], 1, 0), make(0.52, [1, 0.7, 0.45], 0.86, 1.6), make(0.84, [1, 1, 1, 0.45], 1.1, 3.1)];
  const narrow = [make(0.3, [1, 1, 0.7], 1, 0), make(0.72, [1, 0.7, 0.45], 0.9, 2.2)];

  // Rep profile, 0 = lockout, 1 = depth. Lowered over 2s, a pause, driven up in 1s.
  const rep = (time: number) => {
    const T = 4.2, p = ((time % T) + T) % T;
    if (p < 0.7) return 0;
    if (p < 2.7) return smooth((p - 0.7) / 2);
    if (p < 3.0) return 1;
    const u = (p - 3) / 1.2;
    return 1 - (1 - Math.pow(1 - u, 2.4));
  };

  const drawBar = (s: S, cx: number, cy: number, bw: number, plates: number[], sag: number, alpha: number, filled: boolean, accent: boolean) => {
    const { g } = s;
    const col = accent ? rgba(s.accent, alpha) : rgba(s.ink, alpha);
    g.strokeStyle = col; g.fillStyle = col;
    // Bar, bending with the load.
    g.lineWidth = Math.max(1.2, bw * 0.012);
    g.beginPath();
    g.moveTo(cx - bw / 2, cy + sag);
    g.quadraticCurveTo(cx, cy - sag, cx + bw / 2, cy + sag);
    g.stroke();
    const th = bw * 0.034, D = bw * 0.36;
    for (const side of [-1, 1]) {
      let px = cx + side * bw * 0.31;
      const y = cy + sag * 0.75;
      // Collar.
      g.fillRect(px - side * th * 0.6 - th * 0.3, y - D * 0.07, th * 0.6, D * 0.14);
      for (const p of plates) {
        const h = D * p;
        const x0 = side > 0 ? px : px - th;
        if (filled) { g.fillStyle = accent ? rgba(s.accent, alpha * 0.45) : rgba(s.ink, alpha * 0.3); g.fillRect(x0, y - h / 2, th, h); }
        g.lineWidth = filled ? 1.3 : 1;
        g.strokeRect(x0 + 0.5, y - h / 2 + 0.5, th - 1, h - 1);
        px += side * (th + 1.5);
      }
    }
  };

  return {
    draw: (s) => {
      const { g, W, H, t, dt } = s;
      const set = W < 700 ? narrow : wide;
      const bw = clamp(W * (W < 700 ? 0.42 : 0.22), 150, 300);
      const travel = clamp(H * 0.26, 110, 300);

      set.forEach((b, i) => {
        const cx = W * b.x;
        const top = H * (0.3 + (i % 2) * 0.12);
        const d = rep(t * b.tempo + b.off);
        const cy = top + d * travel;
        // Whip: the bar bows against its acceleration.
        if (!isNaN(b.py) && dt > 0) { const vy = (cy - b.py) / dt; b.acc = lerp(b.acc, (vy - b.vy) / dt, 0.2); b.vy = vy; }
        b.py = cy;
        const sag = clamp(b.acc * 0.0016, -1, 1) * bw * 0.035 + bw * 0.012;
        const near = s.mx > -500 && Math.abs(s.mx - cx) < bw * 0.6 && Math.abs(s.my - cy) < travel;

        // Bar path and the depth line.
        g.save();
        g.strokeStyle = rgba(s.ink, 0.3); g.lineWidth = 1; g.setLineDash([2, 6]);
        g.beginPath(); g.moveTo(cx, top - bw * 0.25); g.lineTo(cx, top + travel + bw * 0.25); g.stroke();
        const hitDepth = d > 0.985;
        g.strokeStyle = hitDepth ? rgba(s.accent, 0.95) : rgba(s.ink, 0.35);
        g.lineWidth = hitDepth ? 1.6 : 1;
        g.setLineDash([8, 6]);
        g.beginPath(); g.moveTo(cx - bw * 0.62, top + travel); g.lineTo(cx + bw * 0.62, top + travel); g.stroke();
        g.restore();
        // Tick marks up the bar path, like a ruler in the photograph.
        g.strokeStyle = rgba(s.ink, 0.3);
        for (let k = 0; k <= 10; k++) {
          const y = top + (travel * k) / 10, w = k % 5 ? 4 : 9;
          g.beginPath(); g.moveTo(cx - bw * 0.62, y); g.lineTo(cx - bw * 0.62 + w, y); g.stroke();
        }

        // Ghost exposures.
        if (!s.still && t - b.lastSample > 0.14) { b.trail.unshift(cy); b.lastSample = t; if (b.trail.length > 6) b.trail.pop(); }
        b.trail.forEach((y, j) => {
          if (Math.abs(y - cy) < 2) return;
          drawBar(s, cx, y, bw, b.plates, bw * 0.012, 0.26 * (1 - j / b.trail.length), false, false);
        });
        drawBar(s, cx, cy, bw, b.plates, sag, 0.9, true, near);
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Photography: looking through the viewfinder. Frame corners, thirds, a grid
// of AF points with one locking on (the pointer, or a wandering subject), a
// light meter needle, and an aperture iris breathing in the corner.

function viewfinder(): Scene {
  let fx = 0.5, fy = 0.5, box = 1, boxV = 0, lockT = 0, lastIdx = -1, frames = 0, lastShot = 0;
  return {
    draw: (s) => {
      const { g, W, H, t, dt } = s;
      const m = Math.max(20, Math.min(W, H) * 0.05);
      const x0 = m, y0 = m, x1 = W - m, y1 = H - m;
      const cl = Math.min(W, H) * 0.07;
      const shot = (t - lastShot) < 0.18 ? 1 - (t - lastShot) / 0.18 : 0;
      const ink = (a: number) => rgba(s.ink, a);

      // Frame corners.
      g.strokeStyle = ink(0.7); g.lineWidth = 1.5;
      const inset = shot * 6;
      for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
        const px = cx + sx * inset, py = cy + sy * inset;
        g.beginPath(); g.moveTo(px, py + sy * cl); g.lineTo(px, py); g.lineTo(px + sx * cl, py); g.stroke();
      }
      // Thirds.
      g.save();
      g.strokeStyle = ink(0.22); g.lineWidth = 1; g.setLineDash([2, 8]);
      for (const k of [1, 2]) {
        const x = lerp(x0, x1, k / 3), y = lerp(y0, y1, k / 3);
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      }
      g.restore();

      // AF points: a grid over the middle of the frame.
      const cols = W < 600 ? 5 : 9, rowsN = W < 600 ? 7 : 5;
      const ax0 = lerp(x0, x1, 0.16), ax1 = lerp(x0, x1, 0.84), ay0 = lerp(y0, y1, 0.2), ay1 = lerp(y0, y1, 0.8);
      const sz = clamp(Math.min(W, H) * 0.014, 7, 12);
      // Subject: the pointer, else a slow wander.
      const tx = s.mx > -500 ? clamp((s.mx - ax0) / (ax1 - ax0), 0, 1) : 0.5 + 0.38 * Math.sin(t * 0.21) * Math.cos(t * 0.13);
      const ty = s.my > -500 && s.mx > -500 ? clamp((s.my - ay0) / (ay1 - ay0), 0, 1) : 0.5 + 0.36 * Math.sin(t * 0.17 + 1);
      const ci = Math.round(tx * (cols - 1)), ri = Math.round(ty * (rowsN - 1));
      const idx = ri * cols + ci;
      if (idx !== lastIdx) { lastIdx = idx; box = 1.9; lockT = t; }
      // Focus hunts, then settles: a damped spring on the box size.
      boxV += (-(box - 1) * 90 - boxV * 9) * dt;
      box += boxV * dt;
      if (s.still) box = 1;
      fx = lerp(fx, ci / (cols - 1), s.still ? 1 : 0.25);
      fy = lerp(fy, ri / (rowsN - 1), s.still ? 1 : 0.25);
      const locked = s.still || t - lockT > 0.65;
      if (locked && t - lockT > 0.65 && t - lockT < 0.7 && t - lastShot > 3) { lastShot = t; frames++; }

      for (let r = 0; r < rowsN; r++) for (let c = 0; c < cols; c++) {
        const x = lerp(ax0, ax1, c / (cols - 1)), y = lerp(ay0, ay1, r / (rowsN - 1));
        g.strokeStyle = ink(0.3); g.lineWidth = 1;
        g.strokeRect(x - sz / 2, y - sz / 2, sz, sz);
      }
      const ax = lerp(ax0, ax1, fx), ay = lerp(ay0, ay1, fy);
      const bs = sz * 2.2 * box;
      g.strokeStyle = locked ? rgba(s.accent, 1) : ink(0.8);
      g.lineWidth = 2;
      const k = bs * 0.32;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const cx = ax + (sx * bs) / 2, cy = ay + (sy * bs) / 2;
        g.beginPath(); g.moveTo(cx, cy - sy * k); g.lineTo(cx, cy); g.lineTo(cx - sx * k, cy); g.stroke();
      }
      if (locked) { g.fillStyle = rgba(s.accent, 1); g.fillRect(ax - sz / 2 + 2, ay - sz / 2 + 2, sz - 4, sz - 4); }

      // Light meter: ticks along the bottom with a drifting needle.
      const mw = Math.min(W * 0.5, 360), mx0 = W / 2 - mw / 2, my = y1 - Math.max(22, cl * 0.5);
      g.strokeStyle = ink(0.55); g.lineWidth = 1;
      for (let i = 0; i <= 18; i++) {
        const x = mx0 + (mw * i) / 18, h = i === 9 ? 12 : i % 3 ? 4 : 8;
        g.beginPath(); g.moveTo(x, my); g.lineTo(x, my - h); g.stroke();
      }
      const ev = Math.sin(t * 0.4) * 0.5 + Math.sin(t * 1.3 + 2) * 0.2 + (locked ? 0 : 0.25);
      const nx = W / 2 + clamp(ev, -1, 1) * (mw / 2);
      g.fillStyle = rgba(s.accent, 0.95);
      g.beginPath(); g.moveTo(nx, my + 3); g.lineTo(nx - 5, my + 11); g.lineTo(nx + 5, my + 11); g.closePath(); g.fill();

      // Frame counter dots: one per shot, like the film counter.
      g.fillStyle = ink(0.5);
      for (let i = 0; i < Math.min(frames, 12); i++) g.fillRect(x0 + cl * 0.2 + i * 7, y1 - cl * 0.55, 3, 3);

      // Aperture iris, half off the frame corner, opening and closing.
      const R = Math.min(W, H) * (W < 600 ? 0.32 : 0.28);
      const icx = W - R * 0.6, icy = H - R * 0.55;
      const open = 0.35 + 0.25 * (Math.sin(t * 0.32) * 0.5 + 0.5) + shot * -0.2;
      const rot = open * 2.2;
      const blades = 7;
      g.strokeStyle = ink(0.4); g.lineWidth = 1;
      g.beginPath(); g.arc(icx, icy, R, 0, TAU); g.stroke();
      g.beginPath(); g.arc(icx, icy, R * 1.08, 0, TAU); g.stroke();
      const inner = R * open;
      for (let b = 0; b < blades; b++) {
        const a = rot + (b * TAU) / blades;
        const vx = icx + Math.cos(a) * inner, vy = icy + Math.sin(a) * inner;
        // Each blade edge runs tangent from the opening out to the barrel.
        const tx2 = icx + Math.cos(a + 1.25) * R, ty2 = icy + Math.sin(a + 1.25) * R;
        g.beginPath(); g.moveTo(vx, vy); g.lineTo(tx2, ty2); g.stroke();
      }
      g.strokeStyle = ink(0.6);
      g.beginPath();
      for (let b = 0; b <= blades; b++) {
        const a = rot + (b * TAU) / blades;
        const vx = icx + Math.cos(a) * inner, vy = icy + Math.sin(a) * inner;
        b ? g.lineTo(vx, vy) : g.moveTo(vx, vy);
      }
      g.stroke();

      // Shutter: a brief flash of the whole frame when a shot is taken.
      if (shot > 0) { g.fillStyle = ink(shot * 0.06); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    },
  };
}

// ---------------------------------------------------------------------------
// Soccer: a tactics board. Pitch markings in chalk, two sides drifting in shape,
// the ball zipped around with dashed pass arrows that fade. On tall phones the
// pitch turns upright. The pressing side leans toward the pointer.

function pitch(): Scene {
  const L = 105, Wd = 68; // metres
  const home = [[12, 34], [30, 14], [30, 54], [50, 26], [50, 42], [70, 34], [82, 18], [82, 50]];
  const away = [[93, 34], [76, 24], [76, 44], [62, 14], [62, 54], [58, 34], [40, 22], [40, 46]];
  const r = rng(7);
  type Pass = { from: number; to: number; start: number; dur: number; bend: number };
  const passes: Pass[] = [];
  let cur: Pass = { from: 3, to: 5, start: 0, dur: 1.1, bend: 0.15 };

  return {
    draw: (s) => {
      const { g, W, H, t } = s;
      const upright = H > W * 1.1;
      const pad = Math.max(18, Math.min(W, H) * 0.06);
      const fw = upright ? Wd : L, fh = upright ? L : Wd;
      const sc = Math.min((W - pad * 2) / fw, (H - pad * 2) / fh) * (upright ? 1 : 1.15);
      const ox = W / 2 - (fw * sc) / 2, oy = H / 2 - (fh * sc) / 2;
      // Pitch metres -> canvas px.
      const P = (x: number, y: number): [number, number] => (upright ? [ox + y * sc, oy + (L - x) * sc] : [ox + x * sc, oy + y * sc]);
      const line = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = P(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); };
      const circle = (x: number, y: number, rad: number, a0 = 0, a1 = TAU) => {
        g.beginPath();
        for (let i = 0; i <= 48; i++) { const a = lerp(a0, a1, i / 48); const [px, py] = P(x + Math.cos(a) * rad, y + Math.sin(a) * rad); i ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
      };

      // Chalk lines.
      g.strokeStyle = rgba(s.ink, 0.5); g.lineWidth = 1.2;
      line([[0, 0], [L, 0], [L, Wd], [0, Wd], [0, 0]]);
      line([[L / 2, 0], [L / 2, Wd]]);
      circle(L / 2, Wd / 2, 9.15);
      for (const end of [0, L]) {
        const d = end ? -1 : 1;
        line([[end, Wd / 2 - 20.15], [end + d * 16.5, Wd / 2 - 20.15], [end + d * 16.5, Wd / 2 + 20.15], [end, Wd / 2 + 20.15]]);
        line([[end, Wd / 2 - 9.15], [end + d * 5.5, Wd / 2 - 9.15], [end + d * 5.5, Wd / 2 + 9.15], [end, Wd / 2 + 9.15]]);
        const a = end ? Math.PI - 0.93 : -0.93;
        circle(end + d * 11, Wd / 2, 9.15, a, a + 1.86);
        line([[end, Wd / 2 - 3.66], [end - d * 1.5, Wd / 2 - 3.66], [end - d * 1.5, Wd / 2 + 3.66], [end, Wd / 2 + 3.66]]);
      }
      for (const [x, y] of [[0, 0], [L, 0], [0, Wd], [L, Wd]]) circle(x, y, 1, 0, TAU);
      g.fillStyle = rgba(s.ink, 0.5);
      for (const [x, y] of [[L / 2, Wd / 2], [11, Wd / 2], [L - 11, Wd / 2]]) { const [a, b] = P(x, y); g.beginPath(); g.arc(a, b, 2, 0, TAU); g.fill(); }

      // Players drift in shape.
      const pos = (base: number[], i: number, team: number): [number, number] => {
        let x = base[0] + Math.sin(t * 0.3 + i * 1.7 + team) * 3.5;
        let y = base[1] + Math.cos(t * 0.25 + i * 2.3 + team * 2) * 4;
        return [x, y];
      };
      const hp = home.map((b, i) => pos(b, i, 0));
      // Pointer in pitch metres, for the pressing side.
      let pm: [number, number] | null = null;
      if (s.mx > -500) pm = upright ? [L - (s.my - oy) / sc, (s.mx - ox) / sc] : [(s.mx - ox) / sc, (s.my - oy) / sc];
      const ap = away.map((b, i) => {
        const [x, y] = pos(b, i, 1);
        if (!pm || i === 0) return [x, y] as [number, number];
        const d = Math.hypot(pm[0] - x, pm[1] - y), pull = Math.exp(-((d / 22) ** 2)) * 0.35;
        return [lerp(x, pm[0], pull), lerp(y, pm[1], pull)] as [number, number];
      });

      // Passes: the ball moves player to player along a gentle curve.
      if (!s.still && t - cur.start > cur.dur) {
        passes.unshift(cur);
        if (passes.length > 4) passes.pop();
        let to = cur.to;
        while (to === cur.to || to === 0) to = Math.floor(r() * home.length);
        const d = Math.hypot(hp[to][0] - hp[cur.to][0], hp[to][1] - hp[cur.to][1]);
        cur = { from: cur.to, to, start: t, dur: 0.5 + d / 38, bend: (r() - 0.5) * 0.4 };
      }
      const curve = (p: Pass, u: number): [number, number] => {
        const [ax, ay] = hp[p.from], [bx, by] = hp[p.to];
        const mx = (ax + bx) / 2 - (by - ay) * p.bend, my = (ay + by) / 2 + (bx - ax) * p.bend;
        const v = 1 - u;
        return [v * v * ax + 2 * v * u * mx + u * u * bx, v * v * ay + 2 * v * u * my + u * u * by];
      };
      g.save();
      g.setLineDash([4, 5]);
      g.lineWidth = 1.3;
      passes.forEach((p) => {
        const age = t - (p.start + p.dur);
        const a = clamp(1 - age / 3.2, 0, 1) * 0.75;
        if (a <= 0) return;
        g.strokeStyle = rgba(s.ink, a);
        g.beginPath();
        for (let i = 0; i <= 20; i++) { const [x, y] = P(...curve(p, i / 20)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
        // Arrowhead.
        const [ex, ey] = P(...curve(p, 0.92)), [fx, fy] = P(...curve(p, 0.82));
        const ang = Math.atan2(ey - fy, ex - fx);
        g.setLineDash([]);
        g.beginPath(); g.moveTo(ex - Math.cos(ang - 0.45) * 8, ey - Math.sin(ang - 0.45) * 8); g.lineTo(ex, ey); g.lineTo(ex - Math.cos(ang + 0.45) * 8, ey - Math.sin(ang + 0.45) * 8); g.stroke();
        g.setLineDash([4, 5]);
      });
      g.restore();

      const pr = clamp(sc * 1.25, 4, 9);
      hp.forEach(([x, y]) => { const [a, b] = P(x, y); g.fillStyle = rgba(s.ink, 0.85); g.beginPath(); g.arc(a, b, pr, 0, TAU); g.fill(); });
      ap.forEach(([x, y]) => { const [a, b] = P(x, y); g.strokeStyle = rgba(s.ink, 0.85); g.lineWidth = 1.6; g.beginPath(); g.arc(a, b, pr, 0, TAU); g.stroke(); });

      const u = s.still ? 0.5 : clamp((t - cur.start) / cur.dur, 0, 1);
      const [bx, by] = P(...curve(cur, 1 - Math.pow(1 - u, 1.6)));
      g.fillStyle = rgba(s.accent, 1);
      g.beginPath(); g.arc(bx, by, Math.max(3, pr * 0.55), 0, TAU); g.fill();
    },
  };
}

const SCENES: Record<Kind, () => Scene> = { boats, staves, barbells, viewfinder, pitch };

// ---------------------------------------------------------------------------

type Field = { destroy: () => void };
let fields: Field[] = [];

// Page scenes draw on a fixed artboard, scaled to fit their box and centred, so
// a scene is the same picture on a phone, a laptop and a 4K screen instead of
// being re-laid out (and stretched) by every resolution. A wide box gets the
// landscape board, a narrow one (phones, upright tablets) the portrait board.
const BOARD_WIDE = { w: 1440, h: 600 };
const BOARD_TALL = { w: 390, h: 470 };

function setup(canvas: HTMLCanvasElement, make: () => Scene, board = false): Field | null {
  const g = canvas.getContext('2d');
  if (!g) return null;
  const host = canvas.parentElement as HTMLElement;
  // Two canvases can draw one scene across a spread: each sets the same
  // data-scene-seed (same clock) and data-scene-pointer (the shared element
  // whose pointer both follow).
  const sel = canvas.dataset.scenePointer;
  const ptr = (sel && (canvas.closest(sel) as HTMLElement | null)) || host;
  const seed = canvas.dataset.sceneSeed;
  const scene = make();
  const s: S = { g, W: 0, H: 0, t: 6 + (seed ? Number(seed) : Math.random() * 4), dt: 0, mx: -999, my: -999, ink: [255, 255, 255], accent: [224, 178, 90], accent2: [224, 178, 90], still: still(), quiet: 'sceneQuiet' in canvas.dataset };
  let dpr = 1, tx = -999, ty = -999, visible = false, raf = 0, last = 0, frames = 0;
  let k = 1, ox = 0, oy = 0, bw = 0, bh = 0; // artboard scale and offset, in CSS px

  const colours = () => {
    s.ink = parse(getComputedStyle(canvas).color, s.ink);
    s.accent = parse(getComputedStyle(host).getPropertyValue('--look') || '', s.accent);
    s.accent2 = parse(getComputedStyle(host).getPropertyValue('--look2') || '', s.accent);
  };
  const render = () => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, bw, bh);
    if (board) g.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
    g.lineCap = 'round'; g.lineJoin = 'round';
    scene.draw(s);
    canvas.dataset.frames = String(++frames);
  };
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.75);
    colours();
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw === bw && nh === bh && canvas.width) return;
    bw = nw; bh = nh;
    if (board && nw > 0 && nh > 0) {
      const b = nw / nh < 1.25 ? BOARD_TALL : BOARD_WIDE;
      k = Math.min(nw / b.w, nh / b.h);
      ox = (nw - b.w * k) / 2; oy = (nh - b.h * k) / 2;
      s.W = b.w; s.H = b.h;
    } else { k = 1; ox = 0; oy = 0; s.W = nw; s.H = nh; }
    canvas.width = Math.round(nw * dpr); canvas.height = Math.round(nh * dpr);
    s.dt = 0;
    render();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const onMove = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    tx = (e.clientX - b.left - ox) / k; ty = (e.clientY - b.top - oy) / k;
    scene.pointer?.(s, tx, ty);
    if (s.still) { s.mx = tx; s.my = ty; s.dt = 0; render(); }
  };
  const onDown = (e: PointerEvent) => {
    if (!scene.down) return;
    const b = canvas.getBoundingClientRect();
    scene.down(s, (e.clientX - b.left - ox) / k, (e.clientY - b.top - oy) / k);
    if (s.still) { s.dt = 0; render(); }
  };
  ptr.addEventListener('pointerdown', onDown);
  const onLeave = () => { tx = -999; ty = -999; if (s.still) { s.mx = -999; s.my = -999; render(); } };
  ptr.addEventListener('pointermove', onMove);
  ptr.addEventListener('pointerleave', onLeave);

  const tick = (now: number) => {
    // Real time, so 60, 90 and 120 Hz screens all run at the same speed.
    s.dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    s.t += s.dt;
    if (tx < -500) { s.mx = -999; s.my = -999; }
    else if (s.mx < -500) { s.mx = tx; s.my = ty; }
    else { s.mx += (tx - s.mx) * 0.15; s.my += (ty - s.my) * 0.15; }
    render();
    raf = visible ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    s.still = still();
    if (visible && !raf && !s.still) raf = requestAnimationFrame(tick);
  });
  io.observe(canvas);
  resize();

  return {
    destroy: () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      ptr.removeEventListener('pointermove', onMove); ptr.removeEventListener('pointerleave', onLeave); ptr.removeEventListener('pointerdown', onDown);
    },
  };
}

let generation = 0;
export function initScenes() {
  fields.forEach((f) => f.destroy());
  fields = [];
  const gen = ++generation;
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-scene]')) {
    const kind = canvas.dataset.scene || '';
    const local = SCENES[kind as Kind];
    if (local) { const f = setup(canvas, local); if (f) fields.push(f); continue; }
    PAGE_SCENES[kind]?.().then((m) => {
      // The visitor may have moved on before the scene arrived.
      if (gen !== generation || !canvas.isConnected) return;
      const f = setup(canvas, m.default, true); if (f) fields.push(f);
    });
  }
}

export function destroyScenes() {
  generation++;
  fields.forEach((f) => f.destroy());
  fields = [];
}
