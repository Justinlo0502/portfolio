// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
// Healfy: three athletes in printed linework on the clay field, each on a real cycle,
// with one 70 bpm heart-rate trace running behind them.
//   runner: stride cycle (contact, drive, flight, swing) running on the spot over a
//           scrolling ground line, with two chronophotographic ghosts.
//   paddler: dragon boat stroke (catch, pull with torso turn, exit, recovery), blade
//           in the water, ripples at entry and exit.
//   lifter: back squat (descent, hold, drive up, hold) with the bar and plates.
// No pointer effect: the scene runs on its own and freezes to one frame under s.still.
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const MONO = '11px "Martian Mono", ui-monospace, monospace';
const BEAT = 60 / 70;   // 70 bpm
const RUN_T = 0.76;     // one stride cycle (both legs), seconds
const PAD_T = 2.6;      // one paddle stroke
const SQ_T = 3.6;       // one squat rep

// Hip angle (from straight down, forward +) and knee flexion over one leg's cycle, u in [0,1).
const HIP = [0.55, 0.4, 0.05, -0.3, -0.5, -0.25, 0.1, 0.4, 0.52, 0.56];
const KNEE = [0.2, 0.35, 0.45, 0.3, 0.12, 0.6, 1.4, 2.1, 1.9, 0.9];
const key = (K, u) => { const n = K.length, f = (((u % 1) + 1) % 1) * n, i = Math.floor(f); return lerp(K[i], K[(i + 1) % n], smooth(f - i)); };
const ease = (u) => smooth(clamp(u, 0, 1));
const line = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
const dot = (g, p, r) => { g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); };

// Heart rate: P, Q, R, S, T as gaussians over one beat (b in 0..1).
const ecg = (time) => {
  const b = (((time % BEAT) + BEAT) % BEAT) / BEAT;
  const G = (c, w) => Math.exp(-((b - c) * (b - c)) / (2 * w * w));
  return 0.1 * G(0.14, 0.04) - 0.12 * G(0.36, 0.01) + G(0.39, 0.009) - 0.22 * G(0.43, 0.012) + 0.25 * G(0.66, 0.05);
};

// Two-bone IK in pixels. Elbow picks the lower solution; reach is clamped so the arm never over-stretches.
const arm2 = (sh, tg, L1, L2) => {
  let dx = tg[0] - sh[0], dy = tg[1] - sh[1], d = Math.max(1e-4, Math.hypot(dx, dy));
  const R = (L1 + L2) * 0.995;
  if (d > R) { dx *= R / d; dy *= R / d; d = R; }
  const base = Math.atan2(dy, dx), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const e1 = [sh[0] + L1 * Math.cos(base + a), sh[1] + L1 * Math.sin(base + a)];
  const e2 = [sh[0] + L1 * Math.cos(base - a), sh[1] + L1 * Math.sin(base - a)];
  return [e1[1] > e2[1] ? e1 : e2, [sh[0] + dx, sh[1] + dy]];
};

// Runner, side view, facing right. gy = ground line, HT = body height in px.
function runner(g, ink, x, gy, HT, u, a, withHead) {
  const L = 0.245 * HT;
  const leg = (uu) => {
    const th = key(HIP, uu), sh = th - key(KNEE, uu);
    const k = [L * Math.sin(th), L * Math.cos(th)];
    return { th, k, f: [k[0] + L * Math.sin(sh), k[1] + L * Math.cos(sh)] };
  };
  const A = leg(u), B = leg(u + 0.5);
  // Flight: both feet off the ground in the last fifth of each half-cycle.
  const v = (((2 * u) % 1) + 1) % 1;
  const fl = v >= 0.8 ? Math.sin((Math.PI * (v - 0.8)) / 0.2) * 0.07 * HT : 0;
  const hip = [x, gy - Math.max(A.f[1], B.f[1]) - fl];
  const P = (o) => [hip[0] + o[0], hip[1] + o[1]];
  const rho = 0.12 + 0.05 * Math.sin(4 * Math.PI * u);
  const sh = [hip[0] + 0.3 * HT * Math.sin(rho), hip[1] - 0.3 * HT * Math.cos(rho)];
  const arm = (th) => {
    const e = [sh[0] + 0.17 * HT * Math.sin(th), sh[1] + 0.17 * HT * Math.cos(th)], f = th + 1.45;
    return [e, [e[0] + 0.15 * HT * Math.sin(f), e[1] + 0.15 * HT * Math.cos(f)]];
  };
  const armA = arm(-0.7 * A.th), armB = arm(-0.7 * B.th);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = rgba(ink, a * 0.5);
  g.lineWidth = 0.044 * HT; line(g, [hip, P(B.k), P(B.f)]);
  g.lineWidth = 0.034 * HT; line(g, [sh, ...armB]);
  g.strokeStyle = rgba(ink, a);
  g.lineWidth = 0.1 * HT; line(g, [hip, sh]);
  g.lineWidth = 0.046 * HT; line(g, [hip, P(A.k), P(A.f)]);
  g.lineWidth = 0.036 * HT; line(g, [sh, ...armA]);
  if (withHead) { g.fillStyle = rgba(ink, a); dot(g, [sh[0] + 0.19 * HT * Math.sin(rho), sh[1] - 0.19 * HT * Math.cos(rho)], 0.07 * HT); }
}

