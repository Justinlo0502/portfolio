// @ts-nocheck
// Healfy runner: a recreational distance runner, side view, running on the spot.
// Phase p: 0 = near foot strikes (midfoot), DUTY = toe off; the far leg is half a
// cycle behind. Stance is solved by IK to a shoe that rides the ground at constant
// speed (no slip); swing is a spline through running-gait joint angles that leaves
// and lands with the stance's own velocities. All geometry below is in units of H.
import { TAU, clamp } from './h';
import { LEN, tones, down, up, ik, blob, leg, arm, torso, head, shoulder } from './body';

export const T = 0.72;                 // one stride (two steps), ~167 spm
const DUTY = 0.32;                     // share of the cycle each foot is down
const TRAVEL = 0.43;                   // ground covered under the foot in one stance
export const groundSpeed = (H) => (TRAVEL * H) / (DUTY * T); // px/s, ground moves -x

const D = Math.PI / 180;
const wrap = (p) => ((p % 1) + 1) % 1;
const sstep = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// Cubic Hermite segment, u in 0..1, slopes per unit u.
const herm = (v0, v1, m0, m1, u) => { const a = u * u, b = a * u; return v0 * (2 * b - 3 * a + 1) + m0 * (b - 2 * a + u) + v1 * (3 * a - 2 * b) + m1 * (b - a); };
// Spline through [p, value] keys with given end slopes (per unit p).
function spline(keys, m0, m1, p) {
  let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const slope = (j) => j === 0 ? m0 : j === keys.length - 1 ? m1 : (keys[j + 1][1] - keys[j - 1][1]) / (keys[j + 1][0] - keys[j - 1][0]);
  const [a, va] = keys[i], [b, vb] = keys[i + 1], h = b - a;
  return herm(va, vb, slope(i) * h, slope(i + 1) * h, clamp((p - a) / h, 0, 1));
}

// Hip height above ground, once per step: sinks to midstance, peaks mid-flight.
function hipHeight(p) {
  const u = wrap(p * 2);
  const K = [[-0.18, 0.536], [0, 0.516], [0.3, 0.491], [0.64, 0.498], [0.82, 0.536], [1, 0.516], [1.3, 0.491]];
  return spline(K.slice(1, 6), (K[2][1] - K[0][1]) / (K[2][0] - K[0][0]), (K[6][1] - K[4][1]) / (K[6][0] - K[4][0]), u);
}
// Pelvis rotation: each hip swings a little forward to land, back to push off.
const hipAt = (p) => [0.016 * Math.cos(TAU * (p + 0.1)), -hipHeight(p)];

// Planted foot. The ball (then, late in push-off, the toe tip) travels back linearly.
const BX = 0.062, SOLE = LEN.ankle, TIP = 0.046;
function stanceFoot(p) {
  const w = clamp((p / DUTY - 0.42) / 0.58, 0, 1);        // heel rise
  const a = herm(0, 60, 0, 80, w) * D;
  const toe = -5 * D * Math.log(Math.exp(-a / (5 * D)) + Math.exp(-9)); // toes stay flat up to ~45 deg
  const ground = 0.09 + BX - TRAVEL * (p / DUTY);          // ball position had it stayed down
  const tilt = Math.max(0, a - toe);
  const ball = [ground + TIP * (1 - Math.cos(tilt)), -TIP * Math.sin(tilt)];
  const c = Math.cos(a), s = Math.sin(a);
  return { ankle: [ball[0] - (BX * c - SOLE * s), ball[1] - (BX * s + SOLE * c)], a, toe };
}
function stance(p) {
  const hip = hipAt(p), f = stanceFoot(p);
  const [knee, ankle] = ik(hip, f.ankle, LEN.thigh, LEN.shin, 1);
  const th = Math.atan2(knee[0] - hip[0], knee[1] - hip[1]);
  const kn = th - Math.atan2(ankle[0] - knee[0], ankle[1] - knee[1]);
  return { th: th / D, kn: kn / D, a: f.a / D, toe: f.toe / D };
}

// Swing: thigh from vertical, knee flexion, sole angle (+ toes down), in degrees.
const SW = {
  th: [[0.41, -27], [0.51, -13], [0.63, 17], [0.74, 49], [0.83, 57], [0.92, 42]],
  kn: [[0.41, 68], [0.51, 116], [0.63, 136], [0.74, 103], [0.83, 70], [0.92, 30]],
  a: [[0.41, 70], [0.51, 66], [0.63, 52], [0.74, 24], [0.83, 9], [0.92, -3]],
};
const E = 1e-4, S0 = stance(0), S1 = stance(DUTY), S0b = stance(E), S1b = stance(DUTY - E);
const swingKeys = {}, slopeOut = {}, slopeIn = {};
for (const k of ['th', 'kn', 'a']) {
  swingKeys[k] = [[DUTY, S1[k]], ...SW[k], [1, S0[k]]];
  slopeOut[k] = (S1[k] - S1b[k]) / E; slopeIn[k] = (S0b[k] - S0[k]) / E;
}

function legPose(p) {
  p = wrap(p);
  const hip = hipAt(p);
  let th, kn, a, toe;
  if (p <= DUTY) ({ th, kn, a, toe } = stance(p));
  else {
    [th, kn, a] = ['th', 'kn', 'a'].map((k) => spline(swingKeys[k], slopeOut[k], slopeIn[k], p));
    toe = S1.toe * (1 - sstep((p - DUTY) / 0.14));
  }
  const knee = down(hip, LEN.thigh, th * D);
  return { hip, knee, ankle: down(knee, LEN.shin, (th - kn) * D), a: a * D, toe: toe * D };
}

