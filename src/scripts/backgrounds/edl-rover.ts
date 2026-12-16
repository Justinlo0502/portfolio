// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const MONO = '10px "Martian Mono", ui-monospace, monospace';
const hash = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export default function scene() {
  let X = 0, wheel = 0, speed = 0, inited = false, emit = 0, spawn = 0.6, dustT = 0, pitch = 0, bob = 0;
  const rings = [], packets = [], dust = [], flashes = [];
  const nz = noise1(77);

  return {
    down(s, x, y) { if (rings.length < 14) rings.push({ xw: X + (s._ax || x), y: s._ay || y, age: 0 }); spawn = Math.min(spawn, 0.05); },
    draw(s) {
      const { g, W, H: Hh, t } = s;
      const dt = s.still ? 0 : Math.min(s.dt, 0.05);
      const wide = W >= 600, base = Math.min(W, 1400);
      const L = wide ? clamp(base * 0.27, 200, 380) : W * 0.46;
      const rx = W * (wide ? 0.6 : 0.46);
      const gy = Hh * (wide ? 0.74 : 0.7);
      const S = Math.max(W * 0.95, 640), off = 0.55 * S;
      const A = Hh * (wide ? 0.013 : 0.007);
      const ground = (xs) => { const xw = X + xs; return gy + A * (0.6 * Math.sin(xw * 0.0061) + 0.4 * Math.sin(xw * 0.0173 + 1.3)); };
      const calm = (x, y) => 1 - 0.7 * smooth(clamp(1 - x / (W * 0.42), 0, 1)) * smooth(clamp((y - Hh * 0.62) / (Hh * 0.2), 0, 1));

      if (!inited) {
        inited = true;
        // still frame: tower just ahead of the rover, a packet mid-flight, rings out
        const kk = 1; X = off + kk * S - (rx + W * 0.27);
        if (s.still) {
          for (let q = 0; q < 4; q++) rings.push({ xw: X + rx - 0.33 * L - q * 0.12 * L, y: gy - 0.85 * L, age: 0.5 + q * 0.55 });
          packets.push({ k: kk, age: 0.95 });
        }
      }
      if (!s.still) {
        const target = (wide ? 78 : 56) * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.23 + 1))) * (0.7 + 0.3 * smooth(clamp(Math.sin(t * 0.11) * 3 + 1, 0, 1)));
        speed += (target - speed) * Math.min(1, dt * 1.5);
        X += speed * dt; wheel += speed * dt / (0.125 * L);
      }

      // ---------- world ----------
      g.lineCap = 'round'; g.lineJoin = 'round';
      // far hills
      g.lineWidth = 1;
      for (let layer = 0; layer < 2; layer++) {
        const f = 0.08 + layer * 0.14, hb = gy - Hh * (0.1 + layer * 0.02), amp = Hh * (0.07 - layer * 0.025);
        g.strokeStyle = rgba(s.ink, 0.13 + layer * 0.05); g.beginPath();
        for (let x = -4; x <= W + 4; x += 6) { const xw = (X + x) * f; const y = hb - amp * (0.5 + 0.5 * Math.sin(xw * 0.011 + layer * 2) * 0.6 + 0.3 * Math.sin(xw * 0.029 + 4 * layer) * 0.5); x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
        g.stroke();
      }
      // skyline: low blocks with a few lit windows, parallax 0.3
      { const f = 0.32, cw = 62, i0 = Math.floor((X * f - 40) / cw), i1 = Math.ceil((X * f + W + 40) / cw);
        for (let i = i0; i <= i1; i++) {
          const h = 0.03 + 0.17 * Math.pow(hash(i), 1.7), w = cw * (0.6 + 0.35 * hash(i + 9)), x = i * cw - X * f + (cw - w) / 2, y0 = gy - Hh * 0.012, y1 = y0 - Hh * h;
          if (hash(i + 40) < 0.28) continue;
          const a = 0.17 * calm(x, y0);
          g.strokeStyle = rgba(s.ink, a); g.lineWidth = 1; g.strokeRect(x, y1, w, y0 - y1);
          g.fillStyle = rgba(s.ink, a * 1.4);
          for (let wy = y1 + 7; wy < y0 - 5; wy += 9) for (let wx = x + 6; wx < x + w - 5; wx += 9) if (hash(i * 31 + wx * 0.1 + wy) < 0.22) g.fillRect(wx, wy, 2.4, 3);
        } }
      // power poles with sagging wire, parallax 0.62
      { const f = 0.62, sp = 300, i0 = Math.floor((X * f - 40) / sp), i1 = Math.ceil((X * f + W + 40) / sp), ph = Hh * 0.2;
        let prev = null;
        for (let i = i0; i <= i1; i++) {
          const x = i * sp - X * f, yb = gy - Hh * 0.01;
          g.strokeStyle = rgba(s.ink, 0.22 * calm(x, yb)); g.lineWidth = 1.1;
          g.beginPath(); g.moveTo(x, yb); g.lineTo(x, yb - ph); g.moveTo(x - 9, yb - ph + 6); g.lineTo(x + 9, yb - ph + 6); g.moveTo(x - 6, yb - ph + 14); g.lineTo(x + 6, yb - ph + 14); g.stroke();
          if (prev) for (const dy of [6, 14]) { g.beginPath(); for (let q = 0; q <= 14; q++) { const u = q / 14, xx = lerp(prev, x, u); const yy = yb - ph + dy + 18 * Math.sin(u * Math.PI); q ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); }
          prev = x;
        } }

      // cell tower (parallax 1, stands behind the road)
      const TH = clamp(Hh * (wide ? 0.52 : 0.4), 160, 340), TW = TH * 0.15;
      const kN = Math.round((X + rx - off) / S);
      const towerAt = (k) => { const x = off + k * S - X; return { x, y: ground(x) - Hh * 0.012, top: ground(x) - Hh * 0.012 - TH }; };
      for (let k = kN - 2; k <= kN + 2; k++) {
        const T = towerAt(k); if (T.x < -80 || T.x > W + 80) continue;
        const a = 0.5 * calm(T.x, T.y);
        g.strokeStyle = rgba(s.ink, a); g.lineWidth = 1.3;
        const lw = (y) => lerp(TW * 0.34, TW, (y - T.top) / TH);
        g.beginPath(); g.moveTo(T.x - lw(T.top), T.top); g.lineTo(T.x - TW, T.y); g.moveTo(T.x + lw(T.top), T.top); g.lineTo(T.x + TW, T.y); g.stroke();
        g.lineWidth = 0.9; g.beginPath();
        const n = 9;
        for (let q = 0; q < n; q++) { const y0 = T.top + (q / n) * TH, y1 = T.top + ((q + 1) / n) * TH; const w0 = lw(y0), w1 = lw(y1); g.moveTo(T.x - w0, y0); g.lineTo(T.x + w1, y1); g.moveTo(T.x + w0, y0); g.lineTo(T.x - w1, y1); g.moveTo(T.x - w1, y1); g.lineTo(T.x + w1, y1); }
        g.stroke();
        // platform, three panels, dish
        g.lineWidth = 1.2; g.beginPath(); g.moveTo(T.x - TW * 0.9, T.top); g.lineTo(T.x + TW * 0.9, T.top); g.stroke();
        for (const dx of [-0.7, 0, 0.7]) g.strokeRect(T.x + dx * TW - 2, T.top - TH * 0.1, 4, TH * 0.1);
        g.beginPath(); g.moveTo(T.x, T.top - TH * 0.1); g.lineTo(T.x, T.top - TH * 0.16); g.stroke();
        g.beginPath(); g.arc(T.x + TW * 0.5, T.top + TH * 0.12, TW * 0.34, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
      }

      // road
      const lines = [[0, 0.62, 1.3], [0.045, 0.26, 0.9], [0.1, 0.18, 0.8], [0.17, 0.12, 0.8]];
      for (const [dy, al, lw] of lines) {
        const yoff = dy * Hh;
        for (let x = -6; x < W + 6; x += 8) {
          const y0 = ground(x) + yoff, y1 = ground(x + 8) + yoff;
          g.strokeStyle = rgba(s.ink, al * calm(x, y0)); g.lineWidth = lw; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 8, y1); g.stroke();
        }
      }
      // lane dashes, gravel ticks
      g.lineWidth = 1.2;
      { const ds = 64, i0 = Math.floor(X / ds); for (let i = i0; i <= i0 + W / ds + 2; i++) { const x0 = i * ds - X, x1 = x0 + 30, yo = 0.072 * Hh; g.strokeStyle = rgba(s.ink, 0.3 * calm(x0, gy + yo)); g.beginPath(); g.moveTo(x0, ground(x0) + yo); g.lineTo(x1, ground(x1) + yo); g.stroke(); } }
      g.lineWidth = 1;
      { const gs = 23, i0 = Math.floor(X / gs); for (let i = i0; i <= i0 + W / gs + 2; i++) { const h1 = hash(i), h2 = hash(i + 5); const x = i * gs - X + h1 * 14, y = ground(x) + Hh * (0.02 + 0.16 * h2) + 5; g.strokeStyle = rgba(s.ink, 0.16 * calm(x, y)); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 + 3 * h1, y); g.stroke(); } }

      // ---------- rover pose ----------
      const gF = ground(rx + 0.3 * L), gR = ground(rx - 0.3 * L);
      const tp = Math.atan2(gF - gR, 0.6 * L);
      pitch = s.still ? tp : pitch + (tp - pitch) * Math.min(1, dt * 10);
      const jit = s.still ? 0 : (nz(t * 6) - 0.5) * 0.004 * L * clamp(speed / 70, 0, 1.2);
      const oy = (gF + gR) / 2 + jit, cs = Math.cos(pitch), sn = Math.sin(pitch);
      const P = (lx, ly) => ({ x: rx + (lx * cs - ly * sn) * L, y: oy + (lx * sn + ly * cs) * L });
      const mastX = -0.33, tipY = -0.86;
      const ant = P(mastX, tipY); s._ax = ant.x; s._ay = ant.y;

      // dust behind rear wheel
      if (!s.still) {
        dustT -= dt * clamp(speed / 60, 0.3, 1.5);
        if (dustT < 0 && speed > 20) { dustT = 0.1; const p = P(-0.46, -0.03); dust.push({ xw: X + p.x, y: p.y, age: 0, r: 1 + hash(t) * 2 }); if (dust.length > 14) dust.shift(); }
        for (const d of dust) d.age += dt;
      }
      for (const d of dust) { const q = d.age / 1.1; if (q >= 1) continue; g.strokeStyle = rgba(s.ink, 0.28 * (1 - q)); g.lineWidth = 1; g.beginPath(); g.arc(d.xw - X, d.y - q * 12, d.r + q * 7, 0, TAU); g.stroke(); }

      // RF wavefronts (centres fixed in the world)
      if (!s.still) {
        emit -= dt; if (emit < 0) { emit = 0.75; rings.push({ xw: X + ant.x, y: ant.y, age: 0 }); }
        for (const r of rings) r.age += dt;
        while (rings.length && rings[0].age > 3) rings.shift();
      }
      const Rmax = base * 0.34 * (wide ? 1 : 1.5);
      for (const r of rings) {
        const q = clamp(r.age / 3, 0, 1), rad = 6 + Rmax * (1 - Math.pow(1 - q, 2));
        const cx = r.xw - X, spread = 0.42 + 0.5 * (1 - q);
        g.strokeStyle = rgba(s.accent, 0.62 * Math.pow(1 - q, 1.3) * smooth(clamp(r.age / 0.2, 0, 1)) * calm(cx, r.y)); g.lineWidth = 1.3;
        g.beginPath(); g.arc(cx, r.y, rad, -Math.PI * (0.5 + spread), -Math.PI * (0.5 - spread)); g.stroke();
      }

      // ---------- rover ----------
      g.save(); g.translate(rx, oy); g.rotate(pitch); g.scale(L, L);
      const px = 1 / L; // one screen pixel in rover units
      const R = 0.125, WX = [-0.3, 0.3], WY = -R;
      const wheelDraw = (cx, cy, al, erase) => {
        g.beginPath(); g.arc(cx, cy, R, 0, TAU);
        if (erase) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(); g.restore(); }
        g.strokeStyle = rgba(s.ink, al); g.lineWidth = 1.5 * px; g.stroke();
        g.lineWidth = 1 * px; g.beginPath(); g.arc(cx, cy, R * 0.66, 0, TAU); g.stroke();
        g.beginPath();
        for (let q = 0; q < 16; q++) { const a = wheel + (q / 16) * TAU; g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a + 0.12) * R * 0.86, cy + Math.sin(a + 0.12) * R * 0.86); }
        for (let q = 0; q < 5; q++) { const a = wheel * 1 + (q / 5) * TAU; g.moveTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2); g.lineTo(cx + Math.cos(a) * R * 0.66, cy + Math.sin(a) * R * 0.66); }
        g.stroke();
        g.beginPath(); g.arc(cx, cy, R * 0.2, 0, TAU); g.stroke();
      };
      // far-side wheels
      for (const wx of WX) wheelDraw(wx + 0.05, WY - 0.045, 0.28, false);
      // body shell
      const arch = (cx) => { g.arc(cx, WY, 0.158, -0.228, -Math.PI + 0.228, true); };
      const body = () => {
        g.beginPath(); g.moveTo(-0.47, -0.16); g.lineTo(-0.47, -0.45); g.lineTo(-0.44, -0.49); g.lineTo(0.39, -0.49); g.lineTo(0.47, -0.38); g.lineTo(0.47, -0.16);
        g.lineTo(0.453, -0.16); arch(0.3); g.lineTo(0.148, -0.16); g.lineTo(-0.148, -0.16); arch(-0.3); g.lineTo(-0.453, -0.16); g.closePath();
      };
      body(); g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(); g.restore();
      g.save(); body(); g.clip();
      g.strokeStyle = rgba(s.ink, 0.28); g.lineWidth = 0.8 * px; g.beginPath();
      for (let h = -0.7; h < 0.7; h += 0.03) { g.moveTo(h, -0.1); g.lineTo(h + 0.4, -0.55); }
      g.stroke(); g.restore();
      // cutaway window
      const win = () => { g.beginPath(); g.roundRect(-0.42, -0.455, 0.84, 0.24, 0.012); };
      win(); g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(); g.restore();
      g.setLineDash([3 * px, 3 * px]); g.strokeStyle = rgba(s.ink, 0.5); g.lineWidth = 1 * px; win(); g.stroke(); g.setLineDash([]);
      // body outline
      g.strokeStyle = rgba(s.ink, 0.85); g.lineWidth = 1.6 * px; body(); g.stroke();
      // internals: battery (rear), front electronics
      g.strokeStyle = rgba(s.ink, 0.6); g.lineWidth = 1.1 * px;
      g.strokeRect(-0.4, -0.435, 0.24, 0.17);
      g.beginPath(); for (let q = 1; q < 5; q++) { g.moveTo(-0.4 + q * 0.048, -0.435); g.lineTo(-0.4 + q * 0.048, -0.265); } g.stroke();
      g.strokeRect(0.19, -0.44, 0.2, 0.15); g.beginPath(); g.moveTo(0.19, -0.37); g.lineTo(0.39, -0.37); g.moveTo(0.22, -0.44); g.lineTo(0.22, -0.4); g.moveTo(0.26, -0.44); g.lineTo(0.26, -0.4); g.stroke();
      // wires to hub motors
      g.strokeStyle = rgba(s.ink, 0.38); g.setLineDash([2 * px, 3 * px]); g.beginPath();
      g.moveTo(-0.11, -0.22); g.lineTo(-0.2, -0.17); g.lineTo(-0.3, -0.125); g.moveTo(0.13, -0.22); g.lineTo(0.2, -0.17); g.lineTo(0.3, -0.125);
      g.moveTo(-0.17, -0.3); g.lineTo(-0.11, -0.3); g.stroke(); g.setLineDash([]);
      // VCU box (accent)
      g.fillStyle = rgba(s.accent, 0.16); g.fillRect(-0.11, -0.33, 0.24, 0.115);
      g.strokeStyle = rgba(s.accent, 0.95); g.lineWidth = 1.6 * px; g.strokeRect(-0.11, -0.33, 0.24, 0.115);
      g.lineWidth = 1 * px; g.beginPath();
      for (let q = 0; q < 8; q++) { g.moveTo(-0.095 + q * 0.03, -0.215); g.lineTo(-0.095 + q * 0.03, -0.2); }
      g.stroke();
      g.strokeStyle = rgba(s.accent, 0.5); g.beginPath(); g.moveTo(-0.09, -0.305); g.lineTo(-0.02, -0.305); g.lineTo(0, -0.28); g.lineTo(0.1, -0.28); g.moveTo(-0.09, -0.27); g.lineTo(0.03, -0.27); g.stroke();
      // cellular module stacked on the VCU
      g.fillStyle = rgba(s.accent, 0.92); g.fillRect(-0.075, -0.4, 0.15, 0.062);
      g.strokeStyle = rgba(s.accent, 1); g.lineWidth = 1 * px; g.beginPath(); for (let q = 0; q < 4; q++) { g.moveTo(-0.055 + q * 0.04, -0.338); g.lineTo(-0.055 + q * 0.04, -0.328); } g.stroke();
      // coax: module to mast
      g.strokeStyle = rgba(s.accent, 0.9); g.lineWidth = 1.4 * px; g.beginPath(); g.moveTo(-0.06, -0.4); g.lineTo(-0.06, -0.435); g.lineTo(mastX, -0.435); g.lineTo(mastX, -0.49); g.stroke();
      // hub motors
      for (const wx of WX) { g.fillStyle = rgba(s.ink, 0.25); g.beginPath(); g.arc(wx, WY, R * 0.2, 0, TAU); g.fill(); }
      // deck plate, rail, mast, antenna
      g.strokeStyle = rgba(s.ink, 0.85); g.lineWidth = 1.6 * px;
      g.beginPath(); g.moveTo(-0.5, -0.5); g.lineTo(0.42, -0.5); g.lineTo(0.42, -0.512); g.lineTo(-0.5, -0.512); g.closePath(); g.stroke();
      g.fillStyle = rgba(s.ink, 0.85); for (const bx of [-0.44, 0.36]) { g.beginPath(); g.arc(bx, -0.506, 0.005, 0, TAU); g.fill(); }
      g.lineWidth = 1.5 * px; g.beginPath(); g.moveTo(mastX - 0.012, -0.512); g.lineTo(mastX - 0.008, -0.72); g.moveTo(mastX + 0.012, -0.512); g.lineTo(mastX + 0.008, -0.72); g.stroke();
      g.strokeRect(mastX - 0.02, -0.745, 0.04, 0.025);
      g.lineWidth = 2.4 * px; g.strokeStyle = rgba(s.ink, 0.9); g.beginPath(); g.moveTo(mastX, -0.745); g.lineTo(mastX, -0.84); g.stroke();
      g.fillStyle = rgba(s.accent, 1); g.beginPath(); g.arc(mastX, -0.86, 0.017, 0, TAU); g.fill();
      // front sensor bar and tow hook
      g.strokeStyle = rgba(s.ink, 0.7); g.lineWidth = 1.2 * px; g.beginPath(); g.moveTo(0.47, -0.3); g.lineTo(0.51, -0.3); g.lineTo(0.51, -0.22); g.lineTo(0.47, -0.22); g.stroke();
      // near wheels (chunky tyres) over the shell
      for (const wx of WX) wheelDraw(wx, WY, 0.9, true);
      g.restore();

      // labels with leaders
      g.font = MONO; g.textAlign = 'left';
      const lab = (ax, ay, bx, by, txt, al) => {
        const a = P(ax, ay), b = P(bx, by);
        g.strokeStyle = rgba(s.ink, al * 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x + 6, b.y); g.stroke();
        g.fillStyle = rgba(s.ink, al); g.fillText(txt, b.x + 10, b.y + 3.5);
      };
      lab(0.08, -0.335, 0.22, -0.82, 'cellular module', 0.7);
      lab(0.0, -0.2, 0.05, 0.16, 'vehicle control unit', 0.7);
      g.fillStyle = rgba(s.ink, 0.45); const nm = P(-0.46, 0.17); g.fillText('WALL-E 1A', nm.x, nm.y);

      // ---------- packets: module -> antenna -> tower -> up and away ----------
      if (!s.still) { spawn -= dt; if (spawn < 0) { spawn = 1.6; packets.push({ k: kN, age: 0 }); } for (const p of packets) p.age += dt; }
      const arcPt = (a, b, lift, u) => { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, Ln = Math.hypot(dx, dy) || 1, cx = mx - (dy / Ln) * lift, cy = my + (dx / Ln) * lift; return { x: (1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * cx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * cy + u * u * b.y }; };
      const D0 = 0.35, D1 = 1.0, D2 = 1.3, DT = D0 + D1 + D2;
      const modP = P(-0.06, -0.37);
      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        if (p.age > DT + 0.5) { packets.splice(i, 1); continue; }
        const T = towerAt(p.k), tt = { x: T.x, y: T.top - TH * 0.04 };
        const fade = 1 - clamp((p.age - DT) / 0.5, 0, 1);
        g.strokeStyle = rgba(s.accent, 0.9 * fade); g.fillStyle = rgba(s.accent, fade); g.lineWidth = 1.4;
        const q0 = clamp(p.age / D0, 0, 1), q1 = clamp((p.age - D0) / D1, 0, 1), q2 = clamp((p.age - D0 - D1) / D2, 0, 1);
        let head = lerpPt(modP, ant, q0);
        if (p.age < D0) { g.beginPath(); g.moveTo(modP.x, modP.y); g.lineTo(head.x, head.y); g.stroke(); }
        const lift = -Math.hypot(tt.x - ant.x, tt.y - ant.y) * 0.2;
        if (p.age >= D0) {
          g.setLineDash([4, 4]); g.beginPath();
          for (let q = 0; q <= 22; q++) { const c = arcPt(ant, tt, lift, (q / 22) * q1); q ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y); } g.stroke(); g.setLineDash([]);
          head = arcPt(ant, tt, lift, q1);
        }
        if (p.age >= D0 + D1) {
          const top = { x: tt.x + 30, y: -30 }, ctl = { x: tt.x - 4, y: lerp(tt.y, -30, 0.5) };
          g.setLineDash([4, 4]); g.beginPath();
          for (let q = 0; q <= 22; q++) { const u = (q / 22) * q2; const x = (1 - u) * (1 - u) * tt.x + 2 * u * (1 - u) * ctl.x + u * u * top.x, y = (1 - u) * (1 - u) * tt.y + 2 * u * (1 - u) * ctl.y + u * u * top.y; q ? g.lineTo(x, y) : g.moveTo(x, y); if (q === 22) head = { x, y }; }
          g.stroke(); g.setLineDash([]);
          if (!p.hit) { p.hit = true; flashes.push({ x: tt.x, y: tt.y, age: 0 }); }
        }
        g.fillRect(head.x - 2.8, head.y - 2.8, 5.6, 5.6);
      }
      for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; if (!s.still) f.age += dt; const q = f.age / 0.8; if (q >= 1) { flashes.splice(i, 1); continue; } g.strokeStyle = rgba(s.accent, 0.8 * (1 - q)); g.lineWidth = 1.3; g.beginPath(); g.arc(f.x - 0, f.y, 5 + q * 22, 0, TAU); g.stroke(); }
      if (s.still && flashes.length === 0 && packets[0]) { /* nothing */ }
    },
  };
  function lerpPt(a, b, u) { return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) }; }
}
