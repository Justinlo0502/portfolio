// @ts-nocheck
// Healfy's lifter: a low-bar powerlifting back squat in true side view, facing +x.
// Pose is solved every frame: the shin and thigh follow one depth value s(t), and
// the torso angle is whatever keeps the bar exactly over the midfoot.
// The bar points at the viewer, so the near plate is a big disc over the shoulder,
// with only the elbow showing below it.
import { TAU, lerp, clamp } from './h';
import { LEN, CLAY, mix, css, tones, down, up, ik, blob, seg, leg, torso, head, shoulder } from './body';

export const T = 4.2;
const D = Math.PI / 180;

// depth over one rep: [time, s, ds/dt]. Brace, 1.4 s down, bounce, drive, sticking point, lockout.
const KEYS = [
  [0, 0, 0], [0.6, 0, 0], [1.0, 0.2, 0.8], [1.65, 0.8, 0.85], [2.1, 1, 0],
  [2.42, 0.91, -0.68], [2.88, 0.72, -0.26], [3.3, 0.35, -1.05], [3.68, 0, 0], [4.2, 0, 0],
];
function sAt(t: number) {
  t = ((t % T) + T) % T;
  let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
  const [a, p, m] = KEYS[i], [b, q, n] = KEYS[i + 1], h = b - a, u = (t - a) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * m + (-2 * u3 + 3 * u2) * q + (u3 - u2) * h * n;
}
/** Squat depth, 0 = locked out, 1 = bottom. Below parallel when > PARALLEL. */
export const depth = (t: number) => clamp(sAt(t), 0, 1);

const MID = 0.035; // midfoot, ahead of the ankle
const BAR_T = 0.86, BAR_BACK = 0.054; // where the bar sits: along the torso, and behind its axis
const SHIN_TOP = 2 * D, SHIN_LOW = 33 * D, THIGH_TOP = -4 * D, THIGH_LOW = 98 * D;
export const PARALLEL = (90 * D - THIGH_TOP) / (THIGH_LOW - THIGH_TOP);
/** Height above the ground line of the top of the knee at the bottom. */
export const parallelY = (H: number) => (LEN.ankle + LEN.shin * Math.cos(SHIN_LOW) + 0.03) * H;

// Everything in H units, origin at the near ankle's ground point, y down.
function pose(s: number) {
  const sh = lerp(SHIN_TOP, SHIN_LOW, Math.sin((s * Math.PI) / 2) * 0.35 + s * 0.65); // knees open the descent a touch
  const th = lerp(THIGH_TOP, THIGH_LOW, s);
  const ankle = [0, -LEN.ankle], knee = up(ankle, LEN.shin, sh), hip = [knee[0] - LEN.thigh * Math.sin(th), knee[1] - LEN.thigh * Math.cos(th)];
  // bar.x = hip.x + a sin(lean) - b cos(lean) = MID
  const a = BAR_T * LEN.torso, b = BAR_BACK, lean = Math.asin((MID - hip[0]) / Math.hypot(a, b)) + Math.atan2(b, a);
  const neck = up(hip, LEN.torso, lean);
  const bar = [hip[0] + a * Math.sin(lean) - b * Math.cos(lean), hip[1] - a * Math.cos(lean) - b * Math.sin(lean)];
  return { ankle, knee, hip, neck, bar, lean };
}
// how far the loaded ends trail the middle of the bar (+ = down), from its acceleration
function whip(t: number) {
  const h = 0.11, y = (u) => pose(sAt(u)).bar[1], u = t - 0.04;
  const acc = (y(u + h) - 2 * y(u) + y(u - h)) / (h * h); // + = accelerating downwards
  const d = (((t - 3.68) % T) + T) % T; // the plates keep ringing for a moment after lockout
  return 0.011 * Math.tanh(-acc / 0.9) + 0.004 * Math.sin(d * TAU * 3) * Math.exp(-d * 5);
}

const P = (p, dx = 0, dy = 0) => [p[0] + dx, p[1] + dy];
const circle = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); };
const dot = (g, p, r, fill) => { g.beginPath(); circle(g, p[0], p[1], r); g.fillStyle = fill; g.fill(); };
const ring = (g, p, r, w, col) => { g.beginPath(); circle(g, p[0], p[1], r); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };

