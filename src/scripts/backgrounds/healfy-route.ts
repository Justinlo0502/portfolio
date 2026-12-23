// @ts-nocheck  (plain canvas drawing)
// Healfy: the three things the app tracks, done by one athlete, over one heart-rate trace.
// Each figure lives in its own file and is a pure function of time; this file only
// places them and draws what they share (road, trace, depth line).
//   healfy-runner   a real gait cycle, with two chronophotograph echoes behind it
//   healfy-paddler  a dragon boat crew in time, Justin in the middle seat
//   healfy-lifter   a back squat, bar over midfoot; the dashed line lights up below parallel
// No pointer effect: the scene runs on its own and holds one frame under s.still.
import { TAU, clamp, smooth } from './h';
import { CLAY, mix, css } from './body';
import runner, { groundSpeed } from './healfy-runner';
import paddler from './healfy-paddler';
import lifter, { depth, PARALLEL, parallelY } from './healfy-lifter';

const BEAT = 60 / 150; // a working heart rate; the pen covers one beat's width in one beat
// P, Q, R, S, T as gaussians over one beat (b in 0..1).
const ecg = (time) => {
  const b = (((time % BEAT) + BEAT) % BEAT) / BEAT;
  const G = (c, w) => Math.exp(-((b - c) * (b - c)) / (2 * w * w));
  return 0.12 * G(0.14, 0.045) - 0.14 * G(0.33, 0.014) + G(0.38, 0.016) - 0.26 * G(0.43, 0.018) + 0.28 * G(0.68, 0.06);
};
const line = (g, x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

// Where everything stands on the two artboards (see BOARD_WIDE and BOARD_TALL in scenes.ts).
// Both leave the bottom left clear, where a project page sets its title.
const WIDE = { run: [262, 400, 262], boat: [735, 400, 205], lift: [1268, 400, 282], road: [20, 352], trace: [560, 1420, 520, 46] };
const TALL = { run: [140, 352, 158], boat: [196, 152, 101], lift: [296, 352, 158], road: [10, 200], trace: [10, 380, 398, 22] };

export default function scene() { return {
  draw(s) {
    const { g, W, H, still } = s, t = still ? 2.12 : s.t;
    // Behind words the whole print goes dark on the field, so pale copy stays readable over it.
    const accent = s.quiet ? mix(CLAY, s.accent, 0.8) : s.accent, ink = s.quiet ? mix(CLAY, s.accent, 0.3) : s.ink;
    const B = W < 700 ? TALL : WIDE;
    // Any other box scales the nearest board to fit.
    const [bw, bh] = B === TALL ? [390, 470] : [1440, 600], k = Math.min(W / bw, H / bh);
    g.save(); g.translate((W - bw * k) / 2, (H - bh * k) / 2); g.scale(k, k);

    // Heart rate: a pen sweeping left to right over its own fading trail.
    const [tx0, tx1, ty, amp] = B.trace, span = tx1 - tx0, pps = (B === TALL ? 46 : 88) / BEAT;
    const pen = tx0 + ((t * pps) % span), GAP = span * 0.05;
    g.lineWidth = B === TALL ? 1.5 : 2.2;
    const y = (x) => ty - amp * ecg(t - ((((pen - x) % span) + span) % span) / pps);
    // Fresh stroke up to the pen, a blank gap ahead of it, then the last pass fading out.
    for (const [a, b] of [[tx0, pen], [pen + GAP, tx1]]) {
      for (let x = a; x < b; x += 24) {
        const back = (((pen - x) % span) + span) % span;
        g.strokeStyle = css(mix(accent, CLAY, 0.92 * smooth(clamp((back / span - 0.25) / 0.75, 0, 1))));
        g.beginPath(); g.moveTo(x, y(x));
        for (let q = x + 1; q < Math.min(b, x + 24.5); q++) g.lineTo(q, y(q));
        g.stroke();
      }
    }
    g.fillStyle = css(accent); g.beginPath(); g.arc(pen, ty - amp * ecg(t), B === TALL ? 2.6 : 4.2, 0, TAU); g.fill();

    // The road, moving at exactly the speed of the planted foot.
    {
      const [x, y, h] = B.run, [r0, r1] = B.road, gap = 0.36 * h, off = (((-t * groundSpeed(h)) % gap) + gap) % gap;
      g.strokeStyle = css(mix(accent, CLAY, 0.25)); g.lineWidth = Math.max(1.4, h * 0.009); line(g, r0, y + 1, r1, y + 1);
      g.strokeStyle = css(mix(ink, CLAY, 0.45)); g.lineWidth = Math.max(1.2, h * 0.012);
      for (let q = r0 + off; q < r1; q += gap) line(g, q, y + 0.055 * h, Math.min(r1, q + 0.17 * h), y + 0.055 * h);
      // Echoes stand where he was, in the pose he was in.
      for (const [d, fade] of [[0.5, 0.9], [0.25, 0.78]]) runner(g, { x: x - d * h, y, H: h, t: t - (d * h) / groundSpeed(h), ink, accent, fade });
      runner(g, { x, y, H: h, t, ink, accent });
    }

    paddler(g, { x: B.boat[0], y: B.boat[1], H: B.boat[2], t, ink, accent });

    {
      const [x, y, h] = B.lift, below = smooth(clamp((depth(t) - PARALLEL + 0.1) / 0.1, 0, 1)), py = y - parallelY(h);
      g.setLineDash([h * 0.022, h * 0.022]); g.lineWidth = Math.max(1, h * 0.007);
      g.strokeStyle = css(mix(CLAY, ink, 0.3 + 0.7 * below));
      line(g, x - 0.42 * h, py, x - 0.24 * h, py); line(g, x + 0.24 * h, py, x + 0.36 * h, py); g.setLineDash([]);
      lifter(g, { x, y, H: h, t, ink, accent });
    }
    g.restore();
  },
}; }
