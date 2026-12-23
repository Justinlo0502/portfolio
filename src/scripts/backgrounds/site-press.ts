// @ts-nocheck  (plain canvas drawing)
// "This Website": a small printing-press line that makes web pages. Loose parts
// drop onto a belt, a press stamps them into a browser page, a gate checks it
// (a crooked build gets a red cross and falls through the floor), and the good
// ones ride up a mast and fly to a few screens.
//
// Everything is a pure function of one clock, so belt, ram, flywheel, lamp and
// screens cannot drift apart. Page k is stamped in cycle k and sits at station
// q = (cycle - k) + belt index: -2 hopper, -1 loose, 0 press, 1 gate, 2 flap.
import { TAU, clamp, lerp, smooth, rgba } from './h';

const T = 2.6;                       // seconds per cycle
const HIT = 0.25, LIFT = 0.36;       // ram lands, ram leaves
const GO = 0.6, STOP = 0.95;         // the belt indexes between these
const FLY = 0.46, AIR = 1.05;        // page leaves the mast / time in the air (cycles)
const MONO = '"Martian Mono", ui-monospace, monospace';
const PW = 120, PH = 100;            // a page, in its own coordinates
const SK = 25, DP = 42;              // the belt's depth: x shear and half height on screen

// Machine paint, from the site's printed palette. Linework stays in the field's ink.
const PAINT = { ochre: [224, 178, 90], clay: [196, 100, 72], sky: [143, 178, 187], rose: [226, 184, 163], paper: [246, 240, 225], belt: [172, 184, 156], indigo: [44, 58, 99], brass: [205, 160, 82] };

const mod = (a, n) => ((a % n) + n) % n;
const bad = (k) => mod(k, 5) === 2;
const span = (u, a, b) => clamp((u - a) / (b - a), 0, 1);

