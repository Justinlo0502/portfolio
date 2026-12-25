// @ts-nocheck  (plain canvas drawing)
// Healfy's paddler: the bow section of a dragon boat, three paddlers in time.
// y is the waterline, x the centre of the group; the boat runs to the right.
//
// The PADDLE leads. While it is buried the blade moves back at exactly the
// water's speed; torso and shoulders are keyed to it and the arms are solved
// from the shoulders to the two grips. Lengths are fractions of H, y up from
// the waterline, until P() turns them into pixels.
import { TAU, lerp, clamp } from './h';
import { CLAY, LEN, arm, blob, css, head, ik, leg, mix, tones, torso, up } from './body';

export const T = 1.0; // 60 strokes a minute
const V = 1.06; // boat speed, H per second
export const waterSpeed = (H: number) => V * H;
export const extent = { left: -1.8, right: 1.82, top: 0.9, bottom: 0.27 };

// Periodic C2 cubic spline through [u, value] keys: no velocity or acceleration jumps.
function spline(keys: number[][]) {
  const n = keys.length, x = (i) => keys[i % n][0] + Math.floor(i / n), v = (i) => keys[i % n][1];
  const A = keys.map(() => new Array(n + 1).fill(0));
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, h0 = x(p + 1) - x(p), h1 = x(i + 1) - x(i);
    A[i][p] += h0; A[i][i] += 2 * (h0 + h1); A[i][(i + 1) % n] += h1;
    A[i][n] = 6 * ((v(i + 1) - v(i)) / h1 - (v(i) - v(p)) / h0);
  }
  for (let i = 0; i < n; i++) for (let r = 0; r < n; r++) if (r !== i) { // diagonally dominant, no pivoting needed
    const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c];
  }
  const m = (i) => A[i % n][n] / A[i % n][i % n];
  return (u: number) => {
    u -= Math.floor(u); if (u < keys[0][0]) u += 1;
    let i = n - 1; while (u < x(i)) i--;
    const h = x(i + 1) - x(i), a = (x(i + 1) - u) / h, b = 1 - a;
    return a * v(i) + b * v(i + 1) + ((a * a * a - a) * m(i) + (b * b * b - b) * m(i + 1)) * h * h / 6;
  };
}

// --- the stroke. u = 0 the blade tip touches, 0.11 buried, 0.45 at the hip, 0.53 clear.
const D = Math.PI / 180;
const tipY = spline([[0, 0], [0.055, -0.14], [0.12, -0.243], [0.22, -0.258], [0.34, -0.25], [0.43, -0.185], [0.53, 0.0], [0.61, 0.036], [0.72, 0.022], [0.84, 0.03], [0.93, 0.05]]);
const angle = spline([[0, 19], [0.12, 11.5], [0.26, -3], [0.4, -20], [0.52, -33], [0.63, -29], [0.75, 2], [0.85, 26], [0.93, 29]]);
const lean = spline([[0, 40.5], [0.12, 38.5], [0.28, 31], [0.42, 20], [0.53, 12], [0.64, 15], [0.76, 31], [0.88, 44]]);
const turn = spline([[0, 0.45], [0.12, 0.55], [0.3, 0.1], [0.44, -0.7], [0.56, -1], [0.68, -0.4], [0.84, 0.95]]); // + = near shoulder forward
const dip = spline([[0, 0.012], [0.12, 0.053], [0.28, 0.062], [0.44, 0.03], [0.57, -0.02], [0.7, -0.018], [0.9, 0.006]]);  // leaning out over the blade
const lift = spline([[0, 0.7], [0.14, 0], [0.4, 0], [0.62, 0.4], [0.76, 1], [0.9, 1]]); // top shoulder rises to carry the paddle forward
const IN = -0.03, OUT = 0.5, XC = 0.557; // blade locked to the water between IN and OUT
function bladeX(u: number) { // centre of the blade ahead of the seat
  u -= Math.floor(u); if (u > 1 + IN) u -= 1;
  const x = XC - V * T * u; if (u <= OUT) return x;
  const L = 1 + IN - OUT, s = (u - OUT) / L; // same drift plus a quintic, so speed and acceleration match at both ends
  return x + V * T * s * s * s * (10 - 15 * s + 6 * s * s);
}
const PAD = 0.655, BLADE = 0.235, LOW = 0.305; // paddle length, blade, lower grip from the tip
const HAND = 0.026, HIP = 0.195;
const surge = (u) => 0.014 * Math.sin(TAU * (u - 0.2)), heave = (u) => 0.005 * Math.sin(TAU * (u - 0.08));