// Paddler on a short section of dragon boat, side view, facing the dragon head (right).
// Units: S px, origin at the seat-level hip on the waterline (wy).
function paddler(g, ink, accent, x, wy, S, tt) {
  const P = (ux, uy) => [x + ux * S, wy + uy * S];
  const p = (((tt % PAD_T) + PAD_T) % PAD_T) / PAD_T;
  let bx, by = 0, th;
  if (p < 0.4) { const s = ease(p / 0.4); bx = lerp(0.85, -0.6, s); th = lerp(-0.55, 0.55, s); }      // drive: blade in water
  else { const s = (p - 0.4) / 0.6, e = ease(s); bx = lerp(-0.6, 0.85, e); by = -0.16 * Math.sin(Math.PI * s); th = lerp(0.55, -0.55, e); } // recovery
  const rho = 0.05 + 0.25 * Math.cos(TAU * p);   // torso: reach forward, then turn back through the stroke
  const hip = P(0, -0.2);
  const sh = P(0.3 * Math.sin(rho), -0.2 - 0.3 * Math.cos(rho));
  const LP = 0.6;
  const B = P(bx, by);
  const grip = P(bx + LP * Math.sin(th), by - LP * Math.cos(th));
  const low = P(bx + LP * 0.45 * Math.sin(th), by - LP * 0.45 * Math.cos(th));
  const [eN, wN] = arm2(sh, grip, 0.17 * S, 0.16 * S);
  const [eF, wF] = arm2(sh, low, 0.17 * S, 0.16 * S);
  g.lineCap = 'round'; g.lineJoin = 'round';

  // Hull: a short section, gunwale above the water, dragon head at the bow (accent).
  g.beginPath();
  g.moveTo(...P(-0.8, -0.34)); g.lineTo(...P(1.0, -0.34));
  g.quadraticCurveTo(...P(0.95, -0.02), ...P(0.55, 0)); g.lineTo(...P(-0.3, 0));
  g.quadraticCurveTo(...P(-0.7, -0.02), ...P(-0.8, -0.34)); g.closePath();
  g.fillStyle = rgba(ink, 0.16); g.fill();
  g.strokeStyle = rgba(ink, 0.85); g.lineWidth = Math.max(1, 0.012 * S); g.stroke();
  g.strokeStyle = rgba(ink, 0.45); g.setLineDash([4, 5]); line(g, [P(-0.7, -0.2), P(0.9, -0.2)]); g.setLineDash([]);
  g.strokeStyle = rgba(ink, 0.9); g.lineWidth = 0.06 * S; line(g, [P(-0.8, -0.34), P(-0.9, -0.38), P(-0.98, -0.6)]);
  g.strokeStyle = rgba(accent, 1); g.lineWidth = 0.075 * S; line(g, [P(1.0, -0.34), P(1.1, -0.42), P(1.17, -0.6)]);
  g.fillStyle = rgba(accent, 1); dot(g, P(1.2, -0.66), 0.09 * S);
  g.beginPath(); g.moveTo(...P(1.2, -0.7)); g.lineTo(...P(1.36, -0.66)); g.lineTo(...P(1.2, -0.6)); g.closePath(); g.fill();

  // Ripples where the blade enters (catch) and leaves (exit) the water.
  const ring = (pe, cx) => {
    const age = ((((p - pe) % 1) + 1) % 1) * PAD_T;
    if (age > 1.8) return;
    const r = S * (0.05 + 0.13 * age);
    g.strokeStyle = rgba(ink, 0.55 * (1 - age / 1.8)); g.lineWidth = Math.max(0.8, 0.008 * S);
    g.beginPath(); g.ellipse(x + cx * S, wy + 0.01 * S, r, r * 0.24, 0, 0, TAU); g.stroke();
  };
  ring(0, 0.85); ring(0.4, -0.6);

  // Seat, legs (thighs along the bench, shins to the hull floor).
  g.strokeStyle = rgba(ink, 0.6); g.lineWidth = Math.max(1, 0.01 * S); line(g, [P(-0.1, -0.2), P(0.12, -0.2)]);
  const kn = P(0.245 * Math.sin(1.45), -0.2 + 0.245 * Math.cos(1.45));
  const ft = [kn[0] + 0.245 * S * Math.sin(1.1), kn[1] + 0.245 * S * Math.cos(1.1)];
  g.strokeStyle = rgba(ink, 0.95); g.lineWidth = 0.05 * S; line(g, [hip, kn, ft]);
  // Torso, far arm, head, near arm, paddle.
  g.lineWidth = 0.13 * S; line(g, [hip, sh]);
  g.strokeStyle = rgba(ink, 0.5); g.lineWidth = 0.036 * S; line(g, [sh, eF, wF]);
  g.fillStyle = rgba(ink, 0.95); dot(g, [sh[0] + 0.18 * S * Math.sin(rho), sh[1] - 0.18 * S * Math.cos(rho)], 0.07 * S);
  g.strokeStyle = rgba(ink, 0.95); g.lineWidth = 0.04 * S; line(g, [sh, eN, wN]);
  // Paddle: shaft from the near hand to the water, blade under the surface (faded).
  g.strokeStyle = rgba(ink, 0.95); g.lineWidth = 0.022 * S; line(g, [wN, B]);
  const dl = Math.max(1e-4, Math.hypot(B[0] - wN[0], B[1] - wN[1]));
  const ux = (B[0] - wN[0]) / dl, uy = (B[1] - wN[1]) / dl;
  g.strokeStyle = rgba(ink, by < -0.01 ? 0.95 : 0.4); g.lineWidth = 0.09 * S;
  line(g, [B, [B[0] + ux * 0.16 * S, B[1] + uy * 0.16 * S]]);
}

