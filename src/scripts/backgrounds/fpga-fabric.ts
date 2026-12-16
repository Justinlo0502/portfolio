// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

export default function scene() {
  const MONO = '"Martian Mono", ui-monospace, monospace';
  let L = null, off = null, offKey = '', routes = [], heat = null;

  // ---- floorplan ----
  const layout = (s) => {
    const key = s.W + 'x' + s.H;
    if (L && L.key === key) return L;
    const phone = s.W < 600;
    const ts = clamp(Math.round(Math.min(s.W, 1400) / 58), 10, 18);
    const m = ts * 1.1, pw = ts * (phone ? 2.6 : 5.2);
    const gx0 = m + pw + ts * 1.5, gx1 = s.W - m - pw - ts * 1.5, gy0 = m * 1.7;
    const cols = Math.max(6, Math.floor((gx1 - gx0) / ts)), rows = Math.max(8, Math.floor((s.H - gy0 - m * 1.7) / ts));
    const type = (c) => { const k = (c + 3) % 12; return k === 5 ? 'm' : k === 10 ? 'd' : 'l'; };
    const hc = phone ? 3 : 6, hr = phone ? 4 : 5;                  // HPS block, in cells, top-left of the fabric
    const inHps = (c, r) => c < hc && r < hr;
    const gy1 = gy0 + rows * ts;
    const th = rows * ts, tn = 6;                                    // transceiver channels per tile
    const ch = Array.from({ length: tn }, (_, i) => gy0 + Math.round((th * (0.09 + 0.82 * i / (tn - 1))) / ts) * ts);
    L = { W: s.W, H: s.H, key, phone, ts, m, pw, gx0, gx1, gy0, gy1, cols, rows, type, hc, hr, inHps, ch, lx1: m + pw, rx0: s.W - m - pw };
    heat = new Float32Array(cols * rows);
    buildRoutes(s);
    return L;
  };
  const cx = (c) => L.gx0 + c * L.ts + L.ts / 2, cy = (r) => L.gy0 + r * L.ts + L.ts / 2;

  // ---- routes: Manhattan wires that signals travel ----
  const mk = (pts, o) => {
    pts = pts.filter((q, i) => i === 0 || Math.abs(q[0] - pts[i - 1][0]) + Math.abs(q[1] - pts[i - 1][1]) > 0.5);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[cum.length - 1]; if (total < L.ts * 3) return;
    if (pts.some((p, i) => i > 0 && p[0] < 0.46 * L.W && p[1] > 0.58 * L.H)) return;
    if (o.rev) { pts = pts.slice().reverse(); const nc = cum.map((d) => total - d).reverse(); for (let i = 0; i < cum.length; i++) cum[i] = nc[i]; }
    const r = { pts, cum, total, v: o.v, len: o.len, gap: o.gap, off: o.off, copies: o.copies || 1, hop: L.ts * 2.2 };
    r.C = total + r.len * 2 + r.gap;
    r.n = Math.floor(total / r.hop);
    routes.push(r);
  };
  const buildRoutes = (s) => {
    routes = [];
    const rnd = rng(23), { ts, cols, rows, hc, hr, inHps, ch, lx1, rx0, gx0, gx1, gy0, gy1 } = L;
    const base = clamp(Math.min(s.W, 1400) * 0.3, 150, 380);
    const opt = (len) => ({ v: base * (0.6 + rnd() * 0.9), len: len * (0.35 + rnd() * 0.9), gap: base * rnd() * 1.8, off: rnd() * 6000, rev: rnd() < 0.5, copies: 1 + (rnd() < 0.4 ? 1 : 0) });
    const cell = () => { for (;;) { const c = 1 + Math.floor(rnd() * (cols - 2)), r = 1 + Math.floor(rnd() * (rows - 2)); if (!inHps(c, r)) return [c, r]; } };
    const nT = L.phone ? 5 : 9;
    // transceiver tile (left) <-> fabric, fabric <-> transceiver tile (right)
    for (const side of [-1, 1]) for (let k = 0; k < nT; k++) {
      const y = ch[Math.floor(rnd() * ch.length)] + (rnd() < 0.5 ? -2 : 2) * 1.5, [c, r] = cell();
      const xe = side < 0 ? lx1 : rx0, xs = side < 0 ? gx0 : gx1, xm = lerp(xs, cx(c), 0.15 + rnd() * 0.7);
      const o = opt(ts * 9);
      mk([[xe, y], [xs, y], [xm, y], [xm, cy(r)], [cx(c), cy(r)]], o);
    }
    // hard processor system <-> fabric
    for (let k = 0; k < (L.phone ? 3 : 5); k++) {
      const sx = gx0 + ts * (0.7 + rnd() * (hc - 1.4)), [c, r] = (() => { for (;;) { const p = cell(); if (p[1] > hr || p[0] > hc) return p; } })();
      const ym = gy0 + ts * (hr + 0.5 + Math.floor(rnd() * 3));
      mk([[sx, gy0 + (hr - 0.2) * ts], [sx, ym], [cx(c), ym], [cx(c), cy(r)]], opt(ts * 8));
    }
    // I/O banks (top and bottom) <-> fabric
    for (let k = 0; k < (L.phone ? 4 : 8); k++) {
      const top = rnd() < 0.5, c = Math.floor(rnd() * (cols - 2)) + 1; if (top && c < hc) { k--; continue; }
      const [c2, r2] = cell(), ym = top ? gy0 + ts * (1 + Math.floor(rnd() * 3)) : gy1 - ts * (1 + Math.floor(rnd() * 3));
      const yp = top ? 4 : s.H - 4;
      mk([[cx(c), yp], [cx(c), ym], [cx(c2), ym], [cx(c2), cy(r2)]], opt(ts * 8));
    }
    // fabric internal: memory <-> DSP <-> logic
    for (let k = 0; k < (L.phone ? 8 : 16); k++) {
      const a = cell(), b = cell(), xm = cx(Math.round(lerp(a[0], b[0], 0.3 + rnd() * 0.4))), ym = cy(Math.round(lerp(a[1], b[1], 0.3 + rnd() * 0.4)));
      mk(k % 2 ? [[cx(a[0]), cy(a[1])], [xm, cy(a[1])], [xm, cy(b[1])], [cx(b[0]), cy(b[1])]] : [[cx(a[0]), cy(a[1])], [cx(a[0]), ym], [cx(b[0]), ym], [cx(b[0]), cy(b[1])]], opt(ts * 7));
    }
  };
  const tmp = [0, 0];
  const at = (r, d, out) => {
    d = clamp(d, 0, r.total); let i = 1; while (i < r.cum.length - 1 && r.cum[i] < d) i++;
    const u = (d - r.cum[i - 1]) / ((r.cum[i] - r.cum[i - 1]) || 1), a = r.pts[i - 1], b = r.pts[i];
    out[0] = lerp(a[0], b[0], u); out[1] = lerp(a[1], b[1], u); return out;
  };
  const trace = (g, r, d0, d1) => {
    d0 = clamp(d0, 0, r.total); d1 = clamp(d1, 0, r.total); if (d1 - d0 < 0.5) return;
    at(r, d0, tmp); g.beginPath(); g.moveTo(tmp[0], tmp[1]);
    for (let i = 1; i < r.cum.length; i++) if (r.cum[i] > d0 && r.cum[i] < d1) g.lineTo(r.pts[i][0], r.pts[i][1]);
    at(r, d1, tmp); g.lineTo(tmp[0], tmp[1]); g.stroke();
  };
  // signals hop register to register: the head eases from one dot to the next
  const hopD = (r, d) => { const q = d / r.hop, i = Math.floor(q); return (i + smooth(clamp((q - i) * 1.8, 0, 1))) * r.hop; };

  const buildStatic = (s) => {
    const { ts, m, pw, gx0, gx1, gy0, gy1, cols, rows, type, hc, hr, inHps, ch, lx1, rx0 } = L;
    const dpr = s.g.getTransform().a || 1, key = L.key + '|' + dpr + '|' + s.ink.join();
    if (off && offKey === key) return;
    offKey = key;
    off = off || document.createElement('canvas');
    off.width = Math.round(s.W * dpr); off.height = Math.round(s.H * dpr);
    const g = off.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s.W, s.H);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const I = (a) => rgba(s.ink, a);
    const q = ts * 0.72, o = ts * 0.14;
    // logic tiles
    g.strokeStyle = I(0.17); g.lineWidth = 1; g.beginPath();
    for (let c = 0; c < cols; c++) if (type(c) === 'l') for (let r = 0; r < rows; r++) if (!inHps(c, r)) g.rect(gx0 + c * ts + o, gy0 + r * ts + o, q, q);
    g.stroke();
    // M20K and DSP columns
    for (let c = 0; c < cols; c++) {
      const t = type(c); if (t === 'l') continue;
      const span = t === 'm' ? 3 : 4, w = ts * (t === 'm' ? 0.62 : 0.7);
      for (let r0 = 0; r0 + span <= rows; r0 += span) {
        if (inHps(c, r0)) continue;
        const x = gx0 + c * ts + (ts - w) / 2, y = gy0 + r0 * ts + ts * 0.12, h = span * ts - ts * 0.24;
        g.strokeStyle = I(0.4); g.lineWidth = 1.1; g.strokeRect(x, y, w, h);
        g.strokeStyle = I(0.22); g.lineWidth = 1; g.beginPath();
        if (t === 'm') { for (let k = 1; k < 6; k++) { g.moveTo(x + w * 0.2, y + h * k / 6); g.lineTo(x + w * 0.8, y + h * k / 6); } }
        else { const cx0 = x + w / 2, cy0 = y + h / 2, d = w * 0.22; g.moveTo(cx0 - d, cy0 - d); g.lineTo(cx0 + d, cy0 + d); g.moveTo(cx0 + d, cy0 - d); g.lineTo(cx0 - d, cy0 + d); }
        g.stroke();
      }
    }
    // I/O pads along the top and bottom, grouped into banks
    g.strokeStyle = I(0.26); g.lineWidth = 1; g.beginPath();
    const pad = ts * 0.4, padY1 = 4 - 0, padY2 = s.H - 4 - pad;
    for (let x = lx1 + ts, k = 0; x < rx0 - ts; x += ts * 0.8, k++) { if (k % 14 === 13) continue; g.rect(x, padY1, pad, pad); g.rect(x, padY2, pad, pad); }
    g.stroke();
    if (s.W > 600) { g.font = `9px ${MONO}`; g.fillStyle = I(0.34); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText('I/O', lx1 + ts, padY1 + pad + 12); }
    // hard processor system: four cores, shared cache, interconnect strip
    {
      const x0 = gx0 + 3, y0 = gy0 + 3, w = hc * ts - 6, h = hr * ts - 6;
      g.strokeStyle = I(0.62); g.lineWidth = 1.3; g.strokeRect(x0, y0, w, h);
      const cw = (w - ts * 0.9) / 2, chh = (h - ts * 1.9) / 2;
      g.strokeStyle = I(0.34); g.lineWidth = 1;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const bx = x0 + ts * 0.3 + i * (cw + ts * 0.3), by = y0 + ts * 0.3 + j * (chh + ts * 0.3);
        g.strokeRect(bx, by, cw, chh); g.beginPath(); g.moveTo(bx + cw * 0.25, by + chh * 0.5); g.lineTo(bx + cw * 0.75, by + chh * 0.5); g.moveTo(bx + cw * 0.5, by + chh * 0.25); g.lineTo(bx + cw * 0.5, by + chh * 0.75); g.stroke();
      }
      const sy = y0 + h - ts * 0.9; g.strokeRect(x0 + ts * 0.3, sy, w - ts * 0.6, ts * 0.6);
      g.beginPath(); for (let k = 1; k < 8; k++) { const x = x0 + ts * 0.3 + (w - ts * 0.6) * k / 8; g.moveTo(x, sy); g.lineTo(x, sy + ts * 0.6); } g.stroke();
      if (s.W > 600) { g.font = `9px ${MONO}`; g.fillStyle = I(0.5); g.textAlign = 'left'; g.fillText('HPS', x0 + w + 6, y0 + 9); }
    }
    // transceiver tiles on both edges, each with channel blocks
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? m : rx0, y0 = gy0 - ts * 0.4, h = gy1 - gy0 + ts * 0.8;
      g.strokeStyle = I(0.6); g.lineWidth = 1.3; g.strokeRect(x0, y0, pw, h);
      g.strokeStyle = I(0.3); g.lineWidth = 1;
      for (const y of ch) {
        const bh = ts * 1.5, bw = pw * 0.62, bx = x0 + pw * (side < 0 ? 0.08 : 0.3);
        g.strokeRect(bx, y - bh / 2, bw, bh);
        g.strokeRect(bx + 3, y - bh / 2 + 3, bw * 0.32, bh - 6);
        for (let k = 0; k < 3; k++) g.strokeRect(bx + bw * 0.5 + k * bw * 0.15, y - 3, bw * 0.09, 6);
      }
      // bridge into the fabric: short silicon strip on the die edge
      g.strokeStyle = I(0.5); g.beginPath(); const ex = side < 0 ? m + pw : rx0; for (const y of ch) { g.moveTo(ex, y - 1.5); g.lineTo(side < 0 ? gx0 : gx1, y - 1.5); g.moveTo(ex, y + 1.5); g.lineTo(side < 0 ? gx0 : gx1, y + 1.5); } g.stroke();
      if (s.W > 600) { g.save(); g.translate(x0 + pw * (side < 0 ? 0.9 : 0.1) + 3, y0 + h * 0.5); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.font = `9px ${MONO}`; g.fillStyle = I(0.4); g.fillText('TRANSCEIVER TILE', 0, 0); g.restore(); }
    }
    // calm the title corner
    g.save(); g.globalCompositeOperation = 'destination-out'; g.translate(0, s.H); g.scale(s.W * 0.5, s.H * 0.52);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, 'rgba(0,0,0,0.7)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, -1, 1.2, 1.2); g.restore();
  };

  return {
    draw(s) {
      const g = s.g, l = layout(s); buildStatic(s);
      const { ts, gx0, gy0, cols, rows, type, inHps } = l;
      g.drawImage(off, 0, 0, s.W, s.H);
      const T = s.still ? 11 : s.t;

      // faint hover: logic cells under the pointer fill in lightly
      if (s.mx > -500) {
        const R = ts * 5, q = ts * 0.72, o = ts * 0.14, dec = Math.exp(-s.dt * 2);
        const c0 = Math.max(0, Math.floor((s.mx - R - gx0) / ts)), c1 = Math.min(cols - 1, Math.ceil((s.mx + R - gx0) / ts));
        const r0 = Math.max(0, Math.floor((s.my - R - gy0) / ts)), r1 = Math.min(rows - 1, Math.ceil((s.my + R - gy0) / ts));
        for (let c = c0; c <= c1; c++) { if (type(c) !== 'l') continue; for (let r = r0; r <= r1; r++) { if (inHps(c, r)) continue;
          const d = Math.hypot(gx0 + (c + 0.5) * ts - s.mx, gy0 + (r + 0.5) * ts - s.my), i = c * rows + r;
          heat[i] = Math.max(heat[i], clamp(1 - d / R, 0, 1));
        } }
      }
      if (heat) { const q = ts * 0.72, o = ts * 0.14, dec = s.still ? 1 : Math.exp(-s.dt * 2);
        for (let c = 0; c < cols; c++) { if (type(c) !== 'l') continue; for (let r = 0; r < rows; r++) { const i = c * rows + r, h = heat[i]; if (h < 0.02) { heat[i] = 0; continue; }
          heat[i] = h * dec; g.fillStyle = rgba(s.ink, h * 0.14); g.fillRect(gx0 + c * ts + o, gy0 + r * ts + o, q, q); } } }

      // wires, then register dots
      g.lineCap = 'round'; g.lineWidth = 1;
      g.strokeStyle = rgba(s.ink, 0.1); for (const r of routes) trace(g, r, 0, r.total);
      const ds = 2; g.fillStyle = rgba(s.ink, 0.3);
      for (const r of routes) for (let i = 1; i <= r.n; i++) { at(r, i * r.hop, tmp); g.fillRect(tmp[0] - ds / 2, tmp[1] - ds / 2, ds, ds); }

      // signals
      for (const r of routes) for (let c = 0; c < r.copies; c++) {
        const head = (T * r.v + r.off + c * r.C * 0.5) % r.C - r.len * 0.4;
        if (head < 0 || head - r.len > r.total) continue;
        const hh = hopD(r, Math.min(head, r.total)), tt = hopD(r, Math.max(0, head - r.len));
        g.strokeStyle = rgba(s.ink, 0.22); g.lineWidth = 1; trace(g, r, Math.max(0, tt - r.len), hh);
        g.strokeStyle = rgba(s.accent, 0.5); g.lineWidth = 1.5; trace(g, r, tt, hh);
        g.strokeStyle = rgba(s.accent, 1); g.lineWidth = 2.4; trace(g, r, Math.max(tt, hh - r.len * 0.35), hh);
        g.fillStyle = rgba(s.accent, 0.95);
        const i0 = Math.max(1, Math.ceil(tt / r.hop - 0.01)), i1 = Math.min(r.n, Math.floor(hh / r.hop + 0.01));
        for (let i = i0; i <= i1; i++) { at(r, i * r.hop, tmp); g.fillRect(tmp[0] - ds, tmp[1] - ds, ds * 2, ds * 2); }
      }
    },
  };
}
