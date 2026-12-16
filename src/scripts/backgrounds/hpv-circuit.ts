// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
// Waterford Hills Road Racing, Clarkston, Michigan: the real 1.5 mile layout, run clockwise,
// drawn as a printed track map after the official facility map. Speedbikes lap it, slowing
// for the tight corners and running quick on the back straight and the start/finish straight,
// each with a fading trail. The accent colour marks one bike's trail and its last lap time.
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';


// Centreline in the map's pixel space (510 x 392), driving order, closed loop.
const TRACK = [[175,238],[250,250],[330,255],[395,259],[435,264],[458,285],[466,320],[455,352],[425,372],[380,376],[320,370],[265,352],[235,330],[212,308],[200,306],[188,305],[176,307],[166,313],[158,324],[148,338],[135,350],[110,375],[70,383],[35,372],[20,340],[18,290],[30,240],[42,180],[47,120],[52,80],[75,48],[110,38],[200,37],[300,37],[420,37],[470,42],[495,65],[500,110],[498,170],[488,200],[455,208],[415,200],[395,178],[380,150],[350,128],[300,112],[250,90],[205,68],[160,62],[130,75],[120,110],[122,160],[135,200],[150,225]];
// Not raced: the back-straight connector, and the infield link from the junction to the S/F west end.
const LINKS = [
  [[200, 37], [197, 52], [205, 68]],
  [[205, 302], [196, 283], [186, 266], [177, 250], [176, 240]],
];
// Turn boards 1 to 8, where the map puts them.
const BOARDS = [[433, 272], [420, 353], [172, 291], [48, 352], [82, 93], [456, 55], [394, 135], [146, 142]];
const BOX = { x0: 18, x1: 500, y0: 37, y1: 383 };
const PADDOCK = [[190,95],[267,117],[333,132],[367,143],[383,165],[397,213],[383,232],[273,238],[233,233],[190,215],[170,195],[170,140]];
// Stippled tree clusters: centre x, centre y, radii, dot count.
const CLUSTERS = [[424, 93, 19, 17, 110], [338, 314, 12, 13, 55], [387, 322, 15, 13, 80]];
// Corner labels: text, x, y, align, shown on phones too (1) or wide screens only (0).
const LABELS = [
  ['GULCH TURN', 474, 300, 'left', 0],
  ["ARCHER'S CORNER", 442, 118, 'center', 0],
  ['BIG BEND', 46, 24, 'left', 1],
  ['BACK STRAIGHT', 300, 24, 'center', 1],
  ['ESSES', 300, 94, 'center', 0],
  ['SWAMP TURN', 58, 200, 'left', 1],
  ['HILLTOP TURN', 48, 322, 'left', 1],
];
// Direction chevrons, as on the map (on the centreline, pointing along the lap).
const CHEVRONS = [[250, 37], [340, 255], [498, 140]];
const HW = 4.6;          // half road width, map px
const FLAG = [238, 256]; // start/finish flag, on the S/F straight

// Catmull-Rom through the centreline, sampled in map px.
const cr = (a, b, c, d, t) => {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3));
};
const N = TRACK.length, SEG = 12;
const P = [];
for (let i = 0; i < N; i++) {
  const a = TRACK[(i + N - 1) % N], b = TRACK[i], c = TRACK[(i + 1) % N], d = TRACK[(i + 2) % N];
  for (let j = 0; j < SEG; j++) P.push(cr(a, b, c, d, j / SEG));
}
const M = P.length;
const cum = new Float64Array(M + 1);
for (let i = 0; i < M; i++) {
  const q = P[(i + 1) % M];
  cum[i + 1] = cum[i] + Math.hypot(q[0] - P[i][0], q[1] - P[i][1]);
}
const LEN = cum[M];
const TX = new Float64Array(M), TY = new Float64Array(M);
for (let i = 0; i < M; i++) {
  const a = P[(i + M - 1) % M], c = P[(i + 1) % M];
  const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1;
  TX[i] = dx / l; TY[i] = dy / l;
}
// Speed profile: fast where the road is straight, down to ~40% in the tight corners.
const span = (a, b) => (b >= a ? cum[b] - cum[a] : LEN - cum[a] + cum[b]);
const SP0 = new Float64Array(M);
const W6 = 6;
for (let i = 0; i < M; i++) {
  const i0 = (i - W6 + M) % M, i1 = (i + W6) % M;
  let d = Math.atan2(TY[i1], TX[i1]) - Math.atan2(TY[i0], TX[i0]);
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  const kappa = Math.abs(d) / Math.max(1e-3, span(i0, i1));
  SP0[i] = 1 - 0.6 * clamp(kappa * 28, 0, 1);
}
const smoothCirc = (arr, r) => {
  const out = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += arr[(i + k + M) % M];
    out[i] = sum / (2 * r + 1);
  }
  return out;
};
const SP = smoothCirc(smoothCirc(SP0, 8), 8);
let unit = 0;
for (let i = 0; i < M; i++) unit += (cum[i + 1] - cum[i]) / SP[i];
const BASE = unit / 38; // map px per second at full speed: a lap takes about 38 s on the accent bike
// Dense stipple for the tree clusters, seeded so every visit matches.
const r0 = rng(1500);
const DOTS = [];
for (const [cx, cy, rx, ry, n] of CLUSTERS) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = r0() * TAU, d = Math.sqrt(r0());
    pts.push([cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry]);
  }
  DOTS.push(pts);
}