export default function draw(g, { x, y, H, t, ink, accent, fade = 0 }) {
  const p = wrap(t / T), c = tones(ink, accent, fade);
  const P = (q) => [x + q[0] * H, y + q[1] * H];
  const step = Math.cos(TAU * 2 * (p - 0.15));               // once per step, +1 at midstance
  const lean = (9 + 1.2 * step) * D;
  const hip = P([0, -hipHeight(p)]);
  const neck = up(hip, LEN.torso * H, lean);

  // Arms counter the legs: hand drives up towards the chest, back past the hip.
  const armPose = (q) => {
    const swing = Math.cos(TAU * (q - 0.34));                // +1 = this arm fully forward
    const sh0 = shoulder(hip, neck), sh = [sh0[0] + 0.014 * swing * H, sh0[1]];
    const u = (-14 + 34 * swing) * D, f = u + (88 + 17 * Math.cos(TAU * (q - 0.38))) * D;
    const el = down(sh, LEN.upper * H, u);
    return [sh, el, down(el, LEN.fore * H, f)];
  };
  // [share of the thigh, distance from its axis, + = front]
  const thighFrame = (h, k) => { const dx = k[0] - h[0], dy = k[1] - h[1], n = Math.hypot(dx, dy); return (s, w) => [h[0] + dx * s + (dy / n) * w * H, h[1] + dy * s - (dx / n) * w * H]; };
  const drawLeg = (q, far) => {
    const L = legPose(q);
    const h = P(L.hip), k = P(L.knee);
    leg(g, H, h, k, P(L.ankle), L.a, c, { far, toe: L.toe, bare: true });
    // split running shorts, drawn here so the hem can flick as the thigh swings
    const f = Math.sin(TAU * 2 * q - 0.6);
    const th = thighFrame(h, k), b = 0.47 - 0.012 * f;
    g.beginPath(); g.moveTo(...th(-0.1, 0.034)); g.quadraticCurveTo(...th(0.12, 0.062), ...th(0.47, 0.054)); g.lineTo(...th(b, -0.05 - 0.008 * f));
    g.quadraticCurveTo(...th(0.12, -0.062), ...th(-0.1, -0.046)); g.closePath(); g.fillStyle = far ? c.kit2 : c.kit; g.fill();
  };

  arm(g, H, ...armPose(p + 0.5), c, { far: true });
  drawLeg(p + 0.5, true);

  // seat of the shorts, joining the two legs
  const at = (dx, dy) => [hip[0] + dx * H, hip[1] + dy * H];
  blob(g, [at(-0.04, -0.05), at(0.04, -0.05), at(0.046, -0.01), at(0.036, 0.03), at(0.0, 0.05), at(-0.046, 0.012)]);
  g.fillStyle = c.kit; g.fill();
  drawLeg(p, false);
  { // front of the shorts in one line from waist to hem, whichever way the thigh points
    const L = legPose(p), th = thighFrame(P(L.hip), P(L.knee));
    const wst = (s, w) => { const q = up(hip, s * H, lean); return [q[0] + w * H, q[1]]; };
    g.beginPath(); g.moveTo(...wst(0.06, 0.042)); g.quadraticCurveTo(...wst(-0.035, 0.056), ...th(0.47, 0.054)); g.lineTo(...th(0.4, 0)); g.lineTo(...wst(0.06, 0)); g.closePath();
    g.fillStyle = c.kit; g.fill();
  }

  torso(g, H, hip, neck, { ...c, top: c.kit }, 0.12); // the crew's dark club singlet, as on the paddler
  // club hoop round the chest of the singlet (edges follow body.ts's torso outline)
  const on = (s, w) => { const q = up(hip, s * LEN.torso * H, lean); return [q[0] + (w - 0.007 * Math.sin(Math.PI * s)) * H, q[1]]; };
  g.beginPath(); g.moveTo(...on(0.49, -0.05)); g.quadraticCurveTo(...on(0.54, 0.01), ...on(0.56, 0.059));
  g.lineTo(...on(0.64, 0.065)); g.quadraticCurveTo(...on(0.62, 0.01), ...on(0.58, -0.0565)); g.closePath();
  g.fillStyle = c.top; g.fill();
  // loose singlet hem, lifting behind with each step
  const fl = Math.sin(TAU * 2 * p - 1.1), fl2 = Math.sin(TAU * 4 * p);
  const along = (s, w) => { const q = up(hip, s * H, lean); return [q[0] + w * H, q[1]]; };
  blob(g, [along(0.085, -0.04), along(0.035, 0.0), along(0.0, 0.043), along(-0.016, 0.004), along(-0.014 + 0.008 * fl, -0.052 - 0.006 * fl2), along(0.012 + 0.01 * fl, -0.064 - 0.007 * fl)]);
  g.fillStyle = c.kit; g.fill();
  g.beginPath(); g.moveTo(...along(0.0, 0.043)); g.quadraticCurveTo(...along(-0.024, -0.002), ...along(0.0 + 0.009 * fl, -0.06 - 0.007 * fl)); // its edge, a thin gap in the print
  g.strokeStyle = c.line; g.lineWidth = 0.0045 * H; g.stroke();

  head(g, H, neck, lean * 0.6, (3 + 1.2 * step) * D, c);
  arm(g, H, ...armPose(p), c);
}
