// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const MONO = '11px "Martian Mono", ui-monospace, monospace';
const CREAM = [247, 240, 230];
const REPS = [1.2, 0.8, 1.12, 0.88, 1.25, 0.72]; // target depth as a multiple of parallel
const DOWN = 1.5, HOLD = 0.9, UP = 1.3, REST = 0.8, CYCLE = DOWN + HOLD + UP + REST;

// Pose in units of S, ankle at the origin, y up is negative. d in 0..1 is depth.
const T = 0.24; // thigh = shin
const pose = (d) => {
  const hx = -0.17 * Math.pow(d, 1.15), hy = -(0.47 - 0.35 * d);
  const dist = Math.hypot(hx, hy), h = Math.sqrt(Math.max(0, T * T - dist * dist / 4));
  const ux = hx / dist, uy = hy / dist;
  let px = uy, py = -ux; if (px < 0) { px = -px; py = -py; }
  const kx = hx / 2 + px * h, ky = hy / 2 + py * h;
  const lean = lerp(0.1, 0.72, d);
  const sx = hx + Math.sin(lean) * 0.26, sy = hy - Math.cos(lean) * 0.26;
  return { hx, hy, kx, ky, sx, sy, lean };
};
let dPar = 0.7;
for (let i = 0; i <= 400; i++) { const d = i / 400, p = pose(d); if (p.hy >= p.ky) { dPar = d; break; } }

