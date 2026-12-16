// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export default function scene() {
  const rv = { x: 0, y: 0, vx: 0, vy: 0, th: 0, ph: [0, 0, 0, 0], init: false, tau: 0 };
  const marks = [[], [], [], []]; // per wheel: {x,y,age,gap}
  const lastM = [null, null, null, null];

  const course = (s, tau) => { // figure-8 (lemniscate of Gerono-ish) on the workshop floor
    const a = Math.min(s.W * 0.3, 340), b = Math.min(s.H * 0.26, 170);
    const cx = s.W * (s.W < 600 ? 0.5 : 0.62), cy = s.H * 0.46;
    return [cx + a * Math.sin(tau), cy + b * Math.sin(tau) * Math.cos(tau) * 1.9];
  };

  const step = (s, dt) => {
    const sc = clamp(Math.min(s.W, 1400) / 800, 0.72, 1.4);
    const real = s.mx > -500;
    let tx, ty;
    if (real) { tx = s.mx; ty = s.my; }
    else { rv.tau += dt * 0.34; [tx, ty] = course(s, rv.tau + 0.6); }
    const dx = tx - rv.x, dy = ty - rv.y, d = Math.hypot(dx, dy);
    const vmax = 300 * sc, want = Math.min(vmax, d * 2.4);
    const dvx = d > 3 ? (dx / d) * want : 0, dvy = d > 3 ? (dy / d) * want : 0;
    const k = 1 - Math.exp(-dt * 4.2);
    rv.vx += (dvx - rv.vx) * k; rv.vy += (dvy - rv.vy) * k;
    rv.x += rv.vx * dt; rv.y += rv.vy * dt;
    // Holonomic: strafe first, then slowly turn to face the way we are going.
    const sp = Math.hypot(rv.vx, rv.vy);
    if (sp > 30 * sc) rv.th += clamp(wrapPi(Math.atan2(rv.vy, rv.vx) - rv.th), -1, 1) * Math.min(1, dt * 1.3) * (0.4 + 0.6 * Math.min(1, sp / (120 * sc)));
    // Mecanum inverse kinematics in the chassis frame (x fwd, y left-ish in screen coords).
    const c = Math.cos(rv.th), sn = Math.sin(rv.th);
    const vf = rv.vx * c + rv.vy * sn, vl = -rv.vx * sn + rv.vy * c;
    const om = 0;
    const w = [vf - vl - om, vf + vl + om, vf + vl - om, vf - vl + om]; // FL FR BL BR
    for (let i = 0; i < 4; i++) rv.ph[i] += (w[i] * dt) / (7 * sc);
    // Tyre tracks: drop a mark every few px per wheel.
    const hl = 38 * sc, hw = 30 * sc;
    const offs = [[hl, -hw], [hl, hw], [-hl, -hw], [-hl, hw]];
    for (let i = 0; i < 4; i++) {
      const wx = rv.x + offs[i][0] * c - offs[i][1] * sn, wy = rv.y + offs[i][0] * sn + offs[i][1] * c;
      const l = lastM[i];
      if (!l || Math.hypot(wx - l.x, wy - l.y) > 6 * sc) { const m = { x: wx, y: wy, age: 0, th: rv.th, prev: l && l.age < 0.3 ? l : null }; marks[i].push(m); lastM[i] = m; if (marks[i].length > 110) marks[i].shift(); }
    }
    for (let i = 0; i < 4; i++) for (const m of marks[i]) m.age += dt;
  };

  return {
    draw(s) {
      const { g, W, H } = s;
      const sc = clamp(Math.min(W, 1400) / 800, 0.72, 1.4);
      if (!rv.init) {
        rv.init = true;
        [rv.x, rv.y] = course(s, 0.6); rv.th = 0.5;
        if (s.still) { for (let i = 0; i < 520; i++) step(s, 1 / 60); } // one settled frame with tracks already laid
      }
      const dt = s.still ? 0 : Math.min(s.dt || 0, 0.05);
      if (dt) step(s, dt);

      // Workshop floor: faint tile grid with a taped figure-8 lane.
      const tile = 56 * sc;
      g.strokeStyle = rgba(s.ink, 0.07); g.lineWidth = 1;
      g.beginPath();
      for (let x = (W % tile) / 2; x < W; x += tile) { g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, H); }
      for (let y = (H % tile) / 2; y < H; y += tile) { g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); }
      g.stroke();
      g.strokeStyle = rgba(s.ink, 0.2); g.lineWidth = 3 * sc; g.setLineDash([22 * sc, 14 * sc]);
      g.beginPath();
      for (let i = 0; i <= 160; i++) { const p = course(s, (i / 160) * TAU); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
      g.stroke(); g.setLineDash([]);

      // Tyre tracks, fading.
      g.lineCap = 'butt';
      for (let i = 0; i < 4; i++) {
        for (const m of marks[i]) {
          const a = 0.38 * Math.max(0, 1 - m.age / 6);
          if (a <= 0.01 || !m.prev) continue;
          g.strokeStyle = rgba(s.ink, a * (m.x < W * 0.4 && m.y > H * 0.65 ? 0.5 : 1));
          g.lineWidth = 4 * sc;
          g.beginPath(); g.moveTo(m.prev.x, m.prev.y); g.lineTo(m.x, m.y); g.stroke();
        }
      }

      // Target marker under the pointer (the joystick demand).
      if (s.mx > -500) {
        g.strokeStyle = rgba(s.ink, 0.5); g.lineWidth = 1;
        g.beginPath(); g.arc(s.mx, s.my, 9, 0, TAU); g.moveTo(s.mx - 15, s.my); g.lineTo(s.mx - 5, s.my); g.moveTo(s.mx + 5, s.my); g.lineTo(s.mx + 15, s.my);
        g.moveTo(s.mx, s.my - 15); g.lineTo(s.mx, s.my - 5); g.moveTo(s.mx, s.my + 5); g.lineTo(s.mx, s.my + 15); g.stroke();
      }

      // The rover, drawn in its own frame.
      g.save(); g.translate(rv.x, rv.y); g.rotate(rv.th); g.scale(sc, sc);
      const hl = 38, hw = 30, cw = 22, wl = 30, ww = 13; // chassis half-length/half-width at wheel centres
      // Chassis rails and body.
      g.fillStyle = rgba(s.ink, 0.1); g.strokeStyle = rgba(s.ink, 0.9); g.lineWidth = 1.8; g.lineJoin = 'round';
      g.beginPath(); g.roundRect(-hl - 6, -hw + 8, 2 * hl + 12, 2 * hw - 16, 5); g.fill(); g.stroke();
      g.strokeStyle = rgba(s.ink, 0.55); g.lineWidth = 1;
      g.beginPath(); g.moveTo(-hl, -hw + 8); g.lineTo(-hl, hw - 8); g.moveTo(hl, -hw + 8); g.lineTo(hl, hw - 8); g.stroke();
      // Top plate: bolt holes and a controller board.
      g.strokeStyle = rgba(s.ink, 0.7); g.lineWidth = 1.2;
      g.beginPath(); g.roundRect(-hl + 8, -cw * 0.62, 2 * hl - 16, cw * 1.24, 3); g.stroke();
      g.fillStyle = rgba(s.ink, 0.6);
      for (const [bx, by] of [[-hl + 12, -cw * 0.62 + 4], [hl - 12, -cw * 0.62 + 4], [-hl + 12, cw * 0.62 - 4], [hl - 12, cw * 0.62 - 4]]) { g.beginPath(); g.arc(bx, by, 1.5, 0, TAU); g.fill(); }
      g.strokeStyle = rgba(s.ink, 0.6);
      g.beginPath(); g.rect(-hl + 14, -7, 18, 14); g.stroke();
      // Heading arrow on the plate, the one spot of accent.
      g.fillStyle = rgba(s.accent, 1);
      g.beginPath(); g.moveTo(hl - 4, 0); g.lineTo(hl - 18, -9); g.lineTo(hl - 18, -3.5); g.lineTo(-6, -3.5); g.lineTo(-6, 3.5); g.lineTo(hl - 18, 3.5); g.lineTo(hl - 18, 9); g.closePath(); g.fill();
      // Four mecanum wheels. Rollers are 45 degree slants; FL/BR lean one way, FR/BL the other, and they roll with the drive.
      const W4 = [[hl, -hw, 1], [hl, hw, -1], [-hl, -hw, -1], [-hl, hw, 1]];
      for (let i = 0; i < 4; i++) {
        const [wx, wy, lean] = W4[i];
        g.save(); g.translate(wx, wy);
        g.fillStyle = rgba(s.ink, 0.22); g.strokeStyle = rgba(s.ink, 0.9); g.lineWidth = 1.6;
        g.beginPath(); g.roundRect(-wl / 2, -ww / 2, wl, ww, 2.5); g.fill(); g.stroke();
        g.save(); g.beginPath(); g.rect(-wl / 2 + 1, -ww / 2 + 1, wl - 2, ww - 2); g.clip();
        g.strokeStyle = rgba(s.ink, 0.95); g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath();
        const sp = 7, off = ((rv.ph[i] % 1) + 1) % 1 * sp;
        for (let x = -wl / 2 - sp * 2 + off; x < wl / 2 + sp; x += sp) { g.moveTo(x - lean * ww * 0.45, -ww * 0.5); g.lineTo(x + lean * ww * 0.45, ww * 0.5); }
        g.stroke(); g.restore();
        g.restore();
      }
      g.restore();
    },
  };
}
