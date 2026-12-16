// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

export default function scene() {
  const MONO = '"Martian Mono", ui-monospace, monospace';
  // ---- world (units are arbitrary; x right, y toward the viewer, z up) ----
  const SX = 570, SY = 330, SZ = 24;            // package substrate
  const CS = 20, NX = 27, NY = 20;              // fabric sector grid
  const FX = (NX * CS) / 2, FY = (NY * CS) / 2, FZ = SZ + 12;
  const TX0 = 330, TX1 = 482, TY = 172, TZ = SZ + 9;   // transceiver tiles
  const BY = [-108, 0, 108];                    // EMIB bridge centres
  const CH = [-137, -83, -29, 29, 83, 137];     // transceiver channel centres
  const HPSW = 6, HPSH = 6;                     // HPS block, in cells (back-left corner)
  const cx = (c) => -FX + c * CS + CS / 2, cy = (r) => -FY + r * CS + CS / 2;
  const inHps = (c, r) => c < HPSW && r < HPSH + 1;
  const mType = (c) => { const k = c % 9; return k === 3 ? 'm' : k === 7 ? 'd' : 'l'; };

  // ---- camera ----
  let cam = { cy: 1, sy: 0, se: 1, ce: 0, sc: 1, ox: 0, oy: 0 }, PX = 0, PY = 0;
  const P = (x, y, z) => {
    const xr = x * cam.cy - y * cam.sy, yr = x * cam.sy + y * cam.cy;
    PX = cam.ox + cam.sc * xr; PY = cam.oy + cam.sc * (yr * cam.se - z * cam.ce);
  };

  // ---- routes: Manhattan wires that signals travel along ----
  const rnd = rng(57);
  const routes = [];
  const mkRoute = (pts, o) => {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], (pts[i][2] - pts[i - 1][2]) * 2));
    const total = cum[cum.length - 1];
    let h0 = o.h0, h1 = o.h1;
    if (o.rev) { pts = pts.slice().reverse(); const nc = cum.map((d) => total - d).reverse(); cum.length = 0; nc.forEach((d) => cum.push(d)); const t0 = total - h1, t1 = total - h0; h0 = t0; h1 = t1; }
    const n = Math.max(1, Math.round((h1 - h0) / 34)), hop = (h1 - h0) / n;
    const r = { pts, cum, total, h0, h1, n, hop, v: 230 + rnd() * 190, len: 55 + rnd() * 85, kind: o.kind, copies: o.copies || 1, off: rnd() * 5000, dots: [] };
    r.gap = r.v * (0.2 + rnd() * 1.6);
    r.C = total + r.len * 2 + r.gap;
    for (let i = 0; i <= n; i++) r.dots.push(at(r, h0 + i * hop, []));
    routes.push(r);
  };
  function at(r, d, out) {
    d = clamp(d, 0, r.total); let i = 1; while (i < r.cum.length - 1 && r.cum[i] < d) i++;
    const u = (d - r.cum[i - 1]) / ((r.cum[i] - r.cum[i - 1]) || 1), a = r.pts[i - 1], b = r.pts[i];
    out[0] = lerp(a[0], b[0], u); out[1] = lerp(a[1], b[1], u); out[2] = lerp(a[2], b[2], u); return out;
  }
  const dedupe = (p) => p.filter((q, i) => i === 0 || Math.abs(q[0] - p[i - 1][0]) + Math.abs(q[1] - p[i - 1][1]) + Math.abs(q[2] - p[i - 1][2]) > 0.5);
  const pickCell = () => { for (;;) { const c = 1 + Math.floor(rnd() * (NX - 2)), r = 1 + Math.floor(rnd() * (NY - 2)); if (!inHps(c, r)) return [c, r]; } };
  const lenOf = (p) => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], (p[i][2] - p[i - 1][2]) * 2); return d; };

  // fabric -> EMIB -> transceiver tile -> out of the package as a serial lane
  for (let k = 0; k < 20; k++) {
    const sg = k % 2 ? 1 : -1, b = Math.floor(rnd() * 3), w = [-12, -4, 4, 12][Math.floor(rnd() * 4)], yw = BY[b] + w;
    const [c0, r0] = pickCell(); const x0 = cx(c0), y0 = cy(r0);
    const cEdge = sg > 0 ? NX - 1 : 0, cm = Math.round(lerp(c0, cEdge, 0.3 + rnd() * 0.5)), xm = cx(cm);
    const j = Math.floor(rnd() * 6), yc = CH[j], xj = sg * (TX0 + 26 + (j % 3) * 9);
    const pts = dedupe([[x0, y0, FZ], [xm, y0, FZ], [xm, yw, FZ], [sg * FX, yw, FZ], [sg * (FX + 3), yw, SZ + 3], [sg * (TX0 - 3), yw, SZ + 3], [sg * (TX0 + 3), yw, TZ], [xj, yw, TZ], [xj, yc, TZ], [sg * TX1, yc, TZ], [sg * (TX1 + 6), yc, SZ + 1], [sg * 1500, yc, SZ + 1]]);
    const h1 = lenOf(pts.slice(0, pts.findIndex((q) => Math.abs(q[0]) === FX && q[2] === FZ) + 1));
    mkRoute(pts, { h0: 0, h1, rev: rnd() < 0.42, kind: 'tx', copies: 3 });
  }
  // fabric -> I/O bank on the back edge -> out of the package
  for (let k = 0; k < 4; k++) {
    const [c0, r0] = pickCell(), x0 = cx(c0), y0 = cy(r0), xp = cx(2 + Math.floor(rnd() * (NX - 4))), ym = cy(1 + Math.floor(rnd() * 5));
    const pts = dedupe([[x0, y0, FZ], [x0, ym, FZ], [xp, ym, FZ], [xp, -FY + 9, FZ], [xp, -FY - 3, SZ + 3], [xp, -1400, SZ + 1]]);
    mkRoute(pts, { h0: 0, h1: lenOf(pts.slice(0, 4)), rev: k % 2 === 1, kind: 'io' });
  }
  // fabric -> I/O bank on the front edge (stops at the pad)
  for (let k = 0; k < 3; k++) {
    const [c0, r0] = pickCell(), x0 = cx(c0), y0 = cy(r0), xp = cx(2 + Math.floor(rnd() * (NX - 4))), ym = cy(NY - 3 - Math.floor(rnd() * 4));
    const pts = dedupe([[x0, y0, FZ], [x0, ym, FZ], [xp, ym, FZ], [xp, FY - 9, FZ]]);
    mkRoute(pts, { h0: 0, h1: lenOf(pts), rev: k === 1, kind: 'io' });
  }
  // hard processor system <-> fabric
  for (let k = 0; k < 5; k++) {
    const sx0 = -FX + CS * (1 + Math.floor(rnd() * (HPSW - 1))), sy0 = -FY + CS * (HPSH + 1);
    const [c1, r1] = (() => { for (;;) { const p = pickCell(); if (p[1] > HPSH + 1 || p[0] > HPSW) return p; } })();
    const ym = cy(HPSH + 2 + Math.floor(rnd() * 3));
    const pts = dedupe([[sx0, -FY + CS * 3, FZ + 8], [sx0, sy0, FZ + 8], [sx0, ym, FZ], [cx(c1), ym, FZ], [cx(c1), cy(r1), FZ]]);
    mkRoute(pts, { h0: lenOf(pts.slice(0, 2)), h1: lenOf(pts), rev: k % 2 === 1, kind: 'hps' });
  }
  // fabric internal: memory <-> DSP and logic to logic
  for (let k = 0; k < 8; k++) {
    let a = pickCell(), b = pickCell();
    const xa = cx(a[0]), ya = cy(a[1]), xb = cx(b[0]), yb = cy(b[1]), xm = cx(Math.round(lerp(a[0], b[0], 0.25 + rnd() * 0.5))), ym = cy(Math.round(lerp(a[1], b[1], 0.25 + rnd() * 0.5)));
    const pts = dedupe(k % 2 ? [[xa, ya, FZ], [xm, ya, FZ], [xm, yb, FZ], [xb, yb, FZ]] : [[xa, ya, FZ], [xa, ym, FZ], [xb, ym, FZ], [xb, yb, FZ]]);
    if (lenOf(pts) < 120) continue;
    mkRoute(pts, { h0: 0, h1: lenOf(pts), kind: 'in' });
  }

  const hopD = (r, d) => {
    if (d <= r.h0 || d >= r.h1) return d;
    const q = (d - r.h0) / r.hop, i = Math.floor(q);
    return r.h0 + (i + smooth(clamp((q - i) * 1.7, 0, 1))) * r.hop;
  };
  const tmp = [0, 0, 0];
  const trace = (g, r, d0, d1) => {
    d0 = clamp(d0, 0, r.total); d1 = clamp(d1, 0, r.total); if (d1 - d0 < 0.5) return;
    at(r, d0, tmp); P(tmp[0], tmp[1], tmp[2]); g.beginPath(); g.moveTo(PX, PY);
    for (let i = 1; i < r.cum.length; i++) if (r.cum[i] > d0 && r.cum[i] < d1) { P(r.pts[i][0], r.pts[i][1], r.pts[i][2]); g.lineTo(PX, PY); }
    at(r, d1, tmp); P(tmp[0], tmp[1], tmp[2]); g.lineTo(PX, PY); g.stroke();
  };

  // ---- drawing helpers ----
  const path = (g, pts) => { g.beginPath(); for (let i = 0; i < pts.length; i++) { P(pts[i][0], pts[i][1], pts[i][2]); i ? g.lineTo(PX, PY) : g.moveTo(PX, PY); } g.closePath(); };
  const face = (g, s, pts, fa, line, lw) => {
    path(g, pts); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over';
    if (fa) { g.fillStyle = rgba(s.ink, fa); g.fill(); }
    g.strokeStyle = line; g.lineWidth = lw; g.stroke();
  };
  const box = (g, s, x0, y0, x1, y1, z0, z1, o) => {
    const line = rgba(s.ink, o.a), lw = o.lw || 1.1;
    face(g, s, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], o.side, line, lw);
    if (cam.sy > 0) face(g, s, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], o.side * 0.7, line, lw);
    else face(g, s, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], o.side * 0.7, line, lw);
    face(g, s, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], o.top, line, lw);
  };
  const rect = (g, x0, y0, x1, y1, z) => { P(x0, y0, z); g.moveTo(PX, PY); P(x1, y0, z); g.lineTo(PX, PY); P(x1, y1, z); g.lineTo(PX, PY); P(x0, y1, z); g.lineTo(PX, PY); g.closePath(); };
  const seg = (g, x0, y0, z0, x1, y1, z1) => { P(x0, y0, z0); g.moveTo(PX, PY); P(x1, y1, z1); g.lineTo(PX, PY); };
  const label = (g, s, txt, x, y, z, dx, dy, a) => {
    P(x, y, z); const ax = PX, ay = PY;
    g.strokeStyle = rgba(s.ink, a * 0.7); g.lineWidth = 0.8; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + dx, ay + dy); g.stroke();
    g.fillStyle = rgba(s.ink, a); g.textAlign = dx < 0 ? 'right' : 'left'; g.textBaseline = 'middle';
    g.fillText(txt, ax + dx + (dx < 0 ? -4 : 4), ay + dy);
  };

  const drawFabric = (g, s) => {
    box(g, s, -FX, -FY, FX, FY, SZ, FZ, { top: 0.045, side: 0.12, a: 0.8, lw: 1.3 });
    const z = FZ;
    // logic cells
    g.beginPath(); const q = CS * 0.2;
    for (let c = 0; c < NX; c++) { if (mType(c) !== 'l') continue; for (let r = 1; r < NY - 1; r++) { if (inHps(c, r)) continue; rect(g, -FX + c * CS + q, -FY + r * CS + q, -FX + (c + 1) * CS - q, -FY + (r + 1) * CS - q, z); } }
    g.strokeStyle = rgba(s.ink, 0.17); g.lineWidth = 0.8; g.stroke();
    // M20K and DSP columns as stripes
    g.beginPath();
    for (let c = 0; c < NX; c++) { const t = mType(c); if (t === 'l') continue; const span = t === 'm' ? 2 : 3;
      for (let r = 1; r + span <= NY - 1; r += span) { if (inHps(c, r)) continue; rect(g, -FX + c * CS + 3, -FY + r * CS + 2, -FX + (c + 1) * CS - 3, -FY + (r + span) * CS - 2, z); } }
    g.fillStyle = rgba(s.ink, 0.09); g.fill(); g.strokeStyle = rgba(s.ink, 0.46); g.lineWidth = 1; g.stroke();
    g.beginPath();
    for (let c = 0; c < NX; c++) { const t = mType(c); if (t === 'l') continue;
      if (t === 'm') { for (let r = 1; r < NY - 1; r++) if (!inHps(c, r)) { seg(g, -FX + c * CS + 6, -FY + r * CS + CS / 2, z, -FX + (c + 1) * CS - 6, -FY + r * CS + CS / 2, z); } }
      else for (let r = 1; r + 3 <= NY - 1; r += 3) { const x = cx(c), y = -FY + (r + 1.5) * CS; seg(g, x - 4, y - 5, z, x + 4, y + 5, z); seg(g, x + 4, y - 5, z, x - 4, y + 5, z); } }
    g.strokeStyle = rgba(s.ink, 0.22); g.stroke();
    // sector boundaries
    g.beginPath();
    for (const c of [9, 18]) seg(g, -FX + c * CS, -FY + CS, z, -FX + c * CS, FY - CS, z);
    seg(g, -FX, 0, z, FX, 0, z);
    g.strokeStyle = rgba(s.ink, 0.3); g.lineWidth = 1.2; g.stroke();
    // I/O banks: pad rows along back and front edge
    g.beginPath();
    for (let k = 0; k < 44; k++) { if (k % 15 === 14) continue; const x = -FX + 6 + k * 12; if (x > FX - 10) break; rect(g, x, -FY + 5, x + 6, -FY + 11, z); rect(g, x, FY - 11, x + 6, FY - 5, z); }
    g.strokeStyle = rgba(s.ink, 0.36); g.lineWidth = 0.9; g.stroke();
    // hard processor system
    const hx0 = -FX + 2, hy0 = -FY + CS * 1 + 1, hx1 = -FX + HPSW * CS - 2, hy1 = -FY + (HPSH + 1) * CS - 1, hz = FZ + 8;
    box(g, s, hx0, hy0, hx1, hy1, FZ, hz, { top: 0.1, side: 0.2, a: 0.85, lw: 1.2 });
    g.beginPath(); const cw = (hx1 - hx0 - 24) / 2, ch = 36;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) rect(g, hx0 + 8 + i * (cw + 8), hy0 + 8 + j * (ch + 8), hx0 + 8 + i * (cw + 8) + cw, hy0 + 8 + j * (ch + 8) + ch, hz);
    g.strokeStyle = rgba(s.ink, 0.7); g.lineWidth = 1; g.stroke();
    g.beginPath(); rect(g, hx0 + 8, hy1 - 22, hx1 - 8, hy1 - 8, hz); for (let k = 1; k < 8; k++) seg(g, hx0 + 8 + k * (hx1 - hx0 - 16) / 8, hy1 - 22, hz, hx0 + 8 + k * (hx1 - hx0 - 16) / 8, hy1 - 8, hz);
    g.strokeStyle = rgba(s.ink, 0.42); g.stroke();
  };

  const drawTile = (g, s, sg) => {
    const x0 = sg > 0 ? TX0 : -TX1, x1 = sg > 0 ? TX1 : -TX0;
    box(g, s, x0, -TY, x1, TY, SZ, TZ, { top: 0.05, side: 0.12, a: 0.72, lw: 1.2 });
    g.beginPath(); const a = sg > 0 ? TX0 + 36 : -TX1 + 6, b = sg > 0 ? TX1 - 6 : -TX0 - 36;
    for (const y of CH) { rect(g, a, y - 19, b, y + 19, TZ); }
    g.strokeStyle = rgba(s.ink, 0.3); g.lineWidth = 0.9; g.stroke();
    g.beginPath();
    for (const y of CH) { const o = sg > 0 ? a + 5 : b - 5 - 22; rect(g, o, y - 9, o + 22, y + 9, TZ); const o2 = sg > 0 ? a + 40 : b - 40 - 14; for (let k = 0; k < 4; k++) rect(g, o2 + k * 14 * sg, y - 5, o2 + k * 14 * sg + 8 * sg, y + 5, TZ); }
    g.strokeStyle = rgba(s.ink, 0.2); g.stroke();
    g.beginPath(); const bx = sg > 0 ? TX0 + 8 : -TX0 - 8;
    for (let y = -TY + 10; y < TY - 6; y += 10) rect(g, bx - 1.5, y, bx + 1.5, y + 3, TZ);
    g.fillStyle = rgba(s.ink, 0.3); g.fill();
  };

  return {
    draw(s) {
      const g = s.g, W = s.W, Hh = s.H, t = s.t;
      const has = s.mx > -500;
      const tiltX = has ? clamp(s.mx / W - 0.5, -0.5, 0.5) * 0.1 : 0, tiltY = has ? clamp(s.my / Hh - 0.5, -0.5, 0.5) * 0.05 : 0;
      const yaw = 0.30 + 0.07 * Math.sin(t * 0.11) + tiltX, el = 0.82 + 0.035 * Math.sin(t * 0.083 + 1) + tiltY;
      cam.cy = Math.cos(yaw); cam.sy = Math.sin(yaw); cam.se = Math.sin(el); cam.ce = Math.cos(el);
      const ex = 2 * (SX * cam.cy + SY * cam.sy), ey = 2 * (SX * cam.sy + SY * cam.cy) * cam.se + SZ * cam.ce + 24;
      cam.sc = Math.min(W * (W < 600 ? 1.5 : 0.93) / ex, Hh * 0.95 / ey) * (1 + 0.012 * Math.sin(t * 0.13));
      cam.ox = W * 0.5; cam.oy = Hh * 0.5 + (SZ * cam.ce * cam.sc) * 0.5 - Hh * 0.01;
      g.lineCap = 'round'; g.lineJoin = 'round';
      const I = (a) => rgba(s.ink, a);
      const sc = cam.sc;

      // solder balls under the substrate edge
      g.strokeStyle = I(0.34); g.lineWidth = 1; g.beginPath();
      const br = 8 * sc, bz = -9;
      for (let x = -SX + 22; x < SX - 10; x += 24) { P(x, SY - 6, bz); g.moveTo(PX + br, PY); g.ellipse(PX, PY, br, br * cam.se * 1.05, 0, 0, TAU); }
      const sxs = cam.sy > 0 ? SX - 6 : -SX + 6;
      for (let y = -SY + 22; y < SY - 10; y += 24) { P(sxs, y, bz); g.moveTo(PX + br, PY); g.ellipse(PX, PY, br, br * cam.se * 1.05, 0, 0, TAU); }
      g.stroke();

      // package substrate
      box(g, s, -SX, -SY, SX, SY, 0, SZ, { top: 0.03, side: 0.09, a: 0.6, lw: 1.2 });
      const z = SZ;
      g.beginPath(); // decoupling capacitors, via ring, pin-1 mark
      for (let x = -450; x <= 450; x += 26) { if (Math.abs(x) > 260 && Math.abs(x) < 340) { } rect(g, x, -262, x + 12, -254, z); rect(g, x, 254, x + 12, 262, z); rect(g, x, -280, x + 12, -272, z); rect(g, x, 272, x + 12, 280, z); }
      g.strokeStyle = I(0.26); g.lineWidth = 0.9; g.stroke();
      g.beginPath();
      for (let x = -SX + 14; x < SX - 10; x += 18) { rect(g, x, -SY + 12, x + 3, -SY + 15, z); rect(g, x, SY - 15, x + 3, SY - 12, z); }
      for (let y = -SY + 14; y < SY - 10; y += 18) { rect(g, -SX + 12, y, -SX + 15, y + 3, z); rect(g, SX - 15, y, SX - 12, y + 3, z); }
      g.fillStyle = I(0.24); g.fill();
      P(-SX + 28, -SY + 28, z); g.beginPath(); g.moveTo(PX, PY); P(-SX + 52, -SY + 28, z); g.lineTo(PX, PY); P(-SX + 28, -SY + 52, z); g.lineTo(PX, PY); g.closePath(); g.fillStyle = I(0.4); g.fill();

      // EMIB bridges (silicon bridges embedded in the substrate)
      for (const sg of [-1, 1]) for (const b of BY) {
        const xa = sg > 0 ? FX - 14 : -TX0 - 12, xb = sg > 0 ? TX0 + 12 : -FX + 14;
        const fa = rgba(s.ink, 0.12);
        path(g, [[xa, b - 22, z + 2], [xb, b - 22, z + 2], [xb, b + 22, z + 2], [xa, b + 22, z + 2]]);
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over';
        g.fillStyle = fa; g.fill(); g.strokeStyle = I(0.7); g.lineWidth = 1.1; g.stroke();
        g.beginPath(); for (const w of [-12, -4, 4, 12]) seg(g, xa, b + w, z + 2, xb, b + w, z + 2); g.strokeStyle = I(0.22); g.lineWidth = 0.8; g.stroke();
      }

      // dies, back to front
      const dep = (x) => x * cam.sy;
      const order = [{ d: dep(-400), f: () => drawTile(g, s, -1) }, { d: dep(400), f: () => drawTile(g, s, 1) }, { d: 0, f: () => drawFabric(g, s) }].sort((p, q) => p.d - q.d);
      for (const o of order) o.f();

      // wires
      g.lineWidth = 0.9;
      g.strokeStyle = I(0.12); for (const r of routes) trace(g, r, 0, r.total);
      // register dots (HyperFlex-style hops)
      const ds = Math.max(2, 2.6 * sc);
      g.fillStyle = I(0.3);
      for (const r of routes) for (const d of r.dots) { P(d[0], d[1], d[2]); g.fillRect(PX - ds / 2, PY - ds / 2, ds, ds); }

      // signals
      const T = s.still ? 14 : t;
      g.lineCap = 'round';
      for (const r of routes) for (let c = 0; c < r.copies; c++) {
        const head = (T * r.v + r.off + c * r.C * 0.5) % r.C - r.len * 0.5;
        if (head < 0 || head - r.len > r.total) continue;
        const hh = hopD(r, Math.min(head, r.total)), tt = hopD(r, Math.max(0, head - r.len));
        const lw = Math.max(1, sc * 1.1);
        g.strokeStyle = I(0.28); g.lineWidth = lw; trace(g, r, Math.max(0, tt - r.len * 1.4), hh);
        g.strokeStyle = rgba(s.accent, 0.6); g.lineWidth = lw * 1.8; trace(g, r, tt, hh);
        g.strokeStyle = rgba(s.accent, 1); g.lineWidth = lw * 2.8; trace(g, r, Math.max(tt, hh - r.len * 0.35), hh);
        // lit registers
        g.fillStyle = rgba(s.accent, 0.95);
        const i0 = Math.max(0, Math.ceil((tt - r.h0) / r.hop - 0.01)), i1 = Math.min(r.n, Math.floor((hh - r.h0) / r.hop + 0.01));
        for (let i = i0; i <= i1; i++) { const d = r.dots[i]; P(d[0], d[1], d[2]); g.fillRect(PX - ds, PY - ds, ds * 2, ds * 2); }
      }

      // labels
      if (W > 700) {
        g.font = `9px ${MONO}`;
        label(g, s, 'TRANSCEIVER TILE', 405, -TY, TZ, 22, -26, 0.5);
        label(g, s, 'EMIB', -300, BY[0], SZ + 2, -20, -30, 0.5);
        label(g, s, 'HPS', -FX + 40, -FY + 30, FZ + 8, -26, -34, 0.55);
        label(g, s, 'M20K', cx(21), -FY + CS, FZ, 20, -36, 0.5);
        label(g, s, 'DSP', cx(7), -FY + CS, FZ, 4, -40, 0.42);
      }

      // calm the title corner
      g.save(); g.globalCompositeOperation = 'destination-out'; g.translate(0, Hh); g.scale(W * 0.5, Hh * 0.56);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, 'rgba(0,0,0,0.8)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, -1, 1.2, 1.2); g.restore();
    },
  };
}