export default function scene() {
  let autoT = null, dcur = 0, lit = false, verdict = [0, 0, 0];
  const light = (g, s, x, y, r, st) => {
    g.lineWidth = 2;
    g.strokeStyle = rgba(s.ink, 0.35); g.beginPath(); g.arc(x, y, r + 5, 0, TAU); g.stroke();
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    if (st === 1) { g.fillStyle = rgba(CREAM, 1); g.fill(); g.strokeStyle = rgba(s.ink, 0.9); g.stroke(); }
    else if (st === 2) { g.fillStyle = rgba(s.accent2, 1); g.fill(); g.strokeStyle = rgba(s.ink, 0.9); g.stroke(); }
    else { g.fillStyle = rgba(s.ink, 0.06); g.fill(); g.strokeStyle = rgba(s.ink, 0.4); g.stroke(); }
  };
  return {
    draw(s) {
      const { g, W, H: Hh } = s;
      const narrow = W < 640;
      if (autoT === null) autoT = s.still ? DOWN + 0.4 : 0;
      if (!s.still) autoT += s.dt;
      const rep = Math.floor(autoT / CYCLE) % REPS.length, ph = autoT % CYCLE;
      const target = Math.min(1, dPar * REPS[rep]);
      let da = 0, autoPhase = 0;
      if (ph < DOWN) { const u = ph / DOWN; da = target * (u * u * (3 - 2 * u)); }
      else if (ph < DOWN + HOLD) { da = target; autoPhase = 1; }
      else if (ph < DOWN + HOLD + UP) { const u = (ph - DOWN - HOLD) / UP; da = target * (1 - u * u * (3 - 2 * u)); autoPhase = 2; }
      const havePtr = s.mx > -500;
      const dp = clamp((s.my - Hh * 0.25) / (Hh * 0.6), 0, 1);
      const tgt = havePtr ? dp : da;
      dcur = s.dt === 0 ? tgt : dcur + (tgt - dcur) * Math.min(1, s.dt * 9);

      // The screen
      const fx0 = narrow ? W * 0.1 : W * 0.48, fx1 = W - (narrow ? 10 : W * 0.03), fy0 = Hh * 0.05, fy1 = Hh * (narrow ? 0.62 : 0.78);
      const fw = fx1 - fx0, fh = fy1 - fy0;
      g.strokeStyle = rgba(s.ink, 0.28); g.lineWidth = 1.5; g.strokeRect(fx0, fy0, fw, fh);
      g.strokeStyle = rgba(s.ink, 0.05); g.lineWidth = 1; g.beginPath();
      for (let y = fy0 + 3; y < fy1; y += 4) { g.moveTo(fx0 + 1, y); g.lineTo(fx1 - 1, y); }
      g.stroke();
      g.font = MONO; g.fillStyle = rgba(s.ink, 0.45);
      g.fillText('DEPTH-CAM  640x480', fx0 + 10, fy0 + 18);

      const S = Math.min(fh * 0.84, fw * (narrow ? 0.7 : 0.8));
      const ax = fx0 + fw * (narrow ? 0.4 : 0.36), floor = fy1 - fh * 0.1, ay = floor - 0.03 * S;
      const p = pose(dcur), X = (u) => ax + u * S, Y = (v) => ay + v * S;
      const lw = Math.max(2.5, S * 0.014);
      const barX = X(p.sx - 0.025), barY = Y(p.sy - 0.025);

      // Floor
      g.strokeStyle = rgba(s.ink, 0.5); g.lineWidth = 2;
      g.beginPath(); g.moveTo(fx0 + fw * 0.06, floor); g.lineTo(fx1 - fw * 0.05, floor); g.stroke();
      g.lineWidth = 1; g.strokeStyle = rgba(s.ink, 0.18); g.beginPath();
      for (let x = fx0 + fw * 0.06; x < fx1 - fw * 0.05; x += 14) { g.moveTo(x, floor + 3); g.lineTo(x - 8, floor + 11); }
      g.stroke();

      // Stick figure
      g.strokeStyle = rgba(s.ink, 0.92); g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(X(-0.03), Y(0.0)); g.lineTo(X(0.09), Y(0.0)); g.lineTo(X(0), Y(0)); // foot
      g.moveTo(X(0), Y(0)); g.lineTo(X(p.kx), Y(p.ky)); g.lineTo(X(p.hx), Y(p.hy)); g.lineTo(X(p.sx), Y(p.sy));
      g.stroke();
      const hl = p.lean * 0.55, hxn = p.sx + Math.sin(hl) * 0.075, hyn = p.sy - Math.cos(hl) * 0.075;
      g.beginPath(); g.moveTo(X(p.sx), Y(p.sy)); g.lineTo(X(hxn), Y(hyn)); g.stroke();
      g.beginPath(); g.arc(X(hxn + Math.sin(hl) * 0.04), Y(hyn - Math.cos(hl) * 0.04), S * 0.04, 0, TAU); g.stroke();
      // arm: shoulder to elbow to the bar
      const ex = X(p.sx - 0.08 * Math.cos(p.lean) + 0.05 * Math.sin(p.lean)), ey = Y(p.sy + 0.09 * Math.cos(p.lean) + 0.01);
      g.lineWidth = lw * 0.8; g.strokeStyle = rgba(s.ink, 0.7);
      g.beginPath(); g.moveTo(X(p.sx), Y(p.sy)); g.lineTo(ex, ey); g.lineTo(barX, barY); g.stroke();
      // bar seen end-on: plates as rings, so it reads as a barbell without a second figure
      g.strokeStyle = rgba(s.ink, 0.85); g.lineWidth = lw * 0.9;
      g.beginPath(); g.arc(barX, barY, S * 0.115, 0, TAU); g.stroke();
      g.lineWidth = lw * 0.5; g.strokeStyle = rgba(s.ink, 0.45);
      g.beginPath(); g.arc(barX, barY, S * 0.075, 0, TAU); g.stroke();
      g.fillStyle = rgba(s.ink, 0.9); g.beginPath(); g.arc(barX, barY, S * 0.016, 0, TAU); g.fill();

      // Depth gauge: same scale as the hip crease, with the parallel line
      const gx = ax + S * (narrow ? 0.4 : 0.42), yT = Y(-0.5), yB = Y(-0.1), yPar = Y(pose(dPar).hy);
      const hipY = Y(p.hy), kneeY = Y(p.ky);
      g.strokeStyle = rgba(s.ink, 0.5); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(gx, yT); g.lineTo(gx, yB); g.stroke();
      for (let i = 0; i <= 8; i++) { const y = lerp(yT, yB, i / 8); g.beginPath(); g.moveTo(gx - 5, y); g.lineTo(gx + 5, y); g.stroke(); }
      g.fillStyle = rgba(s.ink, 0.15); g.fillRect(gx - 5, yT, 10, Math.max(0, Math.min(hipY, yB) - yT));
      if (hipY > yPar) { g.fillStyle = rgba(s.accent, 0.9); g.fillRect(gx - 5, yPar, 10, Math.min(hipY, yB) - yPar); }
      g.setLineDash([5, 4]); g.strokeStyle = rgba(s.ink, 0.85); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(gx - S * 0.1, yPar); g.lineTo(gx + S * 0.1, yPar); g.stroke();
      g.setLineDash([2, 4]); g.lineWidth = 1;
      g.strokeStyle = rgba(s.ink, 0.4); g.beginPath(); g.moveTo(X(p.kx), kneeY); g.lineTo(gx - 6, kneeY); g.stroke();
      g.strokeStyle = rgba(s.ink, 0.6); g.beginPath(); g.moveTo(X(p.hx), hipY); g.lineTo(gx - 6, hipY); g.stroke();
      g.setLineDash([]);
      g.fillStyle = rgba(s.ink, 0.9); g.beginPath(); g.arc(X(p.hx), hipY, 3.5, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(gx + 7, hipY); g.lineTo(gx + 15, hipY - 5); g.lineTo(gx + 15, hipY + 5); g.closePath(); g.fill();
      g.font = MONO; g.fillStyle = rgba(s.ink, 0.75);
      g.fillText('PARALLEL', gx + S * 0.1 + 6, yPar + 4);
      const cm = Math.round((hipY - kneeY) / S * 190);
      g.fillStyle = rgba(s.ink, 0.6); g.fillText(`HIP ${cm >= 0 ? '+' : '-'}${Math.abs(cm)} cm`, gx - 36, yB + 22);

      // Judges' lights, top right of the screen
      const r = clamp(S * 0.04, 9, 17), gap = r * 2.9, ly = fy0 + 22 + r;
      let show = false;
      if (havePtr) show = dcur > 0.3;
      else { show = (autoPhase === 1 || autoPhase === 2) && dcur > 0.3; }
      const res = [0, 1, 2].map((i) => {
        if (!show) return 0;
        const thr = dPar * (0.96 + 0.04 * i);
        const v = havePtr ? dcur : target;
        return v >= thr ? 1 : 2;
      });
      for (let i = 0; i < 3; i++) light(g, s, fx1 - 22 - r - (2 - i) * gap, ly, r, res[i]);
      const good = res.filter((v) => v === 1).length;
      g.font = MONO; g.textAlign = 'right'; g.fillStyle = rgba(s.ink, 0.6);
      g.fillText(show ? (good >= 2 ? 'GOOD LIFT' : 'NO LIFT') : 'JUDGES', fx1 - 14, ly + r + 22);
      g.textAlign = 'left';
    },
  };
}