// Lifter, back squat, side view. ankle at x, floor at fy, HT = height in px.
function lifter(g, ink, x, fy, HT, tt) {
  const u = (((tt % SQ_T) + SQ_T) % SQ_T) / SQ_T;
  const d = u < 0.4 ? ease(u / 0.4) : u < 0.48 ? 1 : u < 0.88 ? 1 - ease((u - 0.48) / 0.4) : 0;
  const L = 0.245 * HT;
  const sg = 0.06 + 0.5 * d, tu = -0.5 * d, rho = 0.08 + 0.75 * d;
  const kn = [x + L * Math.sin(sg), fy - L * Math.cos(sg)];
  const hip = [kn[0] + L * Math.sin(tu), kn[1] - L * Math.cos(tu)];
  const sh = [hip[0] + 0.3 * HT * Math.sin(rho), hip[1] - 0.3 * HT * Math.cos(rho)];
  const hd = [sh[0] + 0.19 * HT * Math.sin(rho * 0.7), sh[1] - 0.19 * HT * Math.cos(rho * 0.7)];
  const bar = [sh[0] - 0.03 * HT, sh[1] + 0.03 * HT];
  const el = [sh[0] - 0.12 * HT, sh[1] + 0.13 * HT];
  g.lineCap = 'round'; g.lineJoin = 'round';
  // Floor.
  g.strokeStyle = rgba(ink, 0.32); g.lineWidth = 1.2; line(g, [[x - 1.2 * HT, fy], [x + 1.2 * HT, fy]]);
  // Bar and plates (3/4 view: plates as narrow ellipses at each end).
  g.strokeStyle = rgba(ink, 0.8); g.lineWidth = Math.max(1.5, 0.03 * HT);
  line(g, [[bar[0] - 0.6 * HT, bar[1]], [bar[0] + 0.6 * HT, bar[1]]]);
  for (const [off, rr] of [[-0.42, 0.19], [-0.46, 0.165], [-0.5, 0.14], [0.42, 0.19], [0.46, 0.165], [0.5, 0.14]]) {
    const cx = bar[0] + off * HT, ry = rr * HT, k = Math.abs(off) > 0.44 ? 1 : 0;
    g.beginPath(); g.ellipse(cx, bar[1], 0.035 * HT, ry, 0, 0, TAU);
    g.fillStyle = rgba(ink, k === 0 ? 0.55 : 0.22); g.fill();
    g.strokeStyle = rgba(ink, 0.85); g.lineWidth = 1.3; g.stroke();
  }
  // Body: leg, torso, arm to the bar, head.
  g.strokeStyle = rgba(ink, 0.95);
  g.lineWidth = 0.05 * HT; line(g, [[x, fy], kn, hip]);
  g.lineWidth = 0.04 * HT; line(g, [[x, fy], [x + 0.1 * HT, fy]]);
  g.lineWidth = 0.13 * HT; line(g, [hip, sh]);
  g.lineWidth = 0.036 * HT; line(g, [sh, el, bar]);
  g.fillStyle = rgba(ink, 0.95); dot(g, hd, 0.07 * HT);
  g.font = MONO; g.fillStyle = rgba(ink, 0.6);
  if (HT >= 200) { g.textAlign = "left"; g.fillText("5 × 140 kg", bar[0] + 0.66 * HT, bar[1] - 0.14 * HT); }
}

