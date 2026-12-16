// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const MONO = '10px "Martian Mono", ui-monospace, monospace';

export default function scene() {
  let m = 1, target = 1, flipIn = 7, tt = 0;
  const nz = noise1(5);
  return {
    down() { target = -target; flipIn = 8; },
    draw(s) {
      const { g, W, H: Hh } = s;
      const dt = s.still ? 0 : Math.min(s.dt, 0.05);
      const wide = W >= 600;
      tt += dt; const t = s.still ? 1.3 : tt;
      if (!s.still) { flipIn -= dt; if (flipIn < 0) { target = -target; flipIn = 8.5; } m += (target - m) * Math.min(1, dt * 2.2); }
      const wc = (1 + m) / 2, cn = (1 - m) / 2; // wanted / cancelled fraction
      const a = Hh * (wide ? 0.065 : 0.05), lam = clamp(W * 0.07, 40, 104), k = TAU / lam, om = 2.4;
      const yI = Hh * (wide ? 0.2 : 0.14), yQ = Hh * (wide ? 0.58 : 0.46), yO = Hh * (wide ? 0.39 : 0.3);
      const xb0 = W * (wide ? 0.3 : 0.26), bw = clamp(W * 0.075, 44, 104), xb1 = xb0 + bw;
      const xn = W * (wide ? 0.62 : 0.56);
      const calm = (x, y) => 1 - 0.7 * smooth(clamp(1 - x / (W * 0.42), 0, 1)) * smooth(clamp((y - Hh * 0.6) / (Hh * 0.2), 0, 1));
      g.lineCap = 'round'; g.lineJoin = 'round';

      // printed graticule around the signal path
      g.lineWidth = 1;
      for (let i = 0; i <= 28; i++) { const x = (i / 28) * W; g.strokeStyle = rgba(s.ink, 0.045); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh * 0.72); g.stroke(); }
      for (const y of [yI, yO, yQ]) {
        g.strokeStyle = rgba(s.ink, 0.12); g.setLineDash([2, 6]); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
        g.strokeStyle = rgba(s.ink, 0.2); g.beginPath();
        for (let x = (-t * 20 * 0) % 20; x < W; x += 20) { g.moveTo(x, y - 2.5); g.lineTo(x, y + 2.5); }
        g.stroke();
      }

      const b = a * 0.55, kl = k * 0.6, ol = om * 0.6;
      const val = (kind, q, tm) => {
        const u = k * q - om * tm, l = kl * q - ol * tm;
        switch (kind) {
          case 'I': return b * (Math.cos(u) + Math.cos(l));
          case 'Q': return m * b * (Math.sin(u) - Math.sin(l));
          case 'I2': return b * (Math.sin(u) + Math.sin(l));
          case 'out': return b * ((1 + m) * Math.sin(u) + (1 - m) * Math.sin(l));
          default: return 2 * b * (wc * Math.sin(l) + cn * Math.sin(u));
        }
      };
      const wave = (x, yc, amp, ph, al, lw, from, to, dash) => {
        g.lineWidth = lw; g.strokeStyle = rgba(s.ink, al);
        if (dash) g.setLineDash(dash);
        g.beginPath();
        for (let q = from; q <= to; q += 3) { const y = yc + amp * Math.sin(k * q - om * t + ph); q === from ? g.moveTo(q, y) : g.lineTo(q, y); }
        g.stroke(); g.setLineDash([]);
      };
      // phosphor persistence
      const fadeIn = (x) => smooth(clamp(x / (W * 0.1), 0, 1));
      const tr = (yc, amp, ph, from, to, col, lw, al) => { // scope trace with a left fade
        const seg = 24;
        for (let x = from; x < to; x += seg) {
          const x2 = Math.min(to, x + seg + 1);
          g.strokeStyle = rgba(col, al * fadeIn(x) * calm(x, yc)); g.lineWidth = lw; g.beginPath();
          for (let q = x; q <= x2; q += 3) { const y = yc + amp * Math.sin(k * q - om * t + ph); q === x ? g.moveTo(q, y) : g.lineTo(q, y); }
          g.stroke();
        }
      };
      // I and Q inputs (Q flips sign with the sideband), echo behind each
      const qa = a * m;
      for (const [yc, kind] of [[yI, 'I'], [yQ, 'Q']]) {
        for (let e = 1; e >= 0; e--) {
          const tz = e * 0.22;
          for (let x = 0; x < xb0; x += 24) {
            g.strokeStyle = rgba(s.ink, (e ? 0.16 : 0.72) * fadeIn(x) * calm(x, yc)); g.lineWidth = e ? 3 : 1.5; g.beginPath();
            for (let q = x; q <= Math.min(xb0, x + 25); q += 3) { const y = yc + val(kind, q, t - tz); q === x ? g.moveTo(q, y) : g.lineTo(q, y); }
            g.stroke();
          }
        }
      }
      // wires through the phase blocks
      g.strokeStyle = rgba(s.ink, 0.6); g.lineWidth = 1.3;
      for (const y of [yI, yQ]) { g.beginPath(); g.moveTo(xb0, y); g.lineTo(xb1, y); g.stroke(); }

      // op-amp symbol with feedback and RC
      const opamp = (y, label, sub) => {
        const sz = bw * 0.36, x0 = xb0 + bw * 0.12, x1 = xb1 - bw * 0.12, cy = y;
        g.strokeStyle = rgba(s.ink, 0.85); g.lineWidth = 1.5;
        g.fillStyle = 'rgba(0,0,0,1)'; g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(x0, cy - sz); g.lineTo(x0, cy + sz); g.lineTo(x1, cy); g.closePath(); g.fill(); g.restore();
        g.beginPath(); g.moveTo(x0, cy - sz); g.lineTo(x0, cy + sz); g.lineTo(x1, cy); g.closePath(); g.stroke();
        g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + 4, cy - sz * 0.4); g.lineTo(x0 + 9, cy - sz * 0.4); g.moveTo(x0 + 4, cy + sz * 0.4); g.lineTo(x0 + 9, cy + sz * 0.4); g.moveTo(x0 + 6.5, cy + sz * 0.4 - 2.5); g.lineTo(x0 + 6.5, cy + sz * 0.4 + 2.5); g.stroke();
        // feedback resistor over the top
        const fy = cy - sz - 8, xr = x1 - 6;
        g.strokeStyle = rgba(s.ink, 0.6); g.beginPath(); g.moveTo(x0 - 6, cy - sz * 0.4); g.lineTo(x0 - 6, fy); g.lineTo(x0 + (xr - x0) * 0.3, fy);
        for (let q = 0; q < 6; q++) g.lineTo(x0 + (xr - x0) * (0.3 + q * 0.07 + 0.035), fy + (q % 2 ? 3.5 : -3.5));
        g.lineTo(x0 + (xr - x0) * 0.78, fy); g.lineTo(xr, fy); g.lineTo(xr, cy - 2); g.stroke();
        // capacitor to ground below
        const gx = x0 - 6, cy2 = cy + sz + 4;
        g.beginPath(); g.moveTo(gx, cy + sz * 0.4); g.lineTo(gx, cy2); g.moveTo(gx - 5, cy2); g.lineTo(gx + 5, cy2); g.moveTo(gx - 5, cy2 + 4); g.lineTo(gx + 5, cy2 + 4); g.moveTo(gx, cy2 + 4); g.lineTo(gx, cy2 + 9); g.moveTo(gx - 5, cy2 + 9); g.lineTo(gx + 5, cy2 + 9); g.stroke();
        g.font = MONO; g.textAlign = 'center'; g.fillStyle = rgba(s.ink, 0.85); g.fillText(label, (x0 + x1) / 2 - 2, fy - 9);
        g.fillStyle = rgba(s.ink, 0.45); g.fillText(sub, (x0 + x1) / 2 - 2, cy + sz + 24); g.textAlign = 'left';
      };
      opamp(yI, '90°', 'all-pass');
      opamp(yQ, '0°', 'all-pass');

      // outputs of the blocks: I' leads by 90, Q' as is. Both then converge on the summing node.
      const conv = (yc, kind, col, lw, al) => {
        g.lineWidth = lw;
        for (let x = xb1; x < xn; x += 24) {
          g.strokeStyle = rgba(col, al * calm(x, yc)); g.beginPath();
          for (let q = x; q <= Math.min(xn, x + 25); q += 3) {
            const u = clamp((q - xb1) / (xn - xb1), 0, 1), cy = lerp(yc, yO, smooth(u));
            const y = cy + val(kind, q, t); q === x ? g.moveTo(q, y) : g.lineTo(q, y);
          }
          g.stroke();
        }
      };
      for (const [yc, kind, nm] of [[yI, 'I2', 'I'], [yQ, 'Q', 'Q']]) {
        // phase-shifted wave (I after the 90 shift is sin; Q is m*sin)
        conv(yc, kind, s.ink, 1.5, 0.72);
        g.font = MONO; g.fillStyle = rgba(s.ink, 0.55 * calm(14, yc)); g.fillText(nm, 14, yc - a - 8);
      }
      if (wide) { g.fillStyle = rgba(s.ink, 0.4 * calm(14, yI)); g.fillText('audio in, a quarter-turn apart', 30, yI - a - 8); }

      // summing node
      g.strokeStyle = rgba(s.accent, 0.95); g.lineWidth = 1.8; g.beginPath(); g.arc(xn, yO, 11, 0, TAU); g.stroke();
      g.lineWidth = 1.5; g.beginPath(); g.moveTo(xn - 5, yO); g.lineTo(xn + 5, yO); g.moveTo(xn, yO - 5); g.lineTo(xn, yO + 5); g.stroke();
      // ghost of the cancelled sideband fading to flat
      const ox = xn + 11;
      if (true) {
        g.lineWidth = 1.2; g.setLineDash([3, 4]);
        for (let x = ox; x < W; x += 24) { const f = Math.exp(-(x - ox) / (W * 0.1)); g.strokeStyle = rgba(s.ink, 0.5 * f); g.beginPath(); for (let q = x; q <= Math.min(W, x + 25); q += 3) { const y = yO + val('ghost', q, t) * Math.exp(-(q - ox) / (W * 0.1)); q === x ? g.moveTo(q, y) : g.lineTo(q, y); } g.stroke(); }
        g.setLineDash([]);
      }
      // the surviving output
      const oa = a * (1 + m);
      for (let x = ox; x < W; x += 24) {
        g.strokeStyle = rgba(s.accent, 0.95); g.lineWidth = 2.2; g.beginPath();
        for (let q = x; q <= Math.min(W, x + 25); q += 3) { const y = yO + val('out', q, t); q === x ? g.moveTo(q, y) : g.lineTo(q, y); }
        g.stroke();
      }
      g.font = MONO; g.textAlign = 'left'; g.fillStyle = rgba(s.accent, 0.95);
      const lab = wide ? (m > 0 ? 'upper sideband kept' : 'lower sideband kept') : (m > 0 ? 'upper kept' : 'lower kept');
      g.fillText(lab, xn + 22, yO - 2 * a - 12);
      g.fillStyle = rgba(s.ink, 0.5); g.fillText(wide ? 'sum: wanted tone doubles, the other cancels' : 'wanted doubles', xn + 22, yO + 2 * a + 20);

      // phasor pair
      if (wide) {
        const pr = Hh * 0.05, pcx = W * 0.92, pcy = Hh * 0.13, th = om * t * 0.7;
        g.strokeStyle = rgba(s.ink, 0.25); g.lineWidth = 1; g.beginPath(); g.arc(pcx, pcy, pr * 2, 0, TAU); g.stroke();
        g.beginPath(); g.moveTo(pcx - pr * 2.2, pcy); g.lineTo(pcx + pr * 2.2, pcy); g.moveTo(pcx, pcy - pr * 2.2); g.lineTo(pcx, pcy + pr * 2.2); g.stroke();
        const ax = Math.cos(th) * pr, ay = Math.sin(th) * pr, bx = ax * m, by = ay * m;
        const arrow = (x0, y0, x1, y1, col, lw, dash) => {
          const d = Math.hypot(x1 - x0, y1 - y0); if (d < 2) return;
          g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; if (dash) g.setLineDash(dash);
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
          const an = Math.atan2(y1 - y0, x1 - x0); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(an - 0.4) * 7, y1 - Math.sin(an - 0.4) * 7); g.lineTo(x1 - Math.cos(an + 0.4) * 7, y1 - Math.sin(an + 0.4) * 7); g.closePath(); g.fill();
        };
        arrow(pcx, pcy, pcx + ax, pcy + ay, rgba(s.ink, 0.8), 1.5);
        arrow(pcx + ax, pcy + ay, pcx + ax + bx, pcy + ay + by, rgba(s.ink, 0.55), 1.3, [3, 3]);
        arrow(pcx, pcy, pcx + ax + bx, pcy + ay + by, rgba(s.accent, 1), 2.2);
        g.font = MONO; g.fillStyle = rgba(s.ink, 0.45); g.textAlign = 'right'; g.fillText('the two paths, as arrows', pcx - pr * 2 - 12, pcy + 3); g.textAlign = 'left';
      }

      // spectrum inset (bottom right)
      {
        const sx0 = W * (wide ? 0.7 : 0.4), sx1 = W * 0.965, sy1 = Hh * (wide ? 0.88 : 0.72), sh = Hh * (wide ? 0.22 : 0.13), sw = sx1 - sx0, cx = (sx0 + sx1) / 2;
        g.strokeStyle = rgba(s.ink, 0.3); g.lineWidth = 1;
        g.beginPath(); g.moveTo(sx0, sy1); g.lineTo(sx1, sy1); g.stroke();
        g.beginPath(); for (let i = 0; i <= 10; i++) { const x = sx0 + (i / 10) * sw; g.moveTo(x, sy1); g.lineTo(x, sy1 + (i === 5 ? 6 : 3)); } g.stroke();
        g.strokeStyle = rgba(s.ink, 0.08); g.beginPath(); for (let i = 1; i < 4; i++) { const y = sy1 - (i / 4) * sh; g.moveTo(sx0, y); g.lineTo(sx1, y); } g.stroke();
        const peak = (px, h, col, al, lw) => {
          g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
          for (let x = sx0; x <= sx1; x += 2) {
            const d = (x - px) / (sw * 0.012), y = sy1 - 3 - nz(x * 0.19 + t * 5) * 3 - h * sh * (1 / (1 + d * d));
            x === sx0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();
        };
        const pL = cx - sw * 0.24, pU = cx + sw * 0.24;
        const hU = 0.06 + 0.94 * wc, hL = 0.06 + 0.94 * cn;
        peak(pL, hL, rgba(m < 0 ? s.accent : s.ink, m < 0 ? 0.95 : 0.55), 1, m < 0 ? 2.2 : 1.3);
        peak(pU, hU, rgba(m > 0 ? s.accent : s.ink, m > 0 ? 0.95 : 0.55), 1, m > 0 ? 2.2 : 1.3);
        g.font = MONO; g.textAlign = 'center'; g.fillStyle = rgba(s.ink, 0.55);
        g.fillText('14.080 MHz', cx, sy1 + 20);
        if (wide) { g.fillStyle = rgba(s.ink, 0.4); g.fillText('lower', pL, sy1 + 20); g.fillText('upper', pU, sy1 + 20); }
        g.fillStyle = rgba(s.accent, 0.95); g.fillText('kept', m > 0 ? pU : pL, sy1 - sh - 10);
        g.fillStyle = rgba(s.ink, 0.5); g.fillText('suppressed', m > 0 ? pL : pU, sy1 - sh * 0.3 - 18);
        g.textAlign = 'left';
      }
    },
  };
}
