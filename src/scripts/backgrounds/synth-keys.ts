// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const MONO = '11px "Martian Mono", ui-monospace, monospace';
const WHITE = [0, 2, 4, 5, 7, 9, 11], BLACK = [1, 3, 6, 8, 10];
const LEFT_OF = { 1: 0, 3: 1, 6: 3, 8: 4, 10: 5 };
const STEP = 0.3, LOOP = 32 * STEP, FALL = 2.4;
// [semitone, start step, length in steps]: a short looped tune with a closing chord.
const TUNE = [[0,0,1.6],[4,2,1.6],[7,4,1.6],[4,6,1.6],[9,8,1.6],[7,10,1.6],[4,12,1.6],[2,14,1.6],
  [5,16,1.6],[9,18,1.6],[10,20,1.6],[7,22,1.6],[4,24,1.6],[2,26,1.6],[0,28,3.4],[4,28,3.4],[7,28,3.4],[1,30,0.9]];
const TYPES = ['SQUARE', 'SAW', 'TRIANGLE', 'SINE'];
const frac = (v) => v - Math.floor(v);
const WAVE = [
  (p) => (frac(p) < 0.5 ? 1 : -1),
  (p) => 2 * frac(p) - 1,
  (p) => 4 * Math.abs(frac(p) - 0.5) - 1,
  (p) => Math.sin(TAU * p),
];

