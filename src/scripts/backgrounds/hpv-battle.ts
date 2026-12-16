// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
// Battle Mountain at dawn: State Route 305 runs dead straight into the desert,
// ridges layered behind. A white streamliner comes up the road toward the 200 m
// trap, the chase car behind it; the trap reads its speed as it passes.
// Pointer swings the viewpoint (ridges shift by depth) and the air shimmers
// over the road around it.
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

export default function scene() {
  const ridges = [
    { n: noise1(11), amp: 0.34, base: 0.08, freq: 2.4, depth: 1.0, a: 0.1, sharp: 1.6 },
    { n: noise1(23), amp: 0.4, base: 0.02, freq: 1.5, depth: 0.6, a: 0.17, sharp: 2.2 },
    { n: noise1(37), amp: 0.1, base: 0.0, freq: 3.2, depth: 0.3, a: 0.26, sharp: 1.3 },
  ];
  const r = rng(305);
  const brush = Array.from({ length: 90 }, () => ({ x: (r() * 2 - 1) * 140, z: 8 + Math.pow(r(), 1.7) * 900, s: 0.5 + r() }));
  let view = 0; // smoothed parallax, -1..1
  let run = 0;  // seconds into the current run
  let reading = null, readAge = 9;
  const RUN = 9, Z0 = 900, Z1 = -6, TRAP = [46, 34]; // trap in metres from camera: start and end gates
  const SPEED = [131.2, 128.6, 134.9, 126.1, 136.8];
  let lap = 0;

  return {
    draw(s) {
      const { g, W, H: Hh, t, dt } = s;
      const u = Math.min(W, 1400);
      const hz = Hh * 0.5;
      const target = s.mx < -500 ? Math.sin(t * 0.08) * 0.35 : clamp((s.mx / W) * 2 - 1, -1, 1);
      view += (target - view) * Math.min(1, dt * 3);
      const vx = W * (W < 600 ? 0.46 : 0.54) - view * u * 0.06;
      const f = Hh * 1.1, camH = 2.6;
      const OFF = W < 600 ? 1.4 : 2.2; // camera stands on the left shoulder, so the road runs off to the right
      const P = (x, z) => [vx + (f * (x + OFF)) / z, hz + (f * camH) / z];

      // Sun: an engraved disc clearing the ridge, hatched with level lines.
      const sunX = W * (W > 600 ? 0.66 : 0.28) - view * u * 0.012, sunY = hz - Hh * 0.33, sr = u * 0.055;
      g.save();
      g.beginPath(); g.arc(sunX, sunY, sr, 0, TAU); g.clip();
      g.strokeStyle = rgba(s.ink, 0.45); g.lineWidth = 1;
      for (let y = sunY - sr; y < sunY + sr; y += 4.5) { g.beginPath(); g.moveTo(sunX - sr, y); g.lineTo(sunX + sr, y); g.stroke(); }
      g.restore();
      g.strokeStyle = rgba(s.ink, 0.5); g.beginPath(); g.arc(sunX, sunY, sr, 0, TAU); g.stroke();
      // Long dawn rays as thin dashes.
      g.setLineDash([2, 9]); g.strokeStyle = rgba(s.ink, 0.18);
      for (let i = 0; i < 9; i++) { const a = Math.PI + 0.25 + i * 0.3; g.beginPath(); g.moveTo(sunX + Math.cos(a) * sr * 1.3, sunY + Math.sin(a) * sr * 1.3); g.lineTo(sunX + Math.cos(a) * sr * 4, sunY + Math.sin(a) * sr * 4); g.stroke(); }
      g.setLineDash([]);

      // Ridges, far to near, each shifting by its depth; filled so near hides far, hatched like an engraving.
      for (const rd of ridges) {
        const off = -view * u * 0.08 * (1 - rd.depth * 0.8);
        const pts = [];
        for (let x = -20; x <= W + 20; x += 8) {
          const k = (x - off) / u;
          const nn = rd.n(k * rd.freq + 3) * 0.7 + rd.n(k * rd.freq * 3.1) * 0.22 + rd.n(k * rd.freq * 9) * 0.08;
          const h = rd.base + rd.amp * Math.pow(nn, rd.sharp);
          pts.push([x, hz - h * Hh * 0.9]);
        }
        g.beginPath(); g.moveTo(-20, hz + 1);
        for (const [x, y] of pts) g.lineTo(x, y);
        g.lineTo(W + 20, hz + 1); g.closePath();
        g.save();
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill();
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = rgba(s.ink, rd.a * 0.35); g.fill();
        g.clip();
        g.strokeStyle = rgba(s.ink, rd.a * 0.9); g.lineWidth = 0.7;
        for (let y = hz - Hh * 0.45; y < hz; y += 3 + rd.depth * 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        g.restore();
        g.strokeStyle = rgba(s.ink, rd.a * 2.2); g.lineWidth = 1;
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      }

      // Desert floor: level lines crowding to the horizon, shimmering near the pointer.
      const near = s.mx > -500 && s.my > hz;
      const shim = (x, y) => {
        if (!near) return 0;
        const d = Math.hypot((x - s.mx) / 160, (y - s.my) / 70);
        return d < 1.6 ? Math.sin(y * 0.35 + t * 9) * 4 * Math.exp(-d * d * 1.6) : 0;
      };
      const N = W < 600 ? 18 : 26;
      for (let k = 1; k < N; k++) {
        const z = 2.2 * Math.pow(1.32, N - k);
        const y = hz + (f * camH) / z;
        if (y > Hh + 4) continue;
        const depth = 1 - k / N;
        g.strokeStyle = rgba(s.ink, lerp(0.3, 0.1, depth));
        g.lineWidth = lerp(1.1, 0.6, depth);
        g.setLineDash([lerp(40, 10, depth) + (k % 3) * 7, lerp(18, 7, depth) + (k % 4) * 4]);
        g.lineDashOffset = k * 31;
        g.beginPath();
        const rl = vx + (f * (OFF - 4.2)) / z, rr = vx + (f * (OFF + 4.2)) / z;
        let pen = false;
        for (let x = -10; x <= W + 10; x += 10) {
          if (x > rl && x < rr) { pen = false; continue; }
          const yy = y + shim(x, y); pen ? g.lineTo(x, yy) : g.moveTo(x, yy); pen = true;
        }
        g.stroke();
      }
      g.setLineDash([]);

      // Sagebrush tufts.
      for (const b of brush) {
        const [x, y] = P(b.x, b.z);
        if (x < -10 || x > W + 10 || y > Hh) continue;
        const sz = clamp((b.s * f * 0.5) / b.z, 0.6, 14);
        g.strokeStyle = rgba(s.ink, clamp(0.55 - b.z / 1600, 0.12, 0.5)); g.lineWidth = Math.max(0.6, sz * 0.18);
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + i * sz * 0.35, y - sz * (0.7 + 0.1 * (2 - Math.abs(i)))); g.stroke(); }
      }

      // The road: two shoulders converging to the vanishing point, a dashed centre line.
      const half = 3.7, far = 4000, near0 = 1.2;
      g.fillStyle = rgba(s.ink, 0.07);
      const a1 = P(-half, near0), a2 = P(half, near0), a3 = P(half, far), a4 = P(-half, far);
      g.beginPath(); g.moveTo(...a1); g.lineTo(...a2); g.lineTo(...a3); g.lineTo(...a4); g.closePath(); g.fill();
      g.strokeStyle = rgba(s.ink, 0.6); g.lineWidth = 1.3;
      for (const sx of [-half, half]) { const p1 = P(sx, near0), p2 = P(sx, far); g.beginPath(); g.moveTo(p1[0] + shim(p1[0], p1[1]), p1[1]); g.lineTo(...p2); g.stroke(); }
      for (let z = 3; z < 700; z += 12) {
        const p1 = P(0, z), p2 = P(0, z + 4.5);
        if (p1[1] > Hh + 20) continue;
        g.strokeStyle = rgba(s.ink, clamp(0.75 - z / 900, 0.2, 0.7)); g.lineWidth = clamp(18 / z, 0.6, 3);
        g.beginPath(); g.moveTo(p1[0] + shim(p1[0], p1[1]), p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
      }
      // Power poles along the right shoulder.
      for (let z = 14; z < 1400; z *= 1.45) {
        const [x, y] = P(-half - 6, z), top = y - (f * 8) / z;
        g.strokeStyle = rgba(s.ink, clamp(0.6 - z / 2500, 0.15, 0.55)); g.lineWidth = clamp(14 / z, 0.5, 2.4);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, top); g.stroke();
        g.beginPath(); g.moveTo(x - (f * 1.1) / z, top + (f * 0.4) / z); g.lineTo(x + (f * 1.1) / z, top + (f * 0.4) / z); g.stroke();
      }

      // The run: the bike's distance from the camera falls fast, then it's gone; next run.
      if (!s.still) run += dt;
      if (run > RUN) { run = 0; lap++; }
      const ur = s.still ? 0.62 : run / RUN;
      const zb = 1 / lerp(1 / Z0, 1 / 2.2, Math.pow(ur, 1.6));
      const zc = zb + 60 + 40 * (1 - ur); // chase car hangs back

      // Timing trap: two gates of posts with a banner, the accent detail.
      const gate = (z, label) => {
        const [xl, y] = P(-half - 1, z), [xr] = P(half + 1, z), top = y - (f * 3.2) / z;
        g.strokeStyle = rgba(s.accent, 0.95); g.lineWidth = clamp(16 / z, 0.8, 2.5);
        g.beginPath(); g.moveTo(xl, y); g.lineTo(xl, top); g.moveTo(xr, y); g.lineTo(xr, top); g.stroke();
        g.setLineDash([3, 4]); g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(xl, y - (f * 0.3) / z); g.lineTo(xr, y - (f * 0.3) / z); g.stroke(); g.setLineDash([]);
        g.fillStyle = rgba(s.accent, 0.95);
        g.fillRect(xl - 1, top, Math.max(2, (xr - xl) * 0.18), Math.max(1.5, (f * 0.45) / z));
        if (W > 600 && label) { g.font = '10px "Martian Mono", ui-monospace, monospace'; g.fillText(label, xr + 6, top + 8); }
      };
      gate(TRAP[0], ''); gate(TRAP[1], '200 M');

      // Chase car, then the streamliner, far to near.
      const drawCar = (z) => {
        if (z <= 1.5 || z > 1500) return;
        const [x, y] = P(1.2, z), w = (f * 1.9) / z, h = (f * 1.4) / z;
        if (y - h > Hh) return;
        g.fillStyle = rgba(s.ink, 0.5); g.fillRect(x - w / 2, y - h, w, h * 0.92);
        g.fillStyle = rgba(s.ink, 0.25); g.fillRect(x - w * 0.42, y - h * 0.86, w * 0.84, h * 0.3);
        if (Math.sin(t * 9) > 0) { g.fillStyle = rgba(s.accent, 0.9); g.fillRect(x - w * 0.1, y - h * 1.08, w * 0.2, h * 0.12); }
      };
      const drawBike = (z) => {
        if (z <= 1.6) return;
        const [x, y] = P(-0.9, z), L = (f * 2.8) / z;
        if (y - L * 0.35 > Hh || x - L > W) return;
        // Seen from the shoulder: the nearer it gets, the more of its side shows.
        const side = clamp(Math.sin(Math.atan2(OFF - 0.9 + 1.5, z)) * 1.9, 0.3, 1);
        g.fillStyle = rgba(s.ink, 0.12);
        g.beginPath(); g.ellipse(x - L * 0.5, y + 1, L * 0.7 * side, Math.max(1, L * 0.02), 0, 0, TAU); g.fill();
        H.streamliner(g, x, y, L, { dir: 1, sx: side, spin: s.t * 30, fill: rgba(s.ink, 0.94), line: 'rgba(20,24,18,0.55)', stripe: rgba(s.accent, 0.95) });
        if (z < 140 && !s.still) {
          g.strokeStyle = rgba(s.ink, clamp(0.5 - z / 300, 0, 0.4)); g.lineWidth = 1;
          for (let i = 0; i < 3; i++) { const yy = y - L * (0.08 + i * 0.08); g.beginPath(); g.moveTo(x - L * side * 0.55, yy); g.lineTo(x - L * side * (0.85 + i * 0.1), yy); g.stroke(); }
        }
      };
      if (zc > zb) { drawCar(zc); drawBike(zb); } else { drawBike(zb); drawCar(zc); }

      // Trap reading: appears as the bike clears the second gate and holds.
      if (zb < TRAP[1] && (!reading || reading.lap !== lap)) { reading = { lap, v: SPEED[lap % SPEED.length] }; readAge = 0; }
      if (s.still && !reading) reading = { lap, v: SPEED[0] }, readAge = 1;
      readAge += dt;
      if (reading && readAge < 5) {
        const a = clamp(Math.min(readAge * 3, (5 - readAge) * 1.5), 0, 1);
        const [, gy] = P(0, TRAP[0]);
        const rx = W > 600 ? W - max(24, W * 0.05) : W - 16;
        g.textAlign = 'right';
        g.fillStyle = rgba(s.accent, a);
        g.font = `600 ${W > 600 ? 13 : 11}px "Martian Mono", ui-monospace, monospace`;
        g.fillText(`200 M TRAP · ${reading.v.toFixed(1)} KM/H`, rx, (W > 600 ? Math.min(Hh * 0.2, gy - 30) : Hh * 0.2));
        g.fillStyle = rgba(s.ink, a * 0.6);
        g.font = `${W > 600 ? 11 : 10}px "Martian Mono", ui-monospace, monospace`;
        g.fillText('SR 305 · BATTLE MOUNTAIN NV · 4,619 FT', rx, (W > 600 ? Math.min(Hh * 0.2, gy - 30) : Hh * 0.2) + 18);
        g.textAlign = 'left';
      }
      function max(a, b) { return Math.max(a, b); }
    },
  };
}