const idxAt = (s) => {
  let lo = 0, hi = M - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid - 1; }
  return lo;
};
const posAt = (s) => {
  const i = idxAt(s), j = (i + 1) % M;
  const f = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]);
  return [lerp(P[i][0], P[j][0], f), lerp(P[i][1], P[j][1], f), TX[i], TY[i]];
};

const LAPS_BIKES = [
  { s: 0, pace: 1.0, acc: true },
  { s: -0.34 * LEN, pace: 0.95, acc: false },
  { s: -0.63 * LEN, pace: 1.06, acc: false },
];
const TRAIL_MAX = 44;
const bikes = LAPS_BIKES.map((b) => ({ s: ((b.s % LEN) + LEN) % LEN, pace: b.pace, acc: b.acc, trail: [] }));
let lapT = 0, lastLap = 0;
const advance = (dt) => {
  lapT += dt;
  for (const b of bikes) {
    b.s += BASE * SP[idxAt(b.s)] * b.pace * dt;
    let wrapped = false;
    if (b.s >= LEN) { b.s -= LEN; wrapped = true; }
    const [x, y] = posAt(b.s);
    const last = b.trail[b.trail.length - 1];
    if (!last || Math.hypot(x - last[0], y - last[1]) > 2.5) {
      b.trail.push([x, y]);
      if (b.trail.length > TRAIL_MAX) b.trail.shift();
    }
    if (wrapped && b.acc) { lastLap = lapT; lapT = 0; }
  }
};
// Run the laps up to a steady state so the first frame (and reduced motion) already has trails.
for (let k = 0; k < 2000; k++) advance(1 / 30);

const fmtLap = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const shell = (g, x, y, ang, L, line) => {
  const w = L * 0.2;
  g.save();
  g.translate(x, y); g.rotate(ang);
  g.beginPath();
  g.moveTo(-L * 0.5, 0);                                             // pointed tail
  g.bezierCurveTo(-L * 0.3, -w * 0.55, -L * 0.1, -w, L * 0.18, -w);  // flank to the shoulder
  g.bezierCurveTo(L * 0.36, -w, L * 0.5, -w * 0.5, L * 0.5, 0);      // rounded nose
  g.bezierCurveTo(L * 0.5, w * 0.5, L * 0.36, w, L * 0.18, w);
  g.bezierCurveTo(-L * 0.1, w, -L * 0.3, w * 0.55, -L * 0.5, 0);
  g.closePath();
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill();
  g.strokeStyle = line; g.lineWidth = Math.max(0.6, L * 0.06); g.stroke();
  g.beginPath(); g.ellipse(-L * 0.06, 0, L * 0.13, w * 0.45, 0, 0, TAU);
  g.fillStyle = line; g.fill();
  g.restore();
};

