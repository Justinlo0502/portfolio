// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const MONO = '11px "Martian Mono", ui-monospace, monospace', MONO_S = '9px "Martian Mono", ui-monospace, monospace';
const NR = 360, LIFT = [0.62, 0, 0.86, 0.4, 0, 1, 0.3], DAYS = 'MTWTFSS';

export default function scene() {
  const rnd = rng(11), lat = Float32Array.from({ length: 1024 }, rnd);
  const v2 = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
    const a = (i, j) => lat[((i & 31) + 32 * (j & 31))];
    return lerp(lerp(a(ix, iy), a(ix + 1, iy), fx), lerp(a(ix, iy + 1), a(ix + 1, iy + 1), fx), fy);
  };
  const raw = (x, y, sc) => (v2(x * sc, y * sc) * 0.55 + v2(x * sc * 2.1 + 9, y * sc * 2.1 + 4) * 0.3 + v2(x * sc * 4.3 + 3, y * sc * 4.3 + 17) * 0.15);
  const hrNoise = noise1(5);
  let key = '', oc = null, mn = 0, mx = 1, sc = 0.01, route = null, hrs = null, head = 0, hold = 0;
  const strip = (s) => {
    const narrow = s.W < 640;
    const w = narrow ? s.W - 32 : clamp(s.W * 0.34, 300, 520);
    return { narrow, x: narrow ? 16 : s.W - w - 28, y: narrow ? 14 : 22, w, hh: narrow ? 44 : 62, bh: narrow ? 30 : 40 };
  };
  const elevAt = (x, y) => 100 + 500 * clamp((raw(x, y, sc) - mn) / (mx - mn), 0, 1);

  const build = (s, dpr) => {
    const k = `${s.W}x${s.H}@${dpr}`; if (k === key) return; key = k;
    const st = strip(s), narrow = st.narrow;
    sc = 3.4 / Math.max(s.W, s.H);
    const cell = 9, cols = Math.ceil(s.W / cell) + 1, rows = Math.ceil(s.H / cell) + 1;
    const f = new Float32Array(cols * rows); mn = 9; mx = -9;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const v = raw(i * cell, j * cell, sc); f[j * cols + i] = v; if (v < mn) mn = v; if (v > mx) mx = v; }
    oc = document.createElement('canvas'); oc.width = Math.round(s.W * dpr); oc.height = Math.round(s.H * dpr);
    const o = oc.getContext('2d'); o.setTransform(dpr, 0, 0, dpr, 0, 0); o.lineCap = 'round';
    const cand = [];
    for (let e = 150; e <= 550; e += 50) {
      const lv = mn + ((e - 100) / 500) * (mx - mn), idx = e % 100 === 0;
      o.beginPath();
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
        const a = f[j * cols + i], b = f[j * cols + i + 1], c = f[(j + 1) * cols + i + 1], d = f[(j + 1) * cols + i];
        const cs = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
        if (cs === 0 || cs === 15) continue;
        const x = i * cell, y = j * cell, t = (p, q) => (lv - p) / (q - p);
        const T = [x + cell * t(a, b), y], Rr = [x + cell, y + cell * t(b, c)], B = [x + cell * t(d, c), y + cell], Lf = [x, y + cell * t(a, d)];
        const segs = { 1: [[Lf, B]], 2: [[B, Rr]], 3: [[Lf, Rr]], 4: [[T, Rr]], 5: [[T, Lf], [B, Rr]], 6: [[T, B]], 7: [[T, Lf]], 8: [[T, Lf]], 9: [[T, B]], 10: [[T, Rr], [Lf, B]], 11: [[T, Rr]], 12: [[Lf, Rr]], 13: [[B, Rr]], 14: [[Lf, B]] }[cs];
        for (const [p, q] of segs) { o.moveTo(p[0], p[1]); o.lineTo(q[0], q[1]); if (idx && (i + j) % 7 === 0) cand.push([e, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[1] - p[1], q[0] - p[0])]); }
      }
      o.strokeStyle = rgba(s.ink, idx ? 0.42 : 0.2); o.lineWidth = idx ? 1.4 : 1; o.stroke();
    }
    // calm the title zone (bottom-left) and the log strip
    o.globalCompositeOperation = 'destination-out';
    const gr = o.createRadialGradient(0, s.H, 0, 0, s.H, s.W * 0.5);
    gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = gr; o.fillRect(0, 0, s.W, s.H);
    o.fillStyle = 'rgba(0,0,0,0.7)'; o.fillRect(st.x - 8, st.y - 8, st.w + 16, st.hh + st.bh + 46);
    // labelled elevations, spaced out, knocked out of the lines
    const rr = rng(3); cand.sort(() => rr() - 0.5);
    const picked = [];
    for (const c of cand) {
      if (picked.length >= (narrow ? 4 : 7)) break;
      if (c[1] < s.W * 0.06 || c[1] > s.W * 0.94 || c[2] < s.H * 0.08 || c[2] > s.H * 0.9) continue;
      if (c[1] < s.W * 0.42 && c[2] > s.H * 0.6) continue;
      if (c[2] < st.y + st.hh + st.bh + 50 && c[1] > st.x - 20) continue;
      if (picked.some((p) => Math.hypot(p[1] - c[1], p[2] - c[2]) < (narrow ? 110 : 190))) continue;
      picked.push(c);
    }
    o.font = MONO_S; o.textAlign = 'center'; o.textBaseline = 'middle';
    for (const [e, x, y, a0] of picked) {
      let a = a0; if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
      o.save(); o.translate(x, y); o.rotate(a);
      o.globalCompositeOperation = 'destination-out'; o.fillStyle = '#000'; o.fillRect(-20, -7, 40, 14);
      o.globalCompositeOperation = 'source-over'; o.fillStyle = rgba(s.ink, 0.7); o.fillText(`${e} m`, 0, 0.5);
      o.restore();
    }

    // Route: a smooth loop through the lower-right of the map
    const top = st.y + st.hh + st.bh + 56, bot = s.H * (narrow ? 0.76 : 0.9);
    const cx = s.W * (narrow ? 0.5 : 0.6), cy = (top + bot) / 2, rx = (narrow ? s.W * 0.4 : Math.min(s.W * 0.25, 430)) / 1.22, ry = (bot - top) / 2 / 1.2;
    const pts = [], el = [];
    for (let i = 0; i < NR; i++) {
      const th = (i / NR) * TAU - 2.2;
      const x = cx + rx * Math.cos(th + 0.25 * Math.sin(2 * th)) * (1 + 0.14 * Math.cos(3 * th + 1));
      const y = cy + ry * Math.sin(th) * (1 + 0.12 * Math.sin(2 * th + 0.6));
      pts.push([x, y]); el.push(elevAt(x, y));
    }
    hrs = el.map((e, i) => 126 + 24 * smooth(clamp(i / NR * 6, 0, 1)) + 24 * ((e - 100) / 500 - 0.45) + 9 * (hrNoise(i * 0.09) - 0.5) + 6 * Math.sin(i / NR * TAU * 2));
    route = { pts, el };
  };
  const ptAt = (p) => { const f = clamp(p, 0, 0.99999) * NR, i = Math.floor(f), u = f - i, a = route.pts[i], b = route.pts[(i + 1) % NR]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; };
  const hrAt = (p) => { const f = clamp(p, 0, 0.99999) * NR, i = Math.floor(f); return lerp(hrs[i], hrs[(i + 1) % NR], f - i); };

  return {
    draw(s) {
      const { g, W, H: Hh } = s, dpr = g.getTransform().a;
      build(s, dpr);
      g.drawImage(oc, 0, 0, W, Hh);
      const havePtr = s.mx > -500, st = strip(s);
      if (s.dt === 0 && head === 0) head = 0.62;
      if (havePtr) {
        const tg = clamp((s.mx / W - 0.08) / 0.84, 0, 1);
        head = s.dt === 0 ? tg : head + (tg - head) * Math.min(1, s.dt * 10); hold = 0;
      } else if (s.dt) {
        if (head >= 1) { hold += s.dt; if (hold > 2.2) { head = 0; hold = 0; } } else head = Math.min(1, head + s.dt / 15);
      }
      const { pts, el } = route;
      // Route: faint full course, then the drawn trail
      g.setLineDash([4, 7]); g.strokeStyle = rgba(s.ink, 0.38); g.lineWidth = 1.2;
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); g.setLineDash([]);
      const nHead = Math.floor(head * NR), hp = ptAt(head);
      const trail = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= nHead; i++) g.lineTo(pts[i][0], pts[i][1]); g.lineTo(hp[0], hp[1]); };
      if (head > 0.002) {
        trail(); g.strokeStyle = rgba(s.ink, 0.35); g.lineWidth = 6.5; g.stroke();
        trail(); g.strokeStyle = rgba(s.accent, 0.95); g.lineWidth = 3; g.stroke();
      }
      // km marks
      g.font = MONO_S; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let k = 1; k <= 5; k++) { const [x, y] = ptAt(k / 6); g.fillStyle = rgba(s.ink, 0.7); g.beginPath(); g.arc(x, y, 2.5, 0, TAU); g.fill(); }
      const [sx, sy] = pts[0]; g.strokeStyle = rgba(s.ink, 0.85); g.lineWidth = 1.5; g.strokeRect(sx - 4, sy - 4, 8, 8);
      // runner
      g.fillStyle = rgba(s.accent, 1); g.strokeStyle = rgba(s.ink, 1); g.lineWidth = 2.5;
      g.beginPath(); g.arc(hp[0], hp[1], 7, 0, TAU); g.fill(); g.stroke();
      if (!s.still) { const ph = (s.t * 0.9) % 1; g.strokeStyle = rgba(s.ink, 0.5 * (1 - ph)); g.lineWidth = 1.2; g.beginPath(); g.arc(hp[0], hp[1], 9 + ph * 12, 0, TAU); g.stroke(); }
      const ei = Math.min(NR - 1, Math.floor(head * NR));
      g.font = MONO_S; g.textAlign = 'left'; g.fillStyle = rgba(s.ink, 0.85);
      g.fillText(`${Math.round(el[ei])} m`, hp[0] + 14, hp[1] - 12);

      // Training-log strip
      const hr = hrAt(head), pace = Math.round(330 - (hr - 130) * 1.2);
      g.textBaseline = 'alphabetic'; g.font = MONO; g.textAlign = 'left'; g.fillStyle = rgba(s.ink, 0.6);
      g.fillText('RUN  10.4 KM  HR', st.x, st.y + 10);
      g.textAlign = 'right'; g.fillStyle = rgba(s.ink, 0.95);
      g.fillText(`${Math.round(hr)} bpm · ${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, '0')} /km`, st.x + st.w, st.y + 10);
      const gy0 = st.y + 22, ymap = (v) => gy0 + st.hh - ((v - 118) / 62) * st.hh;
      g.strokeStyle = rgba(s.ink, 0.18); g.lineWidth = 1; g.beginPath();
      for (const v of [120, 150, 180]) { g.moveTo(st.x, ymap(v)); g.lineTo(st.x + st.w, ymap(v)); } g.stroke();
      const line = (to) => { g.beginPath(); for (let i = 0; i <= to; i++) { const x = st.x + (i / (NR - 1)) * st.w, y = ymap(hrs[i]); i ? g.lineTo(x, y) : g.moveTo(x, y); } };
      line(NR - 1); g.strokeStyle = rgba(s.ink, 0.42); g.lineWidth = 1.3; g.stroke();
      line(Math.min(NR - 1, nHead)); g.strokeStyle = rgba(s.accent, 0.95); g.lineWidth = 2; g.stroke();
      const cxh = st.x + head * st.w;
      g.strokeStyle = rgba(s.ink, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(cxh, gy0 - 2); g.lineTo(cxh, gy0 + st.hh); g.stroke();
      g.fillStyle = rgba(s.accent, 1); g.strokeStyle = rgba(s.ink, 1); g.lineWidth = 1.5; g.beginPath(); g.arc(cxh, ymap(hr), 3.5, 0, TAU); g.fill(); g.stroke();
      // lifting volume, Mon..Sun
      const by = gy0 + st.hh + 22, bw = (st.w * 0.5) / 7, bgap = bw * 0.35;
      g.font = MONO_S; g.textAlign = 'left'; g.fillStyle = rgba(s.ink, 0.6);
      g.fillText('LIFT  VOLUME / WEEK', st.x, by - 6);
      for (let i = 0; i < 7; i++) {
        const x = st.x + i * bw, h = LIFT[i] * st.bh;
        g.strokeStyle = rgba(s.ink, 0.35); g.lineWidth = 1; g.strokeRect(x, by, bw - bgap, st.bh);
        if (h > 0) { g.fillStyle = rgba(s.ink, 0.75); g.fillRect(x, by + st.bh - h, bw - bgap, h); }
        g.fillStyle = rgba(s.ink, 0.55); g.textAlign = 'center'; g.fillText(DAYS[i], x + (bw - bgap) / 2, by + st.bh + 12);
      }
      g.textAlign = 'left';
    },
  };
}
