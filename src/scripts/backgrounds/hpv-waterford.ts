// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
// Waterford Hills Road Racing, Clarkston MI: a side-on chase view. The camera rides
// alongside a white speedbike as the 1.5 mi club course rolls past right to left:
// The Hill, blind crests, the low wet dip called The Swamp, concrete barriers and
// catch fence, the tree line, turn boards, the start/finish line and the timing
// building. The bike pitches to the slope; descents quicken it, climbs slow it.
// Pointer (optional): the far layers lean a few pixels with it. Nothing else.
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

export default function scene() {
  const LAP = 4200;                                       // one lap, in world units
  const r = rng(1996);
  const ph = Array.from({ length: 16 }, () => r() * TAU);
  const wrapd = (x, c) => { let d = (x - c) % LAP; if (d > LAP / 2) d -= LAP; if (d < -LAP / 2) d += LAP; return d; };
  const gauss = (x, c, w, a) => { const d = wrapd(x, c) / w; return a * Math.exp(-d * d); };

  const SF = 40, BLD = 190;                               // start/finish and building centre
  // Elevation (world units, up positive): gentle rolling noise plus named features.
  const elev = (x) => {
    let e = 0;
    for (let k = 1; k <= 7; k++) e += (30 / Math.pow(k, 1.1)) * Math.sin((TAU * k * x) / LAP + ph[k]);
    e += gauss(x, 1480, 330, 108);                        // The Hill
    e += gauss(x, 860, 120, 30);                          // blind crest
    e += gauss(x, 2420, 130, 28);                         // another crest
    e -= gauss(x, 2980, 170, 62);                         // The Swamp
    return e * (1 - 0.92 * Math.exp(-Math.pow(wrapd(x, BLD) / 380, 4)));   // flat by the pits
  };
  const SWAMP = 2980;
  const TURNS = [[700, 'T2'], [1170, 'T3'], [1980, 'T4']];
  const hash = (i, k) => { let h = Math.imul(i * 374761393 + k * 668265263 + 1013, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const reeds = Array.from({ length: 46 }, () => ({ x: SWAMP + (r() * 2 - 1) * 260, h: 16 + r() * 24, l: (r() - 0.5) * 0.6, b: r() > 0.5 }));
  const clouds = Array.from({ length: 6 }, () => ({ x: r(), y: 0.1 + r() * 0.22, w: 0.08 + r() * 0.12, v: 3 + r() * 4 }));
  // Periodic height of the tree line (integer cycles per lap, so it loops).
  const treeH = (x) => 34 + 20 * Math.sin(TAU * 9 * x / LAP + ph[8]) + 12 * Math.sin(TAU * 23 * x / LAP + ph[9]) + 11 * Math.pow(Math.abs(Math.sin(TAU * 60 * x / LAP + ph[10])), 0.6) + 6 * Math.pow(Math.abs(Math.sin(TAU * 130 * x / LAP + ph[11])), 0.5);
  const ridgeH = (x, k, a) => a * (Math.sin(TAU * k * x / LAP + ph[12]) + 0.4 * Math.sin(TAU * 2 * k * x / LAP + ph[13]));

  let pos = 880, v = 165, camE = 0, view = 0, spinA = 0, spinB = 0, init = false;

  return {
    draw(s) {
      const { g, W, H: Hh, t, dt } = s;
      const phone = W < 600;
      const sc = clamp(W / 1300, 0.55, 1.05);              // world-x to screen
      const ky = phone ? 1.1 : 1.05;                       // vertical exaggeration
      const Ay = sc * ky;
      const bikeX = W * (phone ? 0.4 : 0.57);
      const roadY = Hh * 0.6;
      const L = 250 * sc * (phone ? 1.2 : 1.05);
      const T = 20 * sc * (phone ? 1.2 : 1);               // road thickness
      const calm = (x, y) => 1 - 0.65 * (1 - sstep(0.18, 0.46, x / W)) * sstep(0.56, 0.72, y / Hh);
      const ink = s.ink;

      const slope = (x) => (elev(x + 3) - elev(x - 3)) / 6;
      if (!init) { camE = elev(pos) * 0.55; init = true; }
      if (dt > 0 && !s.still) {
        const target = clamp(168 - slope(pos) * 330, 82, 270);
        v += (target - v) * Math.min(1, dt * 1.5);
        pos += v * dt;
        spinA += (v * sc * dt) / (L * 0.05);
        spinB += (v * 0.8 * sc * dt) / (L * 0.5 * 0.05);
        camE += (elev(pos) * 0.55 - camE) * Math.min(1, dt * 1.6);
      }
      const tgt = s.mx < -500 ? 0 : clamp((s.mx / W) * 2 - 1, -1, 1);
      view += (tgt - view) * Math.min(1, (dt || 0.016) * 2);
      const cam = pos;

      const sx = (xw) => bikeX + wrapd(xw, cam) * sc;      // world x -> screen x (p = 1)
      const wxAt = (px) => cam + (px - bikeX) / sc;        // screen x -> world x (p = 1)
      const roadTop = (xw) => roadY - (elev(xw) - camE) * Ay;
      // A layer at depth factor p scrolls slower and rolls less.
      const layerX = (xw, p) => bikeX + (xw - cam * p) * sc * p;
      const wxLayer = (px, p) => cam * p + (px - bikeX) / (sc * p);
      const stroke = (a, w) => { g.strokeStyle = rgba(ink, a); g.lineWidth = w; g.stroke(); };
      const erase = () => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.restore(); };

      // --- sky: a hatched low sun and a few streaks of cloud ---------------
      {
        const sr = Math.min(W, 1400) * 0.05, cx = W * (phone ? 0.78 : 0.82) - view * 4, cy = Hh * 0.2;
        g.save(); g.beginPath(); g.arc(cx, cy, sr, 0, TAU); g.clip();
        g.strokeStyle = rgba(ink, 0.3); g.lineWidth = 1;
        for (let y = cy - sr; y < cy + sr; y += 4.5) { g.beginPath(); g.moveTo(cx - sr, y); g.lineTo(cx + sr, y); g.stroke(); }
        g.restore();
        g.beginPath(); g.arc(cx, cy, sr, 0, TAU); stroke(0.4, 1);
        for (const c of clouds) {
          const len = c.w * Math.min(W, 1400) * 1.2, x0 = ((c.x * (W + len) - t * c.v * 0.6 + 4 * W) % (W + len * 2)) - len;
          const y = Hh * c.y;
          g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + len, y); stroke(0.2, 1);
          g.beginPath(); g.moveTo(x0 + len * 0.2, y + 5); g.lineTo(x0 + len * 0.75, y + 5); stroke(0.13, 1);
        }
      }

      // --- far ridges: engraved contour lines under a rolling crest --------
      const ridges = [
        { p: 0.1, lift: 0.52, a: 0.12, amp: 40, k: 2, n: 9, st: 8 },
        { p: 0.22, lift: 0.44, a: 0.17, amp: 30, k: 3, n: 7, st: 6 },
      ];
      for (const rd of ridges) {
        const pts = [];
        for (let x = -16; x <= W + 16; x += 9) {
          const xw = wxLayer(x + view * 14 * (1 - rd.p), rd.p);
          pts.push([x, roadY - Hh * (rd.lift - 0.34) - (elev(xw) * 0.55 - camE * rd.p) * Ay * rd.p * 0.7 - ridgeH(xw, rd.k, rd.amp) * sc]);
        }
        g.beginPath(); g.moveTo(-16, Hh);
        for (const [x, y] of pts) g.lineTo(x, y);
        g.lineTo(W + 16, Hh); g.closePath(); erase();
        g.fillStyle = rgba(ink, 0.035); g.fill();
        for (let k = 0; k < rd.n; k++) {
          g.beginPath();
          pts.forEach(([x, y], i) => (i ? g.lineTo(x, y + k * rd.st * sc) : g.moveTo(x, y + k * rd.st * sc)));
          stroke(rd.a * (k === 0 ? 2.1 : 1) * (1 - k / (rd.n + 2)) * 0.9, k === 0 ? 1.3 : 0.7);
        }
      }

      // --- tree line: stippled canopy against the sky ----------------------
      {
        const p = 0.6, lift = 26 * sc;
        const base = (px) => roadY - (elev(wxLayer(px, p)) * 0.8 - camE * p) * Ay * p - lift;
        const top = []; const sxs = [];
        for (let x = -16; x <= W + 16; x += 4) { const xw = wxLayer(x + view * 6, p); sxs.push(x); top.push(base(x) - treeH(xw) * sc * 1.15); }
        g.beginPath(); g.moveTo(-16, Hh);
        top.forEach((y, i) => g.lineTo(sxs[i], y));
        g.lineTo(W + 16, Hh); g.closePath(); erase();
        g.fillStyle = rgba(ink, 0.07); g.fill();
        g.beginPath(); top.forEach((y, i) => (i ? g.lineTo(sxs[i], y) : g.moveTo(sxs[i], y))); stroke(0.5, 1.15);
        // stipple, denser toward the crown of the canopy
        g.fillStyle = rgba(ink, 0.4);
        g.beginPath();
        const i0 = Math.floor(wxLayer(-16, p) / 5) - 1, i1 = Math.ceil(wxLayer(W + 16, p) / 5) + 1;
        for (let i = i0; i <= i1; i++) {
          const xw = i * 5, px = layerX(xw, p);
          const hh = treeH(xw) * sc * 1.15, b0 = base(px);
          for (let k = 0; k < 7; k++) {
            const u = Math.pow(hash(i, k + 3), 1.7), y = b0 - hh * (1 - u * 0.96) + 2;
            if (calm(px, y) < 0.5 && hash(i, k) < 0.5) continue;
            g.rect(px + (hash(i, k + 9) - 0.5) * 5, y, 1.2, 1.2);
          }
        }
        g.fill();
        // trunks low in the trees
        g.beginPath();
        for (let i = i0; i <= i1; i += 2) {
          const xw = i * 5, px = layerX(xw, p), b0 = base(px);
          if (hash(i, 77) < 0.55) { g.moveTo(px, b0 - 2); g.lineTo(px + 6 * sc, b0 - treeH(xw) * sc * 0.55); }
        }
        stroke(0.1, 0.8);
      }

      // --- timing building (once per lap), behind the fence ----------------
      {
        const bw = 700 * sc, bx = sx(BLD) - bw / 2;
        if (bx < W + 40 && bx + bw > -40) {
          const gy = roadTop(BLD) - 4 * sc, fl = 54 * sc, sg = 24 * sc;
          const upperY = gy - fl * 2 - sg, towerW = bw * 0.46, towerX = bx + bw * 0.24, towerH = 40 * sc;
          g.beginPath(); g.rect(bx, upperY, bw, fl * 2 + sg); g.rect(towerX, upperY - towerH, towerW, towerH); erase();
          g.fillStyle = rgba(ink, 0.07); g.fillRect(bx, upperY, bw, fl * 2 + sg); g.fillRect(towerX, upperY - towerH, towerW, towerH);
          g.beginPath(); g.rect(bx, upperY, bw, fl * 2 + sg); g.rect(towerX, upperY - towerH, towerW, towerH); stroke(0.5, 1.1);
          g.beginPath(); g.moveTo(towerX - 8 * sc, upperY - towerH); g.lineTo(towerX + towerW + 8 * sc, upperY - towerH); stroke(0.6, 2);
          g.beginPath();
          for (let k = 0; k < 4; k++) g.rect(towerX + towerW * (0.08 + k * 0.23), upperY - towerH * 0.8, towerW * 0.17, towerH * 0.5);
          stroke(0.38, 1);
          // balcony rail with a mesh of uprights
          g.beginPath(); g.moveTo(bx + bw * 0.08, upperY + 1); g.lineTo(bx + bw * 0.92, upperY + 1);
          g.moveTo(bx + bw * 0.08, upperY + 12 * sc); g.lineTo(bx + bw * 0.92, upperY + 12 * sc);
          for (let x = bx + bw * 0.08; x <= bx + bw * 0.92; x += 10 * sc) { g.moveTo(x, upperY + 1); g.lineTo(x, upperY + 12 * sc); }
          stroke(0.42, 0.9);
          // second-floor windows
          g.beginPath();
          for (let k = 0; k < 11; k++) g.rect(bx + bw * (0.04 + k * 0.088), upperY + 20 * sc, bw * 0.06, 16 * sc);
          stroke(0.34, 0.9);
          // the long sign
          const sy = upperY + fl;
          g.fillStyle = rgba(ink, 0.08); g.fillRect(bx + 4, sy, bw - 8, sg);
          g.beginPath(); g.rect(bx + 4, sy, bw - 8, sg); stroke(0.55, 1.1);
          const fs = Math.max(8, sg * 0.62);
          g.font = `bold ${fs.toFixed(1)}px ui-sans-serif, "Helvetica Neue", Arial, sans-serif`;
          g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = rgba(ink, 0.8);
          g.save(); g.translate(bx + bw / 2, sy + sg / 2 + 0.5);
          const label = 'WATERFORD HILLS ROAD RACING', tw = g.measureText(label).width;
          g.scale((bw * 0.9) / tw, 1); g.fillText(label, 0, 0); g.restore();
          // ground floor: openings and a long shelf
          g.beginPath();
          for (let k = 0; k < 8; k++) g.rect(bx + bw * (0.05 + k * 0.12), gy - 30 * sc, bw * 0.08, 28 * sc);
          stroke(0.3, 0.9);
          g.beginPath(); g.moveTo(bx, gy - 36 * sc); g.lineTo(bx + bw, gy - 36 * sc); stroke(0.4, 1.4);
        }
      }

      // --- catch fence: posts and diagonal mesh ---------------------------
      {
        const fh = 46 * sc, back = 5 * sc;
        const pts = [];
        for (let x = -10; x <= W + 10; x += 6) pts.push([x, roadTop(wxAt(x)) - back]);
        const sp = 9 * sc, off = (((cam * sc) % sp) + sp) % sp;
        g.save();
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] - fh);
        g.closePath(); g.clip();
        let yMin = 1e9, yMax = -1e9; for (const [, y] of pts) { yMin = Math.min(yMin, y - fh); yMax = Math.max(yMax, y); }
        const hh = yMax - yMin;
        g.beginPath();
        for (let x = -hh - sp - off; x < W + sp; x += sp) { g.moveTo(x, yMax); g.lineTo(x + hh, yMin); g.moveTo(x + hh, yMax); g.lineTo(x, yMin); }
        g.strokeStyle = rgba(ink, 0.2); g.lineWidth = 0.7; g.stroke();
        g.restore();
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y - fh) : g.moveTo(x, y - fh))); stroke(0.5, 1.2);
        g.beginPath();
        const k0 = Math.floor(wxAt(-20) / 80), k1 = Math.ceil(wxAt(W + 20) / 80);
        for (let k = k0; k <= k1; k++) { const xw = k * 80, px = sx(xw), y = roadTop(xw) - back; g.moveTo(px, y + 2); g.lineTo(px, y - fh - 3 * sc); }
        stroke(0.5, 1.5);
        g.beginPath();
        for (let k = k0; k <= k1; k++) { const xw = k * 80, px = sx(xw), y = roadTop(xw) - back - fh - 3 * sc; g.moveTo(px, y); g.lineTo(px - 7 * sc, y - 6 * sc); }
        stroke(0.35, 1);
      }

      // --- turn boards ------------------------------------------------------
      for (const [xw, label] of TURNS) {
        const px = sx(xw);
        if (px < -60 || px > W + 60) continue;
        const y = roadTop(xw) - 5 * sc, ph2 = 82 * sc, bwid = 34 * sc, bh = 24 * sc;
        g.beginPath(); g.moveTo(px, y); g.lineTo(px, y - ph2); stroke(0.55, 1.6);
        g.beginPath(); g.rect(px - bwid / 2, y - ph2 - bh * 0.5, bwid, bh); erase();
        g.fillStyle = rgba(ink, 0.12); g.fillRect(px - bwid / 2, y - ph2 - bh * 0.5, bwid, bh);
        g.beginPath(); g.rect(px - bwid / 2, y - ph2 - bh * 0.5, bwid, bh); stroke(0.75, 1.3);
        g.font = `bold ${(12 * Math.max(sc, 0.8)).toFixed(1)}px "Martian Mono", ui-monospace, monospace`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = rgba(ink, 0.85);
        g.fillText(label, px, y - ph2 + 1);
      }

      // --- The Swamp: reed tufts and still water --------------------------
      {
        const px0 = sx(SWAMP);
        if (px0 > -400 * sc && px0 < W + 400 * sc) {
          g.beginPath();
          for (const rd of reeds) {
            const px = sx(rd.x), y = roadTop(rd.x) - 2 * sc;
            if (px < -20 || px > W + 20) continue;
            const n = rd.b ? 5 : 3;
            for (let k = 0; k < n; k++) {
              const lean = rd.l + (k - n / 2) * 0.16 + Math.sin(t * 1.2 + rd.x) * 0.04;
              g.moveTo(px + k * 1.5, y); g.quadraticCurveTo(px + k * 1.5 + lean * rd.h * 0.4 * sc, y - rd.h * 0.6 * sc, px + k * 1.5 + lean * rd.h * sc, y - rd.h * sc * (0.8 + 0.2 * (k % 2)));
            }
          }
          stroke(0.5, 1);
          g.beginPath();
          for (let k = 0; k < 14; k++) {
            const xw = SWAMP + (hash(k, 5) * 2 - 1) * 230, px = sx(xw), y = roadTop(xw) - (6 + hash(k, 6) * 12) * sc;
            g.moveTo(px - 10 * sc, y); g.lineTo(px + (8 + hash(k, 7) * 14) * sc, y);
          }
          stroke(0.25, 1);
        }
      }

      // --- concrete barriers along the road edge --------------------------
      {
        const bwid = 38 * sc, bh = 15 * sc;
        const k0 = Math.floor(wxAt(-60) / 40), k1 = Math.ceil(wxAt(W + 60) / 40);
        for (let k = k0; k <= k1; k++) {
          const xw = k * 40, m = ((xw % LAP) + LAP) % LAP;
          if ((m > 1050 && m < 1330) || (m > SWAMP - 230 && m < SWAMP + 230)) continue;
          const x0 = sx(xw), x1 = x0 + bwid, y0 = roadTop(xw), y1 = roadTop(xw + 38);
          const a = calm(x0, y0) * 0.9;
          g.beginPath(); g.moveTo(x0, y0 + 1); g.lineTo(x0, y0 - bh); g.lineTo(x1, y1 - bh); g.lineTo(x1, y1 + 1); g.closePath();
          g.fillStyle = rgba(ink, 0.1 * a); g.fill(); stroke(0.5 * a, 1);
          g.beginPath(); g.moveTo(x0 + 2, y0 - bh * 0.6); g.lineTo(x1 - 2, y1 - bh * 0.6); stroke(0.2 * a, 0.8);
        }
      }

      // --- the road: a thick band following the profile -------------------
      const top = [];
      for (let x = -12; x <= W + 12; x += 5) top.push([x, roadTop(wxAt(x))]);
      {
        g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.lineTo(W + 12, Hh + 5); g.lineTo(-12, Hh + 5); g.closePath(); erase();
        g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        for (let i = top.length - 1; i >= 0; i--) g.lineTo(top[i][0], top[i][1] + T);
        g.closePath(); g.fillStyle = rgba(ink, 0.16); g.fill();
        g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); stroke(0.95, 2);
        g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y + T) : g.moveTo(x, y + T))); stroke(0.38, 1);
        g.save(); g.setLineDash([16 * sc, 18 * sc]); g.lineDashOffset = cam * sc;
        g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y + T * 0.5) : g.moveTo(x, y + T * 0.5))); stroke(0.45, 1.2);
        g.restore();
        // engraved earth below: contours that flatten with depth, quiet at bottom-left
        for (let k = 1; k <= 9; k++) {
          const off = T + (7 + k * 2.2) * k * sc * 0.9, flat = 1 - k * 0.075;
          for (let i = 0; i < top.length - 1; i += 7) {
            const j = Math.min(top.length - 1, i + 7);
            const a = (0.34 - k * 0.028) * calm(top[i][0], top[i][1] + off);
            if (a < 0.02) continue;
            g.beginPath();
            for (let q = i; q <= j; q++) { const x = top[q][0], y = roadY + (top[q][1] - roadY) * flat + off; q === i ? g.moveTo(x, y) : g.lineTo(x, y); }
            stroke(a, 0.85);
          }
        }
        g.beginPath();
        for (let i = 0; i < top.length; i += 3) {
          const x = top[i][0], y = top[i][1] + T + 2;
          if (calm(x, y) < 0.7) continue;
          const hh = (3 + 5 * hash(Math.round(wxAt(x) / 7), 2)) * sc;
          g.moveTo(x, y); g.lineTo(x - hh * 0.4, y + hh);
        }
        stroke(0.2, 0.8);
      }

      // --- start/finish: chequered strip on the road and a flag on a pole ----
      {
        const px = sx(SF);
        if (px > -80 && px < W + 80) {
          const cw = 8 * sc;
          g.fillStyle = rgba(ink, 0.9);
          for (let c = 0; c < 4; c++) for (let rw = 0; rw < 2; rw++) {
            if ((c + rw) % 2) continue;
            const xa = px + c * cw, xb = xa + cw, ya = roadTop(SF + c * 8) + rw * T / 2, yb = roadTop(SF + (c + 1) * 8) + rw * T / 2;
            g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.lineTo(xb, yb + T / 2); g.lineTo(xa, ya + T / 2); g.closePath(); g.fill();
          }
          g.beginPath(); g.rect(px, roadTop(SF), cw * 4, T); stroke(0.6, 1);
          const poleX = px - 6 * sc, py = roadTop(SF), ph2 = 125 * sc;
          g.beginPath(); g.moveTo(poleX, py); g.lineTo(poleX, py - ph2); stroke(0.65, 1.8);
          const fw = 54 * sc, fh = 30 * sc, cell = fw / 6;
          for (let c = 0; c < 6; c++) for (let rw = 0; rw < 3; rw++) {
            const w1 = Math.sin(t * 3 + c * 0.9) * 2.2 * (c / 5 + 0.2);
            const xa = poleX + 2 + c * cell, ya = py - ph2 + rw * (fh / 3) + w1;
            g.beginPath(); g.rect(xa, ya, cell, fh / 3);
            if ((c + rw) % 2 === 0) { g.fillStyle = rgba(ink, 0.8); g.fill(); }
            stroke(0.4, 0.7);
          }
        }
      }

      // --- bikes ------------------------------------------------------------
      const bike = (xc, len, spin, alpha) => {
        const half1 = -0.3 * len / sc, half2 = 0.28 * len / sc;
        const wx = wxAt(xc);
        const yR = roadTop(wx + half1), yF = roadTop(wx + half2);
        const pitch = Math.atan2(yF - yR, (half2 - half1) * sc);
        const y = (yR + yF) / 2 - len * 0.003;
        g.save(); g.globalAlpha = alpha;
        H.streamliner(g, xc, y, len, { dir: 1, pitch, spin, fill: rgba(ink, 0.92), line: 'rgba(0,0,0,0.55)', stripe: rgba(s.accent, 1) });
        g.restore();
      };
      const offs = (phone ? 300 : 430) + 70 * Math.sin((TAU * pos) / LAP * 3);
      const farX = bikeX + offs * sc;
      if (farX < W + 40) bike(farX, L * 0.5, spinB, 0.6);
      bike(bikeX, L, spinA, 1);
    },
  };
}