export default function scene() {
  const press = new Float32Array(12), man = new Float32Array(12), env = new Float32Array(12);
  const keys = Array.from({ length: 12 }, () => ({ x: 0, w: 0, h: 0, black: false, cx: 0 }));
  let bendS = 0, hover = -1;
  const L = { x0: 0, yK: 0, ww: 0, wh: 0, top: 0, dx: 0, dy: 0, R: 0 };

  const layout = (s) => {
    const narrow = s.W < 640;
    const kbW = narrow ? clamp(s.W * 0.74, 230, 300) : clamp(Math.min(s.W, 1400) * 0.42, 300, 560);
    L.ww = kbW / 7; L.wh = Math.min(L.ww * (narrow ? 3 : 3.3), s.H * 0.34);
    L.x0 = s.W - kbW - (narrow ? 14 : s.W * 0.04);
    const bottom = narrow ? s.H * 0.7 : s.H - 28;
    L.yK = bottom - L.wh; L.top = narrow ? s.H * 0.05 : s.H * 0.06;
    L.R = narrow ? 22 : clamp(s.W * 0.028, 30, 42);
    L.dx = narrow ? 72 : L.x0 - L.R - 40; L.dy = narrow ? 50 : L.yK + L.R * 0.2;
    for (let i = 0; i < 7; i++) { const k = keys[WHITE[i]]; k.black = false; k.x = L.x0 + i * L.ww; k.w = L.ww; k.h = L.wh; k.cx = k.x + L.ww / 2; }
    for (const b of BLACK) { const k = keys[b], bw = L.ww * 0.6; k.black = true; k.w = bw; k.h = L.wh * 0.62; k.cx = L.x0 + (LEFT_OF[b] + 1) * L.ww; k.x = k.cx - bw / 2; }
  };
  const hit = (x, y) => {
    if (x < L.x0 || x > L.x0 + L.ww * 7 || y < L.yK || y > L.yK + L.wh) return -1;
    for (const b of BLACK) { const k = keys[b]; if (x >= k.x && x <= k.x + k.w && y <= L.yK + k.h) return b; }
    return WHITE[clamp(Math.floor((x - L.x0) / L.ww), 0, 6)];
  };

  return {
    draw(s) {
      const { g, W, H: Hh } = s;
      layout(s);
      const c = s.t % LOOP, loopN = Math.floor(s.t / (LOOP / 2));
      const type = loopN % 4, wave = WAVE[type];
      const havePtr = s.mx > -500;
      const bendT = havePtr ? clamp((s.mx / W - 0.5) * 2, -1, 1) : Math.sin(s.t * 0.35) * 0.45;
      bendS = s.dt === 0 ? bendT : bendS + (bendT - bendS) * Math.min(1, s.dt * 6);
      const fb = Math.pow(2, (bendS * 3) / 12);
      hover = havePtr ? hit(s.mx, s.my) : -1;

      // Envelope per key from the tune plus the hovered key.
      const auto = new Float32Array(12);
      const falls = [];
      for (const [k, st, du] of TUNE) {
        const t0 = st * STEP, dur = du * STEP;
        let d = ((t0 - c) % LOOP + LOOP) % LOOP; if (d > LOOP - dur) d -= LOOP;
        if (d < FALL && d + dur > 0) falls.push([k, d, dur]);
        if (d <= 0 && d + dur > 0) { const e = -d; auto[k] = Math.max(auto[k], Math.min(1, e / 0.04) * (0.72 + 0.28 * Math.exp(-e * 2))); }
        else if (d < 0 && d + dur <= 0 && -(d + dur) < 0.25) auto[k] = Math.max(auto[k], 0.7 * (1 + (d + dur) / 0.25));
      }
      for (let i = 0; i < 12; i++) {
        const tg = i === hover ? 1 : 0;
        man[i] = s.dt === 0 ? tg : man[i] + (tg - man[i]) * Math.min(1, s.dt * 14);
        env[i] = Math.max(auto[i], man[i]);
        const pt = env[i] > 0.05 ? 1 : 0;
        press[i] = s.dt === 0 ? pt : press[i] + (pt - press[i]) * Math.min(1, s.dt * 16);
      }

      // Piano-roll lanes and falling notes (hollow bars; accent once they sound).
      const fh = L.yK - L.top;
      g.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const k = keys[i];
        g.strokeStyle = rgba(s.ink, k.black ? 0.045 : 0.07);
        g.beginPath(); g.moveTo(k.cx, L.top); g.lineTo(k.cx, L.yK); g.stroke();
      }
      for (const [k, d, dur] of falls) {
        const K = keys[k], bw = K.black ? K.w * 0.7 : K.w * 0.5;
        const yb = L.yK - clamp(d, 0, FALL) / FALL * fh, yt = L.yK - clamp(d + dur, 0, FALL) / FALL * fh;
        const fade = clamp((L.yK - yt) / (fh * 0.25), 0, 1) * 0.9 + 0.1;
        const on = d <= 0;
        g.fillStyle = on ? rgba(s.accent, 0.22) : rgba(s.ink, 0.07 * fade);
        g.strokeStyle = on ? rgba(s.accent, 0.8) : rgba(s.ink, 0.42 * fade);
        g.lineWidth = 1.2;
        g.beginPath(); g.roundRect(K.cx - bw / 2, yt, bw, Math.max(2, yb - yt), 2); g.fill(); g.stroke();
      }

      // Waveforms rising from sounding keys: current wave type, stretched by the bend.
      for (let i = 0; i < 12; i++) {
        const e = env[i]; if (e < 0.04) continue;
        const K = keys[i], hW = clamp(fh * 0.5, 60, 170) * Math.sqrt(e), amp = (K.black ? K.w * 0.38 : K.w * 0.3) * (0.5 + 0.5 * e);
        const cyc = (1.6 + i * 0.3) * fb, n = 72;
        g.strokeStyle = rgba(s.accent, 0.95 * e); g.lineWidth = 1.7;
        g.beginPath();
        for (let j = 0; j <= n; j++) {
          const u = j / n, v = wave(cyc * u * 2 - s.t * (1.5 + i * 0.1) * fb) * amp * (1 - u * 0.5);
          const px = K.cx + v, py = L.yK - 3 - u * hW;
          j ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.globalAlpha = 1; g.stroke();
      }

      // Keyboard: white keys as linework, black keys as the heavy ink.
      for (const w of WHITE) {
        const K = keys[w], o = press[w] * 3;
        g.fillStyle = rgba(s.ink, 0.045); g.strokeStyle = rgba(s.ink, 0.5); g.lineWidth = 1.3;
        g.beginPath(); g.rect(K.x, L.yK + o, K.w, K.h - o); g.fill(); g.stroke();
        if (env[w] > 0.05) { g.fillStyle = rgba(s.accent, 0.5 * env[w]); g.fillRect(K.x + 1, L.yK + o + 1, K.w - 2, K.h - o - 2); }
      }
      for (const b of BLACK) {
        const K = keys[b], o = press[b] * 3;
        g.fillStyle = rgba(s.ink, 0.8); g.beginPath(); g.rect(K.x, L.yK + o, K.w, K.h - o); g.fill();
        if (env[b] > 0.05) { g.fillStyle = rgba(s.accent, 0.95 * Math.min(1, env[b] * 1.2)); g.fillRect(K.x + 1.5, L.yK + o + 1.5, K.w - 3, K.h - o - 3); }
      }

      // Pitch-bend dial: the accelerometer board tilting under an arc.
      const { dx, dy, R } = L, a0 = -Math.PI * 0.83, a1 = -Math.PI * 0.17;
      g.strokeStyle = rgba(s.ink, 0.4); g.lineWidth = 1.2;
      g.beginPath(); g.arc(dx, dy, R, a0, a1); g.stroke();
      for (let i = 0; i <= 8; i++) {
        const a = lerp(a0, a1, i / 8), r2 = R - (i % 4 === 0 ? 7 : 4);
        g.beginPath(); g.moveTo(dx + Math.cos(a) * R, dy + Math.sin(a) * R); g.lineTo(dx + Math.cos(a) * r2, dy + Math.sin(a) * r2); g.stroke();
      }
      const tilt = bendS * 0.55;
      g.save(); g.translate(dx, dy); g.rotate(tilt);
      g.strokeStyle = rgba(s.ink, 0.75); g.fillStyle = rgba(s.ink, 0.12); g.lineWidth = 1.4;
      g.beginPath(); g.rect(-R * 0.5, -R * 0.12, R, R * 0.24); g.fill(); g.stroke();
      g.fillStyle = rgba(s.ink, 0.75); g.fillRect(-R * 0.12, -R * 0.06, R * 0.24, R * 0.12);
      g.strokeStyle = rgba(s.accent, 0.95); g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(0, -R * 0.2); g.lineTo(0, -R * 0.92); g.stroke();
      g.restore();
      g.font = MONO; g.textAlign = 'center'; g.fillStyle = rgba(s.ink, 0.55);
      g.fillText(`${TYPES[type]}  ${bendS >= 0 ? '+' : '-'}${Math.abs(bendS * 3).toFixed(1)} st`, dx, dy + 18);
      g.textAlign = 'left';
    },
  };
}