export default function scene() {
  let extra = 0, boost = 0;

  return {
    // A click runs the whole line quickly up to the next stamp.
    down() {
      boost = -1;
    },

    draw(s) {
      const g = s.g;
      const tall = s.W < 600;
      const sc = tall ? 0.6 : 1;
      const W = s.W / sc;
      const L = tall
        // Phones: the belt sits low in the board, so the back link at the top has clear air.
        ? { x0: 183, P: 172, ym: 505, lift: 2, rise: 150, screens: [[436, 210, 'laptop'], [562, 210, 'phone']] }
        : { x0: 502, P: 190, ym: 345, lift: 3, rise: 172, screens: [[1300, 122, 'desk'], [1196, 366, 'phone'], [1326, 318, 'laptop']] };
      const { x0, P, ym } = L;

      // ---- the clock ----
      if (boost) {
        const c = (s.t + extra) / T, u = c - Math.floor(c);
        if (boost < 0) boost = Math.floor(c) + (u < HIT - 0.02 ? HIT : 1 + HIT);
        extra += s.dt * 3;
        if ((s.t + extra) / T >= boost) boost = 0;
      }
      const c = s.still ? 6 + 0.57 : (s.t + extra) / T;
      const n = Math.floor(c), u = c - n;
      const e = smooth(span(u, GO, STOP));
      const travel = (n + e) * P;

      // Ram height above the belt: drops fast, holds, rises slower.
      const UP = 88;
      const ram = u < 0.1 ? UP : u < HIT ? UP * (1 - Math.pow(span(u, 0.1, HIT), 2.4)) + 1
        : u < LIFT ? 1 : 1 + (UP - 1) * smooth(span(u, LIFT, 0.56));
      const jolt = u >= HIT && u < HIT + 0.07 ? Math.sin(span(u, HIT, HIT + 0.07) * Math.PI) * 2.5 : 0;

      // Behind a section page's words (Spread.astro) the whole line steps back.
      const quiet = g.canvas?.parentElement?.classList.contains('scene-box') ? 0.6 : 1;
      const ink = (a) => rgba(s.ink, a * quiet);
      const red = (a) => rgba(s.accent, a * quiet), blue = (a) => rgba(s.accent2, a * quiet);
      const lw = 1.5 / sc, thin = 1 / sc;
      const pt = (x, z, h) => [x - z * SK, ym + z * DP - h];

      // ---- drawing helpers ----
      const poly = (pts, close = true) => {
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        if (close) g.closePath();
      };
      // Fill the current path with bare field, so lines behind don't show through.
      // `coat` is the paint for whatever is being drawn; `paint` sets it for one piece.
      let coat = null;
      const paint = (c, fn) => { const was = coat; coat = c && PAINT[c]; fn(); coat = was; };
      const wash = (c, a = 1) => rgba(PAINT[c], a * (quiet < 1 ? 0.3 : 1));
      const knock = (tint = 0) => {
        g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.restore();
        if (coat) { g.fillStyle = rgba(coat, quiet < 1 ? 0.3 : 1); g.fill(); }
        if (tint) { g.fillStyle = ink(tint); g.fill(); }
      };
      const solid = (pts, tint = 0, a = 0.92, w = lw) => {
        poly(pts); knock(tint);
        g.strokeStyle = ink(a); g.lineWidth = w; g.stroke();
      };
      const line = (pts, a = 0.9, w = lw) => { poly(pts, false); g.strokeStyle = ink(a); g.lineWidth = w; g.stroke(); };
      const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
      // A block in the belt's oblique view: x0..x1, depth zb (back) .. zf (front), height lo..hi.
      const box = (xa, xb, zb, zf, lo, hi, o = {}) => {
        const a = o.a ?? 0.92, w = o.w ?? lw;
        solid([pt(xb, zb, lo), pt(xb, zf, lo), pt(xb, zf, hi), pt(xb, zb, hi)], o.side ?? 0.2, a, w);
        solid([pt(xa, zf, lo), pt(xb, zf, lo), pt(xb, zf, hi), pt(xa, zf, hi)], o.front ?? 0.08, a, w);
        solid([pt(xa, zb, hi), pt(xb, zb, hi), pt(xb, zf, hi), pt(xa, zf, hi)], o.top ?? 0, a, w);
      };

      // ---- the pad ----
      g.lineWidth = thin;
      for (let i = -12, x = -360; x <= W + 360; x += 30, i++) {
        g.strokeStyle = ink(mod(i, 5) === 0 ? 0.11 : 0.055);
        g.beginPath(); g.moveTo(x, -200); g.lineTo(x, s.H / sc + 200); g.stroke();
      }
      for (let j = -6, y = -180; y <= s.H / sc + 180; y += 30, j++) {
        g.strokeStyle = ink(mod(j, 5) === 0 ? 0.11 : 0.055);
        g.beginPath(); g.moveTo(-360, y); g.lineTo(W + 360, y); g.stroke();
      }
      g.save();
      g.scale(sc, sc);
      // (the pad is in board units; the machine below is in its own)

      const xPress = x0, xGate = x0 + P, xFlap = x0 + 2 * P, xLift = x0 + L.lift * P;
      const FLOOR = -104;

      // Screen places and the dashed flight paths to them.
      const launch = pt(xLift, 0, L.rise + 52);
      const flight = (i, v) => {
        const [sx, sy] = L.screens[i];
        const mx = (launch[0] + sx) / 2, my = Math.min(launch[1], sy) - (tall ? 62 : 80);
        const a = 1 - v;
        return [a * a * launch[0] + 2 * a * v * mx + v * v * sx, a * a * launch[1] + 2 * a * v * my + v * v * sy];
      };
      g.setLineDash([5 / sc, 7 / sc]);
      L.screens.forEach((_, i) => line(Array.from({ length: 25 }, (_, j) => flight(i, j / 24)), 0.38, thin));
      g.setLineDash([]);

      // ---- behind the belt: floor, press columns, gate, mast ----
      line([pt(-400, 1.25, FLOOR), pt(xLift + 90, 1.25, FLOOR)], 0.45, thin);
      for (let x = -390; x < xLift + 80; x += 22) line([pt(x, 1.25, FLOOR), [pt(x, 1.25, FLOOR)[0] - 7, pt(x, 1.25, FLOOR)[1] + 7]], 0.25, thin);

      paint('ochre', () => { for (const dx of [-106, 90]) {
        box(xPress + dx - 5, xPress + dx + 21, -1.55, -1.15, FLOOR, FLOOR + 10, { side: 0.3 });
        box(xPress + dx, xPress + dx + 16, -1.45, -1.2, FLOOR + 10, 196 - jolt, { side: 0.3, front: 0.12 });
      } });

      // Hopper legs stand behind the belt; the hopper itself comes later.
      if (!tall) paint('sky', () => { for (const dx of [-86, 76]) box(x0 - 2 * P + dx, x0 - 2 * P + dx + 8, -1.3, -1.12, FLOOR, 140, { side: 0.3 }); });

      // Gate: two posts and a beam that carries the lamp.
      const fail = bad(n - 1) && u > 0.3 && u < GO + 0.1;
      const pass = !bad(n - 1) && u > 0.3 && u < GO;
      paint('rose', () => {
        for (const dx of [-78, 70]) box(xGate + dx, xGate + dx + 8, -1.4, -1.22, FLOOR, 112, { side: 0.3 });
        box(xGate - 84, xGate + 84, -1.45, -1.12, 112, 128);
      });

      // Mast: a lattice with a little aerial.
      const mTop = L.rise + (tall ? 26 : 62);
      {
        const a = xLift - 11, b = xLift + 11, z = -1.35;
        for (const x of [a, b]) line([pt(x, z, FLOOR), pt(x, z, mTop)], 0.9);
        for (let h = FLOOR, i = 0; h + 26 <= mTop; h += 26, i++) {
          line([pt(i % 2 ? b : a, z, h), pt(i % 2 ? a : b, z, h + 26)], 0.55, thin);
          line([pt(a, z, h + 26), pt(b, z, h + 26)], 0.55, thin);
        }
        const tip = pt(xLift, z, mTop + 26);
        line([pt(a, z, mTop), tip, pt(b, z, mTop)]);
        circle(tip[0], tip[1], 3.5); g.fillStyle = ink(0.9); g.fill();
        const air = span(u, FLY, FLY + 0.3);
        if (!s.still && !bad(n - L.lift) && air > 0 && air < 1) {
          for (const r of [10, 18]) {
            g.strokeStyle = ink(0.7 * (1 - air)); g.lineWidth = thin;
            for (const a0 of [-0.5, Math.PI - 0.5]) { g.beginPath(); g.arc(tip[0], tip[1], r + air * 8, a0, a0 + 1); g.stroke(); }
          }
        }
      }

      // ---- the conveyor ----
      const flapA = xFlap - 82, flapB = xFlap + 82;
      const belt = (...a) => paint('belt', () => beltArt(...a));
      const beltArt = (xa, xb, endL, endR) => {
        // legs
        for (let x = xb - 30; x > xa + 10; x -= 190) {
          box(x - 4, x + 4, -0.85, -0.7, FLOOR, -18, { a: 0.6, w: thin });
          box(x - 4, x + 4, 0.75, 0.9, FLOOR, -18, { side: 0.25 });
        }
        // frame under the belt, then the belt face
        solid([pt(xa, 1, -18), pt(xb, 1, -18), pt(xb, 1, 0), pt(xa, 1, 0)], 0.16);
        if (endR) solid([pt(xb, -1, -18), pt(xb, 1, -18), pt(xb, 1, 0), pt(xb, -1, 0)], 0.3);
        solid([pt(xa, -1, 0), pt(xb, -1, 0), pt(xb, 1, 0), pt(xa, 1, 0)], 0.035);
        // cleats ride with the belt
        for (let x = xa + mod(travel - xa, P / 5); x < xb; x += P / 5) line([pt(x, -0.96, 0), pt(x, 0.96, 0)], 0.2, thin);
        line([pt(xa, -0.88, 0), pt(xb, -0.88, 0)], 0.3, thin);
        line([pt(xa, 0.88, 0), pt(xb, 0.88, 0)], 0.3, thin);
        // rollers, turning at belt speed
        const r = 7.5, spin = travel / r;
        for (let x = xb - 12; x > xa + 6; x -= P / 4) {
          const [px, py] = pt(x, 1, -9);
          circle(px, py, r); paint('brass', () => knock()); g.strokeStyle = ink(0.8); g.lineWidth = thin; g.stroke();
          line([[px - Math.cos(spin) * r, py - Math.sin(spin) * r], [px + Math.cos(spin) * r, py + Math.sin(spin) * r]], 0.7, thin);
        }
      };

      // ---- pages ----
      // Page coordinates (u right, v toward the viewer) to the screen, lying flat.
      const flat = (xc, h, rot = 0, tip = 0) => (pu, pv) => {
        const a = pu - PW / 2, b = pv - PH / 2;
        const rx = a * Math.cos(rot) - b * Math.sin(rot), ry = a * Math.sin(rot) + b * Math.cos(rot);
        return pt(xc + rx * Math.cos(tip), ry * 0.0164, h - rx * Math.sin(tip));
      };
      const facing = (cx, cy, k = 1) => (pu, pv) => [cx + (pu - PW / 2) * k, cy + (pv - PH / 2) * k];
      const quad = (M, ax, ay, bx, by) => [M(ax, ay), M(bx, ay), M(bx, by), M(ax, by)];
      // A part's own little frame, nudged and turned inside the page's coordinates.
      const nudge = (M, cu, cv, dx, dy, r) => (pu, pv) => {
        const a = pu - cu, b = pv - cv;
        return M(cu + dx + a * Math.cos(r) - b * Math.sin(r), cv + dy + a * Math.sin(r) + b * Math.cos(r));
      };

      const photoArt = (M, a, w) => {
        paint('sky', () => solid(quad(M, 9, 22, 111, 66), 0, a, w));
        // a tiny skyline with its tower
        poly([M(13, 62), M(13, 52), M(23, 52), M(23, 44), M(34, 44), M(34, 55), M(44, 55), M(44, 49), M(56, 49), M(56, 62)]);
        g.fillStyle = rgba(PAINT.indigo, a * 0.9 * quiet); g.fill();
        line([M(66, 62), M(70, 34), M(74, 62)], a, w);
        line([M(70, 34), M(70, 25)], a, w);
        line([M(65, 41), M(75, 41)], a, w * 2);
        line([M(80, 62), M(80, 50), M(92, 50), M(92, 56), M(105, 56), M(105, 62)], a, w);
        line([M(12, 62), M(108, 62)], a, w);
      };
      const textArt = (M, a, w, slip = 0) => {
        [[76, 100], [84, 108], [92, 72]].forEach(([v, end], i) => line([M(11, v), M(end, v + slip * i)], a * 0.85, w));
      };
      const tagArt = (M, a, w) => {
        paint('ochre', () => solid([M(62, 10), M(72, 2), M(112, 2), M(112, 18), M(72, 18)], 0, a, w));
        const hole = M(71, 10); circle(hole[0], hole[1], 2 * Math.min(1, w / lw)); g.strokeStyle = ink(a); g.stroke();
        line([M(80, 10), M(104, 10)], a, w);
      };
      // The finished page: a browser window.
      const pageArt = (M, crooked, a = 0.95, w = lw) => {
        paint('paper', () => solid(quad(M, 0, 0, PW, PH), 0, a, w));
        poly(quad(M, 0, 0, PW, 16)); g.fillStyle = wash('clay', a); g.fill();
        line([M(0, 16), M(PW, 16)], a, w);
        for (const du of [9, 18, 27]) { const p = M(du, 8); circle(p[0], p[1], 2.4 * Math.min(1, w / lw + 0.2)); g.fillStyle = ink(a); g.fill(); }
        line([M(40, 8), M(108, 8)], a * 0.6, w);
        photoArt(crooked ? nudge(M, 60, 44, 3, 1, -0.17) : M, a, Math.min(w, thin * 1.1));
        textArt(M, a, w, crooked ? 4 : 0);
      };
      const tickMark = (M) => {
        g.strokeStyle = blue(0.95); g.lineWidth = lw * 2.6;
        poly([M(78, 78), M(91, 93), M(122, 56)], false); g.stroke();
      };
      const crossMark = (M) => {
        g.strokeStyle = red(0.95); g.lineWidth = lw * 2.6;
        for (const [a, b] of [[[26, 22], [96, 84]], [[94, 20], [30, 86]]]) { poly([M(a[0], a[1]), M(b[0], b[1])], false); g.stroke(); }
      };
      // Has the gate marked page k yet? Its turn there is cycle k + 1.
      const marked = (k) => c > k + 1.32;
      const tilt = (k) => (bad(k) ? 0.17 : 0);
      const stamped = (k) => c >= k + HIT;

      const drawPage = (k, M) => {
        if (stamped(k)) {
          pageArt(M, bad(k));
          if (marked(k)) (bad(k) ? crossMark : tickMark)(M);
          return;
        }
        // Loose parts: further from their places the further they are from the press.
        const q = n + e - k, m = lerp(0.3, 1, clamp(-q, 0, 1));
        const r = mod(k, 3) - 1;
        textArtCard(nudge(M, 45, 84, (10 + r * 5) * m, 6 * m, 0.15 * m));
        photoArt(nudge(M, 60, 44, (-14 - r * 4) * m, -7 * m, (-0.13 + r * 0.06) * m), 0.95, thin);
        tagArt(nudge(M, 87, 10, (8 + r * 6) * m, -9 * m, (-0.3 + r * 0.2) * m), 0.95, thin);
      };
      const textArtCard = (M) => { paint('paper', () => solid(quad(M, 6, 71, 112, 97), 0, 0.9, thin)); textArt(M, 0.95, thin); };

      // First stretch of belt, up to the flap; then the flap; then the lift table.
      belt(tall ? -420 : x0 - 2 * P - 92, flapA, !tall, false);
      const q2 = n - 2; // the page whose turn at the flap this is
      const open = bad(q2) ? smooth(span(u, 0.08, 0.2)) * (1 - smooth(span(u, 0.46, 0.58))) : 0;
      if (L.lift > 2) {
        belt(flapB, xLift - 70, false, true);
        const a = open * 0.64, len = flapB - flapA;
        const at = (d, z, dh) => pt(flapA + d * Math.cos(a), z, -d * Math.sin(a) + dh);
        paint('clay', () => {
          solid([at(0, 1, -8), at(len, 1, -8), at(len, 1, 0), at(0, 1, 0)], 0.3);
          solid([at(0, -1, 0), at(len, -1, 0), at(len, 1, 0), at(0, 1, 0)], 0);
        });
        line([at(len * 0.5, -0.9, 0), at(len * 0.5, 0.9, 0)], 0.4, thin);
        for (const z of [-0.7, 0.7]) { const p = at(8, z, 0); circle(p[0], p[1], 2.5); g.fillStyle = ink(0.9); g.fill(); }
      }

      // The lift table: rises up the mast with a good page, drops open (tall) for a bad one.
      const kL = n - L.lift;          // the page whose turn at the mast this is
      const up = bad(kL) ? 0 : smooth(span(u, 0.04, 0.4)) * (1 - smooth(span(u, 0.48, GO)));
      const th = up * L.rise;
      {
        const a = tall ? open * 0.64 : 0;
        const lx = xLift - 72, len = 144;
        const at = (d, z, dh) => pt(lx + d * Math.cos(a), z, th - d * Math.sin(a) + dh);
        line([pt(xLift, -1.35, th - 34), pt(xLift, -0.9, th - 9), pt(xLift, -1.35, th + 2)], 0.9);
        paint('sky', () => {
          solid([at(0, 1, -12), at(len, 1, -12), at(len, 1, 0), at(0, 1, 0)], 0.3);
          solid([at(len, -1, -12), at(len, 1, -12), at(len, 1, 0), at(len, -1, 0)], 0.3);
          solid([at(0, -1, 0), at(len, -1, 0), at(len, 1, 0), at(0, 1, 0)], 0);
        });
        line([pt(xLift, 0.9, FLOOR), pt(xLift, 0.9, th - 12)], 0.9, lw * 2.4);
        box(xLift - 18, xLift + 18, 0.7, 1.1, FLOOR, FLOOR + 14, { side: 0.3 });
      }

      // Pages riding the line.
      let falling = null;
      for (let k = n + 2; k >= n - L.lift; k--) {
        const q = n + e - k;
        if (q < (tall ? -3 : -2)) continue;
        const x = x0 + q * P;
        // Still inside the hopper until its own cycle starts.
        if (!tall && q <= -2 && n < k - 2) continue;
        if (!tall && n === k - 2 && e === 0) {
          // Dropping out of the hopper.
          const d = span(u, 0.04, 0.36), h = 160 * (1 - d * d) + Math.sin(span(u, 0.36, 0.52) * Math.PI) * 8;
          drawPage(k, flat(x, h));
          continue;
        }
        if (bad(k) && n - k >= 2) {
          if (n - k === 2) {
            // Tip off the flap and into the bin.
            const d = span(u, 0.1, 0.46);
            if (d < 1) falling = () => drawPage(k, flat(x + 6 * d, -170 * d * d, tilt(k), 1.1 * smooth(clamp(d * 1.8, 0, 1))));
          }
          continue;
        }
        if (k === kL && !bad(k)) {
          // On the lift: stands up to face us, then leaves.
          if (u >= FLY) continue;
          const F = flat(x, th), S = facing(...pt(xLift, 0, th + 52)), v = smooth(span(u, 0.08, 0.4));
          drawPage(k, (pu, pv) => { const a = F(pu, pv), b = S(pu, pv); return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)]; });
          continue;
        }
        drawPage(k, flat(x, 0, tilt(k)));
      }
      if (falling) {
        g.save(); // nothing shows below the bin's floor
        g.beginPath(); g.rect(-400, -200, W + 800, 200 + pt(0, 1.05, -106)[1]); g.clip();
        falling();
        g.restore();
      }
      // Scrap bin under the flap.
      paint('clay', () => box(flapA + 14, flapB - 4, 0.98, 1.12, -108, -46, { front: 0.05 }));
      line([pt(flapA + 26, 1.12, -62), pt(flapB - 16, 1.12, -62)], 0.5, thin);
      line([pt(flapA + 26, 1.12, -92), pt(flapB - 16, 1.12, -92)], 0.5, thin);

      // ---- gate lamp and scan ----
      {
        const head = pt(xGate, -1.12, 112);
        const scan = span(u, 0.02, 0.28);
        if (u > 0.02 && u < 0.3) {
          const x = xGate - 66 + 132 * smooth(scan);
          poly([[head[0] - 5, head[1] + 4], [head[0] + 5, head[1] + 4], pt(x, 0.9, 1), pt(x, -0.9, 1)]);
          g.fillStyle = ink(0.09); g.fill();
          line([pt(x, -0.95, 1), pt(x, 0.95, 1)], 0.9, lw);
        }
        solid([[head[0] - 9, head[1] - 1], [head[0] + 9, head[1] - 1], [head[0] + 6, head[1] + 7], [head[0] - 6, head[1] + 7]], 0.3);
        const [lx, ly] = pt(xGate, -1.12, 128);
        solid([[lx - 24, ly - 6], [lx + 24, ly - 6], [lx + 24, ly], [lx - 24, ly]], 0.3);
        g.beginPath(); g.arc(lx, ly - 6, 20, Math.PI, TAU); g.closePath(); knock();
        const on = fail ? 0.55 + 0.45 * Math.abs(Math.cos(u * 22)) : pass ? 0.28 : 0.12;
        g.fillStyle = red(on); g.fill(); g.strokeStyle = ink(0.92); g.lineWidth = lw; g.stroke();
        line([[lx - 12, ly - 11], [lx - 7, ly - 20]], 0.6, thin);
        if (fail || pass) {
          g.strokeStyle = fail ? red(0.95) : ink(0.7); g.lineWidth = fail ? lw * 1.4 : thin;
          for (let i = 0; i < 5; i++) {
            const a = Math.PI * (1.1 + i * 0.2);
            g.beginPath(); g.moveTo(lx + Math.cos(a) * 27, ly - 6 + Math.sin(a) * 27); g.lineTo(lx + Math.cos(a) * 37, ly - 6 + Math.sin(a) * 37); g.stroke();
          }
        }
      }

      // ---- the press: ram, crown, flywheel ----
      {
        const j = -jolt;
        for (const dx of [-46, 46]) line([pt(xPress + dx, -0.2, ram + 15), pt(xPress + dx, -0.2, 190 + j)], 0.9, lw * 2.2);
        const top = pt(xPress, 0, ram + 15), under = pt(xPress, 0, 186 + j);
        solid([[top[0] - 11, top[1]], [top[0] + 11, top[1]], [under[0] + 11, under[1]], [under[0] - 11, under[1]]], 0.14);
        line([[top[0] - 4, top[1]], [under[0] - 4, under[1]]], 0.5, thin);
        paint('clay', () => {
          box(xPress - 70, xPress + 70, -0.9, 0.9, ram, ram + 17, { top: 0, front: 0.18, side: 0.34 });
          box(xPress - 17, xPress + 17, -0.35, 0.35, ram + 17, ram + 27, { side: 0.3 });
        });
        // shaft end poking through the crown: it rides with the ram
        const cap = 232 + 8 + ram * 0.3 + j;
        paint('ochre', () => box(xPress - 118, xPress + 118, -1.4, 0.12, 186 + j, 232 + j, { front: 0.1, side: 0.3 }));
        box(xPress - 9, xPress + 9, -0.7, -0.4, 232 + j, cap, { side: 0.3 });
        box(xPress - 20, xPress + 20, -0.75, -0.35, cap, cap + 8, { side: 0.3 });
        for (const dx of [-106, -90, 88, 104]) { const p = pt(xPress + dx, 0.12, 209 + j); circle(p[0], p[1], 3); g.strokeStyle = ink(0.8); g.lineWidth = thin; g.stroke(); }
        const nameAt = pt(xPress + 46, 0.12, 209 + j);
        g.font = `${11 / sc}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink(0.9);
        g.fillText('build', nameAt[0], nameAt[1]);

        // Flywheel: one turn a cycle, its weight at the bottom as the ram lands.
        const [fx, fy] = pt(xPress - 118, 0.12, 214 + j);
        const hx = fx - (tall ? 14 : 24), R = 44;
        const a = TAU * (u - HIT) + Math.PI / 2;
        line([[hx, fy], [fx + 6, fy]], 0.9, lw * 4);
        circle(hx, fy, R); paint('clay', () => knock()); g.strokeStyle = ink(0.92); g.lineWidth = lw; g.stroke();
        circle(hx, fy, R - 8); paint('paper', () => knock()); g.stroke();
        for (let i = 0; i < 5; i++) { const b = a + (i * TAU) / 5; line([[hx, fy], [hx + Math.cos(b) * (R - 8), fy + Math.sin(b) * (R - 8)]], 0.85); }
        g.beginPath(); g.arc(hx, fy, R - 8, a - 0.62, a + 0.62); g.arc(hx, fy, R - 21, a + 0.62, a - 0.62, true); g.closePath(); knock(0.6); g.stroke();
        circle(hx, fy, 9); knock(0.3); g.stroke();
        circle(hx, fy, 2.5); g.fillStyle = ink(0.9); g.fill();

        // Impact strokes at the platen's ends.
        if (u >= HIT && u < LIFT + 0.04) {
          const f = span(u, HIT, LIFT + 0.04);
          for (const side of [-1, 1]) for (const [z, dy] of [[-0.3, 16], [0.5, 4], [1.1, -6]]) {
            const p = pt(xPress + side * 74, z, 6);
            line([[p[0] + side * (3 + f * 10), p[1] - dy * f * 0.4], [p[0] + side * (16 + f * 16), p[1] - dy * (0.5 + f * 0.5)]], 1 - f, lw);
          }
        }
      }

      // ---- the hopper that feeds the belt ----
      if (!tall) {
        const xh = x0 - 2 * P;
        coat = PAINT.sky;
        const zb = -1.0, zf = 1.0, lo = 128, hi = 186;
        solid([pt(xh + 76, zb, lo), pt(xh + 76, zf, lo), pt(xh + 90, zf, hi), pt(xh + 90, zb, hi)], 0.26);
        solid([pt(xh - 76, zf, lo), pt(xh + 76, zf, lo), pt(xh + 90, zf, hi), pt(xh - 90, zf, hi)], 0.09);
        solid([pt(xh - 90, zb, hi), pt(xh + 90, zb, hi), pt(xh + 90, zf, hi), pt(xh - 90, zf, hi)], 0.06);
        solid([pt(xh - 78, zb + 0.18, hi), pt(xh + 78, zb + 0.18, hi), pt(xh + 78, zf - 0.18, hi), pt(xh - 78, zf - 0.18, hi)], 0.3, 0.7, thin);
        line([pt(xh - 82, zf, 154), pt(xh + 82, zf, 154)], 0.6, thin);
        line([pt(xh - 76, zf, lo + 7), pt(xh + 76, zf, lo + 7)], 0.9, thin);
        for (const dx of [-70, 70]) { const p = pt(xh + dx, zf, 142); circle(p[0], p[1], 2.5); g.strokeStyle = ink(0.8); g.lineWidth = thin; g.stroke(); }
        coat = null;
      }

      // ---- screens ----
      // Which page last reached screen i, and how long ago (in cycles).
      const landed = L.screens.map(() => 99);
      const flying = [];
      for (let k = n - L.lift; k > n - L.lift - 14; k--) {
        if (bad(k)) continue;
        const age = c - (k + L.lift + FLY);
        if (age < 0) continue;
        // Good pages take the screens in turn.
        const i = mod(k - Math.floor((k + 2) / 5), L.screens.length);
        if (age < AIR) flying.push({ k, i, v: age / AIR });
        else landed[i] = Math.min(landed[i], age - AIR);
      }
      L.screens.forEach(([sx, sy, kind], i) => {
        const fresh = landed[i], glow = clamp(1 - fresh / 0.45, 0, 1);
        const rr = (x, y, w, h, r, tint = 0) => { g.beginPath(); g.roundRect(x, y, w, h, r); paint(tint ? ['ochre', 'rose', 'sky'][i] : 'paper', () => knock()); g.strokeStyle = ink(0.92); g.lineWidth = lw; g.stroke(); };
        let w, h;
        if (kind === 'phone') {
          w = 46; h = 84;
          rr(sx - 30, sy - 52, 60, 104, 10, 0.14);
          rr(sx - w / 2, sy - h / 2, w, h, 3);
          line([[sx - 8, sy - 47], [sx + 8, sy - 47]], 0.9);
        } else if (kind === 'laptop') {
          w = 104; h = 70;
          rr(sx - 60, sy - 43, 120, 86, 7, 0.14);
          rr(sx - w / 2, sy - h / 2, w, h, 2);
          solid([[sx - 60, sy + 43], [sx + 60, sy + 43], [sx + 78, sy + 57], [sx - 78, sy + 57]], 0.08);
          solid([[sx - 78, sy + 57], [sx + 78, sy + 57], [sx + 74, sy + 63], [sx - 74, sy + 63]], 0.3);
          line([[sx - 14, sy + 52], [sx + 14, sy + 52]], 0.7, thin);
        } else {
          w = 138; h = 92;
          rr(sx - 78, sy - 55, 156, 110, 7, 0.14);
          rr(sx - w / 2, sy - h / 2, w, h, 2);
          solid([[sx - 10, sy + 55], [sx + 10, sy + 55], [sx + 15, sy + 78], [sx - 15, sy + 78]], 0.2);
          solid([[sx - 40, sy + 78], [sx + 40, sy + 78], [sx + 46, sy + 85], [sx - 46, sy + 85]], 0.08);
        }
        // The site, as it looks on this screen.
        const a = fresh < 3 ? 0.95 : 0.4;
        const x = sx - w / 2 + 4, y = sy - h / 2 + 4, iw = w - 8, ih = h - 8;
        line([[x, y + 7], [x + iw, y + 7]], a, thin);
        for (let d = 0; d < 3; d++) { circle(x + 3 + d * 6, y + 2.5, 1.6); g.fillStyle = ink(a); g.fill(); }
        const ph = kind === 'phone' ? ih * 0.4 : ih * 0.5;
        g.fillStyle = wash('sky', a); g.fillRect(x, y + 11, iw, ph);
        poly([[x, y + 11 + ph], [x, y + 11 + ph * 0.6], [x + iw * 0.18, y + 11 + ph * 0.6], [x + iw * 0.18, y + 11 + ph * 0.35], [x + iw * 0.34, y + 11 + ph * 0.35], [x + iw * 0.34, y + 11 + ph]]);
        g.fillStyle = rgba(PAINT.indigo, a * 0.9 * quiet); g.fill();
        line([[x + iw * 0.62, y + 11 + ph], [x + iw * 0.67, y + 13], [x + iw * 0.72, y + 11 + ph]], a, thin);
        for (let t = 0; y + 19 + ph + t * 8 < y + ih + 1 && t < 4; t++) line([[x, y + 18 + ph + t * 8], [x + iw * (t % 2 ? 0.66 : 0.95), y + 18 + ph + t * 8]], a * 0.8, thin);
        if (glow > 0 && !s.still) {
          const rw = kind === 'phone' ? 30 : kind === 'laptop' ? 60 : 78, rh = kind === 'phone' ? 52 : kind === 'laptop' ? 43 : 55;
          const out = 6 + (1 - glow) * 7;
          for (const [ex, ey] of [[-1, -1], [1, -1], [-1, 0], [1, 0], [0, -1]]) {
            const px = sx + ex * (rw + out), py = sy + ey * (rh + out);
            line([[px, py], [px + ex * 11, py + ey * 11]], glow, lw);
          }
          poly([[sx - w / 2, sy - h / 2], [sx + w / 2, sy - h / 2], [sx + w / 2, sy + h / 2], [sx - w / 2, sy + h / 2]]);
          g.strokeStyle = blue(glow * 0.9); g.lineWidth = lw * 2; g.stroke();
        }
      });
      {
        const [sx, sy] = L.screens[0];
        g.font = `${11 / sc}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink(0.85);
        g.fillText('live', tall ? sx : sx + 66, tall ? sy + 78 : sy + 72);
      }
      // Pages in the air: shrinking into the screen they are headed for.
      for (const f of flying) {
        const v = smooth(f.v), [px, py] = flight(f.i, v);
        const kind = L.screens[f.i][2];
        const end = kind === 'phone' ? 0.38 : kind === 'laptop' ? 0.68 : 0.9;
        const M = facing(px, py, lerp(1, end, v));
        pageArt(M, false, 0.95, lerp(lw, thin, v));
        const fade = 1 - span(v, 0.02, 0.2);
        if (fade > 0) { g.globalAlpha = fade; tickMark(M); g.globalAlpha = 1; }
      }
      g.restore();
    },
  };
}