// Joints of one paddler whose seat is at `seat`. Everything in H units, y up.
export function pose(u: number, seat = 0) {
  const a = angle(u) * D, l = lean(u) * D, tw = turn(u), dx = Math.sin(a), dy = -Math.cos(a);
  const hip = [seat + surge(u), HIP + heave(u)];
  const tip = [seat + bladeX(u) + 0.118 * dx, tipY(u)], on = (s) => [tip[0] - dx * s, tip[1] - dy * s];
  const low = on(LOW), top = on(PAD), sl = Math.sin(l), cl = Math.cos(l);
  const neck = [hip[0] + LEN.torso * sl, hip[1] + LEN.torso * cl];
  const mid = [hip[0] + 0.86 * LEN.torso * sl, hip[1] + 0.86 * LEN.torso * cl];
  const near = [mid[0] + tw * 0.05 * cl, mid[1] - tw * 0.05 * sl * 0.6 - dip(u)];
  const far = [mid[0] - tw * 0.012 * cl + 0.006, mid[1] + 0.3 * dip(u) + 0.018 * lift(u)];
  const f = (p) => [p[0], -p[1]], q = LEN.fore + HAND; // ik wants y down
  const [ne, ng] = ik(f(near), f(low), LEN.upper, q, NB),
    // the top elbow points away from us, so the arm is foreshortened rather than folded up behind the head
    r = Math.hypot(far[0] - top[0], far[1] - top[1]) / (0.93 * (LEN.upper + q)), fs = (r + 1 - Math.hypot(r - 1, 0.07)) / 2, // = min(r, 1), eased
    [fe, fg] = ik(f(far), f(top), LEN.upper * fs, q * fs, FB);
  const wr = (e, h) => [lerp(e[0], h[0], LEN.fore / q), -lerp(e[1], h[1], LEN.fore / q)];
  return { a, l, hip, neck, tip, low, top, near, far, nearElbow: f(ne), farElbow: f(fe), nearWrist: wr(ne, ng), farWrist: wr(fe, fg), nearGrip: f(ng), farGrip: f(fg) };
}
const NB = -1, FB = 1;

// --- the dragon, in hundredths of H, y down, origin on the waterline at the stem
let art = null;
const dragon = () => art ??= Object.fromEntries(Object.entries({
  neck: 'M-34,-15 C-16,-16 -3,-19 0,-30 C2,-38 1,-44 3,-50 L22,-36 C24,-27 27,-14 14,0 L-34,0 Z',
  belly: 'M14,0 C27,-14 24,-27 22,-36 L14,-35 C17,-26 18,-13 5,0 Z',
  ribs: 'M10,-30 L30,-31 M10,-24 L30,-24.5 M9,-18 L30,-17 M6,-12 L30,-9.5 M3,-6 L26,-2.5',
  mane: 'M14,-66 C4,-72 -4,-71 -12,-66 C-6,-66 -3,-64 -1,-61 C-9,-62 -15,-59 -19,-52 C-13,-55 -8,-54 -4,-51 C-11,-49 -15,-44 -16,-37 C-11,-42 -6,-43 -1,-41 C-7,-37 -10,-31 -10,-24 C-6,-30 -1,-32 4,-32 L16,-40 Z',
  horn: 'M9,-63 C2,-73 -5,-79 -19,-80 C-9,-84 8,-80 17,-66 Z',
  horn2: 'M16,-65 C13,-76 8,-83 -3,-88 C10,-88 20,-80 23,-67 Z',
  mouth: 'M18,-46 L46,-54 L44,-41 L24,-36 Z',
  tongue: 'M20,-42 C28,-41 32,-45.5 37,-45.5 C41,-45.5 42,-47 44,-48.5 C44,-43 40,-42 36,-41 C30,-39 24,-38 20,-39 Z',
  skull: 'M2,-48 C0,-58 6,-65 14,-67 C18,-72 26,-71 28,-66 C31,-61 35,-61 39,-63 C44,-68 53,-65 52,-58 C52,-54 50,-52 47,-51 C41,-54 35,-53 30,-49 C27,-46 24,-43 19,-42 C26,-39 33,-37 39,-39 C42,-40 44,-41 47,-42 C48,-36 42,-31 35,-30 C26,-29 17,-31 12,-34 C5,-38 3,-42 2,-48 Z',
  fangs: 'M46,-52 L45,-45 L41.5,-53 Z M37,-53 L35.5,-48.5 L33,-51.5 Z M41,-39 L41.5,-45 L37.5,-39 Z M33,-38 L33,-42 L29.5,-38.5 Z',
  brow: 'M10,-64 C16,-71 27,-69 34,-59 C29,-61 26,-61.5 23,-62 C18,-63 14,-62 10,-64 Z',
  eye: 'M17,-61.5 C21,-62 26,-60.5 30,-58 C27,-55 20,-55.5 17,-61.5 Z',
  pupil: 'M23.5,-61 C25.5,-60.5 26,-57.5 24.5,-56.3 C22,-56.5 21.5,-60 23.5,-61 Z',
  frill: 'M14,-51 C7,-55 1,-53 -4,-48 C1,-48 4,-46 5,-44 C1,-43 -2,-40 -3,-36 C2,-39 8,-39 14,-41 C17,-44 17,-49 14,-51 Z',
  beard: 'M34,-30 C36,-24 34,-19 29,-15 C30,-20 29,-22 27,-24 C27,-19 24,-16 20,-14 C22,-20 21,-26 19,-31 Z',
  whisker: 'M48,-58 C56,-57 60,-63 57,-70',
  nostril: 'M45,-62 C47,-64 50,-62 49,-60 C47,-59 45,-60 45,-62 Z',
}).map(([k, d]) => [k, new Path2D(d)]));