const R = 0.124; // 450 mm plate on a 175 cm lifter
// We stand a touch in front of him, so the sleeve end sits back from where the bar
// meets the traps: that bit of shaft shows, and his face stays clear of the plate.
const VIEW = [-0.028, 0.008];
function platePath(g, p, rot) {
  g.beginPath(); circle(g, p[0], p[1], R);
  for (let i = 0; i < 3; i++) { // grip slots: kidney-shaped holes, looking into the rest of the stack
    const a = rot + (i * TAU) / 3, w = 0.36;
    g.moveTo(p[0] + R * 0.76 * Math.cos(a - w), p[1] + R * 0.76 * Math.sin(a - w));
    g.arc(p[0], p[1], R * 0.76, a - w, a + w);
    g.arc(p[0] + R * 0.66 * Math.cos(a + w), p[1] + R * 0.66 * Math.sin(a + w), R * 0.1, a + w, a + w + Math.PI);
    g.arc(p[0], p[1], R * 0.56, a + w, a - w, true);
    g.arc(p[0] + R * 0.66 * Math.cos(a - w), p[1] + R * 0.66 * Math.sin(a - w), R * 0.1, a - w + Math.PI, a - w + TAU);
    g.closePath();
  }
}

// Upper arm and forearm as projected (the wide grip foreshortens them a little).
// Shoulder and grip both ride the torso, so the elbow hangs down and back, clear
// below the plate, and swings further back as he leans.
function armPose(sh, bar, lean) {
  const c = Math.cos(lean), n = Math.sin(lean), wr = [bar[0] - 0.014 * c - 0.018 * n, bar[1] - 0.014 * n + 0.018 * c];
  const [el] = ik(sh, wr, 0.172, 0.142, 1);
  return { sh, el, wr };
}
const UP = [[-0.12, 0.022, 0.024], [0.12, 0.037, 0.035], [0.45, 0.031, 0.029], [1.04, 0.019, 0.02]];
const FO = [[-0.06, 0.019, 0.02], [0.25, 0.024, 0.022], [1.0, 0.013, 0.013]];
function armShape(g, a, bar, skin, wrap, line) {
  seg(g, a.sh, a.el, UP, 1, skin); dot(g, a.sh, 0.033, skin);
  dot(g, a.el, 0.02, skin); seg(g, a.el, a.wr, FO, 1, skin);
  seg(g, P(a.wr, (a.el[0] - a.wr[0]) * 0.24, (a.el[1] - a.wr[1]) * 0.24), a.wr, [[0, 0.018, 0.017], [1.05, 0.015, 0.015]], 1, wrap); // wrist wrap
  fist(g, a, bar, skin, line);
}

function fist(g, a, bar, skin, line, outline) {
  const [x, y] = bar;
  blob(g, [P(a.wr, -0.014, 0), [x - 0.022, y - 0.006], [x - 0.008, y - 0.024], [x + 0.016, y - 0.022], [x + 0.027, y - 0.003], [x + 0.017, y + 0.014], P(a.wr, 0.013, 0.004)]);
  g.fillStyle = skin; g.fill();
  if (!line) return;
  g.strokeStyle = line; g.lineWidth = 0.0045; if (outline) g.stroke();
  g.beginPath();
  g.moveTo(x + 0.024, y - 0.004); g.quadraticCurveTo(x + 0.002, y - 0.017, x - 0.016, y - 0.009); // knuckle line
  g.moveTo(x + 0.014, y + 0.011); g.quadraticCurveTo(x, y + 0.001, x - 0.009, y + 0.008); // thumb
  g.stroke();
}

function liftShoe(g, an, body, sole, strap) {
  g.save(); g.translate(an[0], an[1]);
  const s = LEN.ankle;
  blob(g, [[-0.027, -0.016], [0.018, -0.02], [0.036, 0.002], [0.074, 0.012], [0.104, 0.022], [0.108, 0.031], [0.05, 0.032], [-0.03, 0.032], [-0.04, 0.022], [-0.034, -0.004]]);
  g.fillStyle = body; g.fill();
  g.beginPath(); g.moveTo(-0.042, 0.027); g.lineTo(0.108, 0.029); g.lineTo(0.105, s); g.lineTo(-0.042, s); g.closePath(); g.fillStyle = sole; g.fill();
  g.strokeStyle = strap; g.lineWidth = 0.009; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(0.012, -0.002); g.lineTo(0.052, 0.027); g.stroke();
  g.restore();
}