export default function scene() { return ({
  draw(s) {
    const { g, W, H: Hh, t, still, ink, accent } = s;
    const tt = still ? 1.3 : t;
    const narrow = W < 700;
    // Layout: desktop puts the boat top-right, the runner middle, the lifter bottom-right.
    // Phones stack the three on the right and centre, leaving the title area clear.
    const HT = narrow ? Math.min(0.2 * Hh, 0.42 * W) : Math.min(0.3 * Hh, 0.17 * W, 300);
    const HL = narrow ? Math.min(0.3 * Hh, 0.45 * W) : Math.min(0.34 * Hh, 0.2 * W, 320);
    const RX = narrow ? 0.36 * W : 0.42 * W, RG = narrow ? 0.44 * Hh : 0.52 * Hh;
    const BX = narrow ? 0.5 * W : 0.74 * W, BW = narrow ? 0.22 * Hh : 0.36 * Hh;
    const LX = narrow ? 0.62 * W : 0.76 * W, LF = narrow ? 0.7 * Hh : 0.9 * Hh;
    const EY = 0.64 * Hh;
    g.lineCap = 'round'; g.lineJoin = 'round';

    // 1. Heart-rate trace behind everything, sweeping left to right at 70 bpm.
    const beatW = clamp(W * 0.2, 150, 320), pps = beatW / BEAT, amp = 0.075 * Hh;
    const head = ((tt * pps) % W + W) % W;
    const yOf = (x) => { const back = (((head - x) % W) + W) % W; return EY - amp * ecg(tt - back / pps); };
    const split = 0.42 * W;
    g.lineWidth = Math.max(1.4, Hh * 0.0028);
    for (const [x0, x1, a] of [[0, split, 0.28], [split, W, 0.8]]) {
      g.strokeStyle = rgba(accent, a); g.beginPath();
      for (let x = x0; x <= x1; x += 2) { const y = yOf(x); x === x0 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = rgba(accent, 1); dot(g, [head, yOf(head)], 3.5);

    // 2. Ground under the runner, scrolling left so the runner is running on the spot.
    const vG = 1.15 * HT / RUN_T, sp = 0.42 * HT, off = (((-tt * vG) % sp) + sp) % sp;
    g.strokeStyle = rgba(ink, 0.3); g.lineWidth = 1.2; line(g, [[RX - 1.6 * HT, RG], [RX + 1.6 * HT, RG]]);
    g.strokeStyle = rgba(ink, 0.2); g.lineWidth = 1;
    for (let xt = RX - 1.6 * HT + off; xt < RX + 1.6 * HT; xt += sp) line(g, [[xt, RG], [xt - 0.14 * HT, RG + 0.07 * HT]]);

    // 3. Water under the boat, rows of dashes drifting left; the lifter's floor.
    for (let r = 0; r < 4; r++) {
      const y = BW + HT * (0.05 + 0.1 * r), sp2 = HT * (0.9 + 0.35 * r), o2 = ((((-tt * HT * (0.25 + 0.05 * r)) % sp2) + sp2) % sp2);
      g.strokeStyle = rgba(ink, 0.2 - 0.03 * r); g.lineWidth = 1;
      for (let xt = BX - 1.9 * HT + o2; xt < BX + 1.9 * HT; xt += sp2) line(g, [[xt, y], [xt + HT * (0.25 + 0.12 * ((r * 7) % 3)), y]]);
    }

    // 4. Runner with two chronophotographic ghosts behind it.
    const u = ((tt / RUN_T) % 1 + 1) % 1;
    runner(g, ink, RX - 0.68 * HT, RG, HT, u - 0.11, 0.07, false);
    runner(g, ink, RX - 0.34 * HT, RG, HT, u - 0.055, 0.14, false);
    runner(g, ink, RX, RG, HT, u, 0.95, true);
    g.font = MONO; g.textAlign = 'left'; g.fillStyle = rgba(ink, 0.6);
    g.fillText(narrow ? '5:04 /km' : '5:04 /km   158 spm', RX - 0.5 * HT, RG + 0.2 * HT);

    // 5. Dragon boat paddler, the boat bobbing a few pixels on the swell.
    paddler(g, ink, accent, BX, BW + 0.01 * HT * Math.sin(tt * 1.4), HT, tt);

    // 6. Lifter.
    lifter(g, ink, LX, LF, HL, tt);
  },
}); }