export default function scene() {
  return {
    draw(s) {
      const { g, W, H: Hh, dt } = s;
      if (!s.still && dt > 0) advance(dt);

      // Fit the map: as large as the field allows; right-weighted on wide screens to leave the title's corner calm.
      const mw = BOX.x1 - BOX.x0, mh = BOX.y1 - BOX.y0;
      const phone = W < 640;
      let k, ox, oy;
      if (phone) {
        k = Math.min((W * 0.94) / mw, (Hh * 0.8) / mh);
        ox = (W - mw * k) / 2; oy = (Hh - mh * k) / 2 - Hh * 0.02;
      } else {
        k = Math.min((W * 0.5) / mw, (Hh * 0.8) / mh);
        ox = Math.max(W * 0.3, W * 0.66 - (mw * k) / 2); oy = (Hh - mh * k) / 2;
      }
      const X = (x) => ox + (x - BOX.x0) * k, Y = (y) => oy + (y - BOX.y0) * k;
      const ink = s.ink;
      // Calmer toward the bottom-left, where the page title sits.
      const cal = (x, y) => 0.35 + 0.65 * clamp(Math.hypot(x / (W * 0.42), (Hh - y) / (Hh * 0.45)), 0, 1);

      // Paddock lot: a light diagonal hatch inside the loop.
      {
        const pts = PADDOCK.map(([x, y]) => [X(x), Y(y)]);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        g.save();
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        g.clip();
        g.beginPath();
        for (let x = x0 - (y1 - y0); x < x1; x += 5) { g.moveTo(x, y0); g.lineTo(x + (y1 - y0), y1); }
        g.strokeStyle = rgba(ink, 0.16 * cal(X(280), Y(170))); g.lineWidth = 0.8; g.stroke();
        g.restore();
      }

      // Stippled tree clusters.
      CLUSTERS.forEach((c, ci) => {
        const a = 0.34 * cal(X(c[0]), Y(c[1]));
        g.fillStyle = rgba(ink, a);
        for (const [x, y] of DOTS[ci]) g.fillRect(X(x), Y(y), 1.6, 1.6);
      });

      // Not-raced roads: dashed.
      g.setLineDash([Math.max(2, k * 2.4), Math.max(2, k * 2.6)]);
      g.strokeStyle = rgba(ink, 0.42); g.lineWidth = Math.max(1, HW * k * 0.5);
      for (const L of LINKS) {
        g.beginPath(); L.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke();
      }
      g.setLineDash([]);

      // The track: a filled road band, two ink edges (with a faint printed shadow), a dashed centre line.
      const LX = new Float64Array(M), LY = new Float64Array(M), RX = new Float64Array(M), RY = new Float64Array(M);
      for (let i = 0; i < M; i++) {
        const nx = -TY[i] * HW, ny = TX[i] * HW;
        LX[i] = X(P[i][0] + nx); LY[i] = Y(P[i][1] + ny);
        RX[i] = X(P[i][0] - nx); RY[i] = Y(P[i][1] - ny);
      }
      const ring = (xs, ys, dx, dy) => {
        g.beginPath();
        for (let i = 0; i < M; i++) (i ? g.lineTo(xs[i] + dx, ys[i] + dy) : g.moveTo(xs[i] + dx, ys[i] + dy));
        g.closePath();
      };
      const edgeW = clamp(k * 0.8, 0.9, 1.7);
      g.beginPath();
      for (let i = 0; i < M; i++) (i ? g.lineTo(LX[i], LY[i]) : g.moveTo(LX[i], LY[i]));
      g.closePath();
      g.moveTo(RX[0], RY[0]);
      for (let i = 1; i < M; i++) g.lineTo(RX[i], RY[i]);
      g.closePath();
      g.fillStyle = rgba(ink, 0.08); g.fill('evenodd');
      ring(LX, LY, 1.6, 2.2); g.strokeStyle = rgba(ink, 0.14); g.lineWidth = edgeW; g.stroke();
      ring(LX, LY, 0, 0); g.strokeStyle = rgba(ink, 0.82); g.lineWidth = edgeW; g.stroke();
      ring(RX, RY, 0, 0); g.strokeStyle = rgba(ink, 0.82); g.lineWidth = edgeW; g.stroke();
      g.setLineDash([Math.max(1.5, k * 2), Math.max(2, k * 2.8)]);
      g.beginPath();
      for (let i = 0; i < M; i++) (i ? g.lineTo(X(P[i][0]), Y(P[i][1])) : g.moveTo(X(P[i][0]), Y(P[i][1])));
      g.closePath(); g.strokeStyle = rgba(ink, 0.4); g.lineWidth = Math.max(0.6, k * 0.45); g.stroke();
      g.setLineDash([]);

      // Direction chevrons along the lap.
      g.strokeStyle = rgba(ink, 0.5); g.lineWidth = Math.max(0.9, k * 0.8);
      for (const [cx, cy] of CHEVRONS) {
        let best = 0, bd = Infinity;
        for (let i = 0; i < M; i++) { const d = Math.hypot(P[i][0] - cx, P[i][1] - cy); if (d < bd) { bd = d; best = i; } }
        const x = X(P[best][0]), y = Y(P[best][1]), a = Math.atan2(TY[best], TX[best]), c = 3.2 * k;
        g.save(); g.translate(x, y); g.rotate(a);
        g.beginPath(); g.moveTo(-c, -c * 0.7); g.lineTo(c * 0.4, 0); g.lineTo(-c, c * 0.7); g.stroke();
        g.restore();
      }

      // Chequered start/finish line across the road, and a flag on the straight.
      {
        const cell = (HW * 2 * k) / 4;
        g.save(); g.translate(X(P[0][0]), Y(P[0][1])); g.rotate(Math.atan2(TY[0], TX[0]));
        g.fillStyle = rgba(ink, 0.9);
        for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2 === 0) g.fillRect((r - 1) * cell, -HW * k + c * cell, cell, cell);
        g.restore();
        const fx = X(FLAG[0]), fy = Y(FLAG[1]);
        const fc = clamp(k * 3.2, 4, 5.5);
        g.strokeStyle = rgba(ink, 0.7); g.lineWidth = 0.9;
        g.beginPath(); g.moveTo(fx, fy - 9 * fc / 4); g.lineTo(fx, fy + 6 * fc / 4); g.stroke();
        for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
          g.fillStyle = rgba(ink, (r + c) % 2 === 0 ? 0.85 : 0.2);
          g.fillRect(fx + c * fc, fy - 9 * fc / 4 + r * fc, fc, fc);
        }
      }

      // Turn boards: small squares with the number; the one under the pointer fills in.
      const bsz = clamp(k * 9, 14, 17);
      BOARDS.forEach(([x, y], i) => {
        const bx = X(x), by = Y(y);
        const near = s.mx > -500 && Math.hypot(s.mx - bx, s.my - by) < 34;
        if (near) { g.fillStyle = rgba(ink, 0.2); g.fillRect(bx - bsz / 2, by - bsz / 2, bsz, bsz); }
        g.strokeStyle = rgba(ink, near ? 0.95 : 0.6); g.lineWidth = 0.9;
        g.strokeRect(bx - bsz / 2, by - bsz / 2, bsz, bsz);
        g.font = '11px "Martian Mono", ui-monospace, monospace';
        g.fillStyle = rgba(ink, near ? 0.95 : 0.7); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(i + 1), bx, by + 0.5);
      });

      // Corner labels, mono, set in the map's space.
      g.font = '11px "Martian Mono", ui-monospace, monospace';
      g.textBaseline = 'middle';
      for (const [text, x, y, align, always] of LABELS) {
        if (phone && !always) continue;
        const lx = X(x), ly = Y(y);
        g.textAlign = align;
        g.fillStyle = rgba(ink, 0.62 * cal(lx, ly));
        g.fillText(text, lx, ly);
      }

      // Speedbikes: the trails fade out behind them; the accent trail is the one detail of colour.
      const L = clamp(k * 15, 12, 22);
      for (const b of bikes) {
        const tr = b.trail, n = tr.length;
        if (n > 1) {
          const col = b.acc ? s.accent : ink, CH = 6;
          g.lineWidth = b.acc ? Math.max(1.2, k * 1.3) : Math.max(0.9, k * 0.9);
          for (let c = 0; c < CH; c++) {
            const a0 = Math.floor((c * n) / CH), a1 = Math.min(n - 1, Math.floor(((c + 1) * n) / CH));
            if (a1 <= a0) continue;
            const u = (c + 1) / CH;
            g.strokeStyle = rgba(col, (b.acc ? 0.9 : 0.5) * u * u);
            g.beginPath(); g.moveTo(X(tr[a0][0]), Y(tr[a0][1]));
            for (let q = a0 + 1; q <= a1; q++) g.lineTo(X(tr[q][0]), Y(tr[q][1]));
            g.stroke();
          }
        }
        const [px, py, tx, ty] = posAt(b.s);
        shell(g, X(px), Y(py), Math.atan2(ty, tx), L, rgba(ink, 0.85));
      }

      // Lap readout for the accent bike, by the flag.
      g.font = '11px "Martian Mono", ui-monospace, monospace';
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = rgba(ink, 0.7 * cal(X(FLAG[0]), Y(FLAG[1])));
      g.fillText(fmtLap(lastLap || lapT), X(FLAG[0]) + 10, Y(FLAG[1]) + 22);
    },
  };
}