// Shorts in one piece, waist to mid-thigh, with the seat rounding out behind the hip.
function shorts(g, hip, knee, neck, fill) {
  const frame = (A, B) => { const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy); return { dx, dy, ux: dx / L, uy: dy / L }; };
  const tr = frame(hip, neck), th = frame(hip, knee);
  const T_ = (u, o) => [hip[0] + tr.dx * u - tr.uy * o, hip[1] + tr.dy * u + tr.ux * o]; // o + = belly side
  const H_ = (u, o) => [hip[0] + th.dx * u + th.uy * o, hip[1] + th.dy * u - th.ux * o]; // o + = front of thigh
  const out = (x, y, r) => { const m = Math.hypot(x, y); return [hip[0] + (x / m) * r, hip[1] + (y / m) * r]; };
  const seat = out(tr.uy - th.uy, th.ux - tr.ux, 0.072); // straight out of the back of the hip
  const under = out(-tr.ux - th.uy, th.ux - tr.uy, 0.068);
  blob(g, [T_(0.18, 0.05), T_(0.04, 0.054), H_(0.06, 0.055), H_(0.2, 0.056), H_(0.46, 0.048), H_(0.48, 0.002), H_(0.45, -0.043), H_(0.34, -0.049),
    under, seat, T_(0.1, -0.066), T_(0.18, -0.054), T_(0.19, 0)]);
  g.fillStyle = fill; g.fill();
}

// Knee sleeve: one outline round the bend, so it stays smooth from lockout to the bottom.
function sleeve(g, knee, hip, ankle, fill, stripe) {
  const dir = (A, B) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]); return [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; };
  const t = dir(hip, knee), n = dir(knee, ankle);
  const th = (d, o) => [knee[0] - t[0] * d + t[1] * o, knee[1] - t[1] * d - t[0] * o]; // d up the thigh, o + = front
  const sh = (d, o) => [knee[0] + n[0] * d + n[1] * o, knee[1] + n[1] * d - n[0] * o]; // d down the shin
  const quad = (a, b, c, d) => { g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); };
  const calf = lerp(0.006, 0.036, clamp((t[0] * n[0] + t[1] * n[1] + 0.55) / 0.8, 0, 1)); // folded away behind a deep bend
  // both cuffs meet the kneecap disc at its own radius, so there is no step at any angle
  g.beginPath(); quad(th(0.052, 0.04), th(0, 0.0335), th(0, -0.0335), th(0.052, -0.034)); g.fillStyle = fill; g.fill();
  g.beginPath(); quad(sh(0, 0.0335), sh(0.052, 0.027), sh(0.052, -calf), sh(0, -0.0335)); g.fill();
  dot(g, knee, 0.0335, fill);
  g.beginPath(); g.moveTo(...th(0.039, 0.0384)); g.lineTo(...th(0.039, -0.0339)); g.lineWidth = 0.009; g.lineCap = 'butt'; g.strokeStyle = stripe; g.stroke(); g.lineCap = 'round';
}