export default function draw(g, { x, y, H, t, ink, accent, fade = 0 }) {
  const u = t / T - Math.floor(t / T), sx = surge(u), hv = heave(u);
  const P = (p) => [x + p[0] * H, y - p[1] * H];
  const f = (c, k = 0) => css(mix(mix(c, CLAY, k), CLAY, fade));
  const X0 = x + extent.left * H, W = (extent.right - extent.left) * H;
  const seats = [-0.95, -0.37, 0.21], ours = 1;
  const crew = seats.map((s, i) => ({ s, p: pose(u, s), c: tones(ink, accent, 1 - (1 - fade) * (i === ours ? 1 : 0.74)), k: i === ours ? 0 : 0.26, me: i === ours }));
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';

  // below the surface: hull and blades as a faint tone
  g.save(); g.beginPath(); g.rect(X0, y, W, 0.4 * H); g.clip();
  hull(true);
  for (const m of crew) paddle(m, f(accent, 0.62), f(accent, 0.62), null);
  g.restore();

  water();

  // above the surface
  g.save(); g.beginPath(); g.rect(X0 - H, y - 2 * H, W + 2 * H, 2 * H); g.clip();
  for (const m of crew) body(m);
  bow(); hull(false);
  for (const m of crew) { paddle(m, f(accent, m.k * 0.7), f(accent, m.k * 0.7), f(ink, 0.12 + m.k), f(ink, 0.55)); lowArm(m); }
  g.restore();
  wake(); for (const m of crew) splash(m);
  g.restore();

  function body({ p, c, me }) {
    const hip = P(p.hip), neck = P(p.neck);
    // legs braced forward into the boat, mostly behind the hull
    leg(g, H, hip, P([p.hip[0] + 0.235, p.hip[1] + 0.045]), P([p.hip[0] + 0.33, p.hip[1] - 0.18]), 0, { ...c, skin: c.skin2 }, { shorts: 0.62 });
    arm(g, H, P(p.far), P(p.farElbow), P(p.farWrist), c, { far: true, fist: false });
    torso(g, H, hip, neck, { ...c, top: me ? c.kit : f(accent, 0.3) }, 0.35 + 0.5 * p.l);
    { // seat of the shorts: rounds the hip into the small of the back, down behind the gunwale
      const dx = neck[0] - hip[0], dy = neck[1] - hip[1], b = (px, py) => [hip[0] + px * H, hip[1] - py * H];
      const at = (k, o) => [hip[0] + dx * k - (dy / LEN.torso) * o, hip[1] + dy * k + (dx / LEN.torso) * o]; // o + = belly side
      blob(g, [at(0.36, -0.052), at(0.2, -0.062), b(-0.066, 0.012), b(-0.066, -0.03), b(-0.04, -0.075), b(0.06, -0.075), b(0.1, 0.04), at(0.2, 0.05), at(0.36, 0.03)]);
      g.fillStyle = c.kit; g.fill();
    }
    const tilt = 0.06 + 0.22 * (p.l - 0.25);
    head(g, H, neck, p.l * 0.8, tilt, c, { visor: me, shades: true });
    if (!me) cap(neck, p.l * 0.8, tilt, c);
  }

  function cap(neck, ln, tilt, c) { // same frame as head()
    const q = up(neck, 0.062 * H, ln * 0.7 + 0.12);
    g.save(); g.translate(q[0], q[1]); g.rotate(tilt); g.scale(H, H); g.translate(0.01, -0.034);
    blob(g, [[-0.057, -0.018], [-0.057, -0.045], [-0.03, -0.073], [0.008, -0.079], [0.04, -0.064], [0.053, -0.034], [0.0, -0.03]]);
    g.fillStyle = c.top; g.fill();
    g.strokeStyle = c.top; g.lineWidth = 0.011; g.beginPath(); g.moveTo(0.04, -0.034); g.quadraticCurveTo(0.075, -0.037, 0.1, -0.023); g.stroke();
    g.restore();
  }

  function paddle({ p }, blade, shaft, mark, edge) {
    const [tx, ty] = P(p.tip);
    g.save(); g.translate(tx, ty); g.rotate(-p.a); g.scale(H, H); // tip at the origin, shaft up along -y
    g.strokeStyle = shaft; g.lineWidth = 0.0165; g.beginPath(); g.moveTo(0, -BLADE + 0.02); g.lineTo(0, -PAD); g.stroke();
    g.lineWidth = 0.02; g.beginPath(); g.moveTo(-0.021, -PAD); g.lineTo(0.021, -PAD); g.stroke();
    g.beginPath(); g.moveTo(-0.043, -0.004); g.quadraticCurveTo(0, 0.004, 0.043, -0.004);
    g.lineTo(0.041, -0.15); g.bezierCurveTo(0.04, -0.2, 0.014, -0.205, 0.009, -BLADE - 0.012); g.lineTo(-0.009, -BLADE - 0.012);
    g.bezierCurveTo(-0.014, -0.205, -0.04, -0.2, -0.041, -0.15); g.closePath();
    if (edge) { g.strokeStyle = edge; g.lineWidth = 0.011; g.stroke(); } // light rim, so carbon reads over a dark singlet
    g.fillStyle = blade; g.fill();
    if (mark) { g.fillStyle = mark; g.beginPath(); g.moveTo(-0.041, -0.12); g.lineTo(0.041, -0.145); g.lineTo(0.041, -0.158); g.lineTo(-0.041, -0.133); g.fill(); }
    g.restore();
  }

  function fist(at, a, skin, top) { // fingers wrapped across the shaft
    const q = P(at); g.save(); g.translate(q[0], q[1]); g.rotate(-a); g.scale(H, H);
    g.fillStyle = skin; g.beginPath(); g.ellipse(0, top ? 0.004 : 0, top ? 0.03 : 0.026, 0.021, 0, 0, TAU); g.fill(); g.restore();
  }

  function lowArm({ p, c }) {
    fist(p.top, p.a, c.skin2, true);
    arm(g, H, P(p.near), P(p.nearElbow), P(p.nearWrist), c, { fist: false });
    fist(p.low, p.a, c.skin);
  }

  function hullPath() {
    const b = (px, py) => [x + (px + sx) * H, y - (py + hv) * H];
    g.beginPath(); g.moveTo(...b(-1.8, 0.15)); g.lineTo(...b(0.6, 0.15)); g.quadraticCurveTo(...b(0.95, 0.152), ...b(1.12, 0.175));
    g.lineTo(...b(1.32, 0)); g.quadraticCurveTo(...b(1.1, -0.075), ...b(0.6, -0.08)); g.lineTo(...b(-1.8, -0.08)); g.closePath();
    return b;
  }
  function fadeOut(k, c) { // the rest of the boat runs out of frame at the stern
    const q = g.createLinearGradient(X0, 0, X0 + 0.6 * H, 0), m = mix(mix(c, CLAY, k), CLAY, fade);
    q.addColorStop(0, `rgba(${m},0)`); q.addColorStop(1, `rgba(${m},1)`); return q;
  }
  function hull(under) {
    g.save(); const b = hullPath();
    if (under) { g.fillStyle = fadeOut(0.8, ink); g.fill(); g.restore(); return; }
    g.fillStyle = fadeOut(0.5, ink); g.fill(); g.clip();
    // painted scales, two and a half rows
    g.strokeStyle = fadeOut(0.92, ink); g.lineWidth = 0.011 * H;
    const w = 0.088; g.beginPath();
    for (let r = 0; r < 3; r++) for (let i = 0; i < 38; i++) {
      const cx = -1.8 + (i + (r % 2) / 2) * w; if (cx > 1.2) continue;
      const q = b(cx, 0.096 - r * 0.042); g.moveTo(q[0] + 0.044 * H, q[1]); g.arc(q[0], q[1], 0.044 * H, 0, Math.PI);
    }
    g.stroke(); g.restore();
    g.strokeStyle = fadeOut(0, accent); g.lineWidth = 0.02 * H;
    g.beginPath(); g.moveTo(...b(-1.8, 0.145)); g.lineTo(...b(0.6, 0.145)); g.quadraticCurveTo(...b(0.95, 0.147), ...b(1.12, 0.17)); g.stroke();
  }

  function bow() {
    const a = dragon(), fl = (k, c) => { g.fillStyle = c; g.fill(a[k]); };
    g.save(); g.translate(x + (1.2 + sx) * H, y - hv * H); g.scale(H / 100, H / 100);
    // eyes, horns and mane are painted flat, like the carved heads on the race boats
    fl('horn2', f(ink, 0.42)); fl('mane', f(accent)); fl('neck', f(ink, 0.5));
    g.save(); g.clip(a.neck); g.strokeStyle = f(ink, 0.92); g.lineWidth = 1.1; // the hull's scales climb the neck
    g.beginPath(); for (let r = 0; r < 10; r++) for (let i = 0; i < 7; i++) { const cx = -31 + (i + (r % 2) / 2) * 8.8, cy = -9.6 - (r - 2) * 4.2; g.moveTo(cx + 4.4, cy); g.arc(cx, cy, 4.4, 0, Math.PI); }
    g.stroke();
    g.restore();
    fl('belly', f(ink, 0.12)); g.strokeStyle = f(ink, 0.6); g.lineWidth = 1; g.save(); g.clip(a.belly); g.stroke(a.ribs); g.restore(); fl('beard', f(accent));
    fl('mouth', f(accent)); fl('tongue', f(ink, 0.6)); fl('skull', f(ink)); fl('brow', f(accent)); fl('fangs', f(ink));
    fl('horn', f(ink)); fl('frill', f(ink, 0.42)); fl('eye', f(accent)); fl('pupil', f(ink)); fl('nostril', f(accent));
    g.strokeStyle = f(ink); g.lineWidth = 1.3; g.stroke(a.whisker);
    g.restore();
  }

  function water() {
    // broken lines on the surface, carried past at the water's speed; the pattern repeats every V*T
    const step = V * T, off = u * step;
    g.lineWidth = Math.max(1, 0.008 * H);
    for (const [r, a0, len] of [[0.05, 0.1, 0.3], [0.1, 0.62, 0.22], [0.155, 0.3, 0.36], [0.21, 0.85, 0.18]]) for (let i = -1; i < 6; i++) {
      const a = extent.left + a0 + i * step - off, b = a + len, q = clamp(Math.min(a - extent.left, extent.right - b) / 0.4, 0, 1);
      if (q <= 0) continue;
      g.strokeStyle = f(ink, 1 - 0.3 * q); g.beginPath(); g.moveTo(x + a * H, y + r * H); g.lineTo(x + b * H, y + r * H); g.stroke();
    }
  }

  // Drops and rings, each a function of its own age. Shed water stays with the water, so it drifts back at V.
  function drop(px, py, r, k) { if (r <= 0 || py < 0) return; g.fillStyle = f(ink, k); g.beginPath(); g.arc(x + px * H, y - py * H, r * H, 0, TAU); g.fill(); }
  function splash({ p, s, k }) {
    const at = (u0) => s + XC - V * T * u0, G = 5.2;
    // catch: a small, clean crown; a buried blade shouldn't slap
    let a = u; const cx = at(0) + 0.06 - V * T * a;
    for (let i = 0; i < 7; i++) {
      const vx = (i - 2.6) * 0.13, vy = 0.55 + 0.28 * Math.sin(i * 2.4 + 1), py = vy * a - G * a * a;
      if (a > 0.012) drop(cx + vx * a + (i - 3) * 0.008, py, 0.0095 - 0.012 * a - (i % 3) * 0.0015, k);
    }
    // water piled on the shaft while it pulls
    const load = clamp(Math.min((u - 0.02) / 0.08, (0.52 - u) / 0.1), 0, 1), wx = p.tip[0] + Math.tan(p.a) * p.tip[1]; // where the shaft meets the surface
    if (load > 0) { const [bx] = P([wx, 0]), w = 0.055 * load * H; g.fillStyle = f(ink, k); g.beginPath(); g.moveTo(bx - 1.5 * w, y); g.quadraticCurveTo(bx - 0.3 * w, y - 0.45 * w, bx + w, y); g.quadraticCurveTo(bx, y + 0.3 * w, bx - 1.5 * w, y); g.fill(); }
    // exit: a few drops thrown back, then drips off the blade on the way forward
    a = u - 0.49; const ex = at(OUT) - 0.06;
    if (a > 0) for (let i = 0; i < 6; i++) {
      const vx = -0.12 - i * 0.13, vy = 0.75 + 0.3 * Math.sin(i * 1.9), py = vy * a - G * a * a;
      drop(ex + (vx - 0.3) * a - i * 0.006, py, 0.0105 - 0.013 * a - (i % 2) * 0.002, k);
    }
    for (let i = 0; i < 4; i++) {
      const u0 = 0.56 + i * 0.07, b = u - u0; if (b < 0) continue;
      const q = pose(u0, s).tip; drop(q[0] + (i % 2 ? 0.03 : -0.03) - 0.2 * b, q[1] + 0.01 - G * b * b, 0.007, k);
    }
    // the puddle it leaves: a whorl sliding astern, gone before the next one
    a = (u - 0.47 + 1) % 1;
    if (a < 0.8 && at(0.47) - V * T * a > extent.left + 0.2) {
      const q = 1 - a / 0.8, w = (0.045 + 0.09 * a) * H, px = x + (at(0.47) - V * T * a) * H, py = y + 0.035 * H, vis = clamp((px - X0 - 0.2 * H) / (0.4 * H), 0, 1) * Math.min(1, a / 0.06);
      g.strokeStyle = f(ink, 0.8 - 0.65 * q * vis * (1 - k)); g.lineWidth = Math.max(1, 0.01 * H * (0.5 + 0.5 * q));
      g.beginPath(); g.ellipse(px, py, w, 0.3 * w, 0, 0.4 + 5 * a, 0.4 + 5 * a + 4.6); g.stroke();
      g.beginPath(); g.ellipse(px, py, 0.45 * w, 0.13 * w, 0, 2.6 + 6 * a, 2.6 + 6 * a + 3.6); g.stroke();
    }
  }

  function wake() {
    // foam along the waterline: low swells running aft, twice per stroke's travel
    const top = (px) => { const w = TAU * 3 * (px / (V * T) + u); return 0.011 + 0.007 * Math.sin(w) + 0.004 * Math.sin(2 * w + 1); };
    g.fillStyle = fadeOut(0.1, ink); g.beginPath(); g.moveTo(x - 1.8 * H, y);
    for (let i = 0; i <= 124; i++) { const px = -1.8 + i * 0.025; g.lineTo(x + px * H, y - top(px) * H); }
    g.lineTo(x + 1.34 * H, y); g.closePath(); g.fill();
    // bow wave: peels off the stem, higher as the boat surges
    const q = 1 + 0.22 * Math.sin(TAU * (u - 0.26)), b = (px, py) => [x + (px + sx) * H, y - py * H];
    g.fillStyle = f(ink); g.beginPath(); g.moveTo(...b(1.44, -0.004)); g.quadraticCurveTo(...b(1.38, 0.035 * q), ...b(1.335, 0.062 * q));
    g.quadraticCurveTo(...b(1.3, 0.088 * q), ...b(1.245, 0.08 * q)); g.quadraticCurveTo(...b(1.27, 0.062 * q), ...b(1.25, 0.05 * q));
    g.bezierCurveTo(...b(1.18, 0.062 * q), ...b(1.06, 0.028), ...b(0.86, 0.0)); g.closePath(); g.fill();
    for (let i = 0; i < 5; i++) { const a = (u + i * 0.2) % 1 * 0.42, vy = 0.62 + 0.1 * Math.sin(i * 2.1); drop(1.27 + sx - (0.3 + 0.08 * (i % 3)) * a, 0.075 + vy * a - 3.2 * a * a, 0.0095 * (1 - a / 0.55), 0); }
  }
}