export default function draw(g, { x, y, H, t, ink, accent, fade = 0 }) {
  const c = tones(ink, accent, fade), f = (col) => css(mix(col, CLAY, fade));
  const acc = f(accent), inkC = f(ink), accFar = f(mix(accent, CLAY, 0.5));
  const s = sAt(t), p = pose(s), w = whip(t);
  const u = ((t % T) + T) % T;
  const brace = u < 1.0 ? Math.sin(Math.PI * clamp(u / 1.0, 0, 1)) ** 2 : 0; // big breath before the descent
  const { ankle, knee, hip, neck, bar, lean } = p;
  const sh = shoulder(hip, neck);
  const end = P(bar, VIEW[0], VIEW[1]), plate = P(end, 0, w), rot = -1.45 + s * 0.42 + w * 14;
  const far = (q) => P(q, 0.034, -0.007);

  g.save();
  g.translate(x - 0.015 * H, y); g.scale(H, H); g.lineCap = 'round'; g.lineJoin = 'round';

  // platform edge
  g.fillStyle = acc; g.fillRect(-0.27, 0, 0.56, 0.014);
  g.fillStyle = f(mix(accent, CLAY, 0.45)); g.fillRect(-0.27, 0.02, 0.56, 0.006);

  // far plate, peeking out behind, and the far arm
  const fp = P(plate, 0.036, -0.014);
  platePath(g, fp, rot); g.fillStyle = accFar; g.fill('evenodd');
  ring(g, fp, R * 0.93, 0.004, f(mix(ink, CLAY, 0.55)));
  armShape(g, armPose(P(sh, 0.028, -0.006), P(bar, 0.022, -0.008), lean), P(bar, 0.022, -0.008), c.skin2, c.kit2, null);

  // far leg
  leg(g, 1, far(hip), far(knee), far(ankle), 0, c, { far: true, bare: true });
  shorts(g, far(hip), far(knee), far(neck), c.kit2);
  sleeve(g, far(knee), far(hip), far(ankle), c.kit2, c.skin2);
  liftShoe(g, far(ankle), c.kit2, c.skin2, c.skin2);

  g.save(); // the shorts own everything below the waist
  {
    const ux = Math.sin(lean), uy = -Math.cos(lean), w0 = P(hip, ux * 0.03, uy * 0.03);
    g.beginPath(); g.moveTo(w0[0] - uy * 0.3, w0[1] + ux * 0.3); g.lineTo(w0[0] + uy * 0.3, w0[1] - ux * 0.3);
    g.lineTo(w0[0] + uy * 0.3 + ux * 0.6, w0[1] - ux * 0.3 + uy * 0.6); g.lineTo(w0[0] - uy * 0.3 + ux * 0.6, w0[1] + ux * 0.3 + uy * 0.6); g.clip();
  }
  torso(g, 1, hip, neck, { ...c, top: acc }, -0.12 - 0.3 * brace); // dark lifting singlet, one piece with the shorts
  g.restore();
  // lifting belt, square to the spine
  {
    const dx = (neck[0] - hip[0]) / LEN.torso, dy = (neck[1] - hip[1]) / LEN.torso;
    const at = (k, o) => [hip[0] + dx * k * LEN.torso - dy * o, hip[1] + dy * k * LEN.torso + dx * o]; // o + = belly side
    const front = 0.058 + 0.004 * brace;
    const quad = (a, b, col) => { g.beginPath(); g.moveTo(...at(a, front)); g.lineTo(...at(b, front)); g.lineTo(...at(b, -0.055)); g.lineTo(...at(a, -0.055)); g.closePath(); g.fillStyle = col; g.fill(); };
    quad(0.17, 0.4, f(mix(ink, CLAY, 0.42))); // leather, a step down from skin so the elbow doesn't melt into it
    quad(0.21, 0.222, acc); quad(0.348, 0.36, acc);
    g.beginPath(); g.moveTo(...at(0.19, 0.03)); g.lineTo(...at(0.38, 0.03)); g.lineWidth = 0.013; g.strokeStyle = acc; g.stroke(); // lever
  }

  leg(g, 1, hip, knee, ankle, 0, c, { bare: true });
  shorts(g, hip, knee, neck, acc);
  sleeve(g, knee, hip, ankle, acc, inkC);
  liftShoe(g, ankle, acc, inkC, inkC);

  const arm = armPose(sh, bar, lean);
  const neckLean = 0.14 + lean * 0.78, tilt = 0.08 + lean * 0.22 - 0.05 * brace;
  head(g, 1, neck, neckLean, tilt, c);
  armShape(g, arm, bar, c.skin, c.kit, c.line);

  // the shaft from his back out to the sleeve
  g.beginPath(); g.moveTo(...bar); g.lineTo(plate[0], plate[1]); g.lineWidth = 0.018; g.strokeStyle = acc; g.stroke();

  // near stack: the inner plates' edge, then the outer plate
  const inner = P(plate, 0.008, -0.004);
  dot(g, plate, R * 0.82, f(mix(accent, CLAY, 0.5))); // the slots look into the rest of the stack, not at his pale arm
  platePath(g, inner, rot); g.fillStyle = f(mix(accent, CLAY, 0.28)); g.fill('evenodd');
  platePath(g, plate, rot); g.fillStyle = acc; g.fill('evenodd');
  // rim and face linework
  ring(g, plate, R * 0.925, 0.0065, inkC);
  ring(g, plate, R * 0.845, 0.0022, inkC);
  ring(g, plate, R * 0.43, 0.0035, inkC);
  for (let i = 0; i < 3; i++) { // pressed ribs between the slots
    const a = rot + ((i + 0.5) * TAU) / 3;
    g.beginPath(); g.moveTo(plate[0] + R * 0.5 * Math.cos(a), plate[1] + R * 0.5 * Math.sin(a)); g.lineTo(plate[0] + R * 0.78 * Math.cos(a), plate[1] + R * 0.78 * Math.sin(a));
    g.lineWidth = 0.006; g.strokeStyle = inkC; g.stroke();
  }
  // collar, sleeve end and its bolt, on the bar's true centre line
  const hub = P(end, 0, w * 1.25);
  ring(g, hub, 0.023, 0.007, inkC);
  dot(g, hub, 0.0135, acc); ring(g, hub, 0.0135, 0.0035, inkC);
  dot(g, hub, 0.0045, inkC);
  g.restore();
}
