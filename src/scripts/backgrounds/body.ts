// @ts-nocheck  (plain canvas drawing)
// One athlete's body, in side profile, for the Healfy scene: a two-colour print
// (skin and singlet in the ink, hair, shorts and shoes in the accent) built from
// muscle-shaped segments instead of sticks. Poses come from the athletes' own
// files (healfy-runner, healfy-paddler, healfy-lifter); this file only draws.
//
// Everything is drawn OPAQUE, so overlapping pieces never show seams. The far
// arm and leg use `far(tone)`, a tone mixed towards the field, instead of alpha.
// Sizes are fractions of H, the standing height in px. The figure faces +x.
import { TAU, lerp, clamp } from './h';

export type P2 = [number, number];
export type RGB = [number, number, number];
export const CLAY: RGB = [180, 87, 58]; // the clay look's field (src/looks.ts)
export const mix = (a: RGB, b: RGB, u: number): RGB => [0, 1, 2].map((i) => Math.round(lerp(a[i], b[i], u))) as RGB;
export const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

export type Tones = { skin: string; skin2: string; kit: string; kit2: string; line: string; top: string; top2: string };
// Near-side tones, and the same print knocked back for the far limbs.
export function tones(ink: RGB, accent: RGB, fade = 0): Tones {
  const f = (c: RGB) => css(mix(c, CLAY, fade));
  return {
    skin: f(ink), skin2: f(mix(ink, CLAY, 0.42)),       // near skin, far skin
    kit: f(accent), kit2: f(mix(accent, CLAY, 0.38)),   // near shorts/shoes/hair, far ones
    top: f(mix(ink, CLAY, 0.16)), top2: f(mix(ink, CLAY, 0.5)), // singlet, its shaded side
    line: f(mix(ink, CLAY, 0.55)),                      // muscle and fold lines on skin
  };
}

// Limb lengths, fractions of H (adult male, Drillis and Contini, lightly stylised).
export const LEN = { thigh: 0.245, shin: 0.246, foot: 0.152, ankle: 0.039, torso: 0.288, neck: 0.052, head: 0.13, upper: 0.172, fore: 0.157, hand: 0.05 };

// Point at `len` from `p` along `a`, measured from straight down, + forwards (+x).
export const down = (p: P2, len: number, a: number): P2 => [p[0] + len * Math.sin(a), p[1] + len * Math.cos(a)];
export const up = (p: P2, len: number, a: number): P2 => [p[0] + len * Math.sin(a), p[1] - len * Math.cos(a)];

// Two-bone IK: the middle joint between a and c. bend +1 / -1 picks the side
// (+1 puts it to the left of the a->c direction on screen). Returns [joint, end];
// the end is pulled in if the target is out of reach.
export function ik(a: P2, c: P2, l1: number, l2: number, bend: 1 | -1): [P2, P2] {
  let dx = c[0] - a[0], dy = c[1] - a[1], d = Math.max(1e-4, Math.hypot(dx, dy));
  const far = (l1 + l2) * 0.998, near = Math.abs(l1 - l2) * 1.02;
  const dd = clamp(d, near, far); dx *= dd / d; dy *= dd / d; d = dd;
  const base = Math.atan2(dy, dx), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const q = base - bend * k;
  return [[a[0] + l1 * Math.cos(q), a[1] + l1 * Math.sin(q)], [a[0] + dx, a[1] + dy]];
}

// Smooth closed curve through points (Catmull-Rom).
export function blob(g, pts: P2[]) {
  const n = pts.length; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  g.closePath();
}

// A tapered segment from A to B. prof: [t along A->B, half width in front, half width behind];
// "front" is the +x side when the segment hangs straight down.
export function seg(g, A: P2, B: P2, prof: number[][], H: number, fill: string) {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.max(1e-4, Math.hypot(dx, dy)), nx = dy / L, ny = -dx / L;
  const at = (t, w): P2 => [A[0] + dx * t + nx * w * H, A[1] + dy * t + ny * w * H];
  blob(g, [...prof.map(([t, f]) => at(t, f)), ...prof.slice().reverse().map(([t, , b]) => at(t, -b))]);
  g.fillStyle = fill; g.fill();
}
// The same, with square-cut ends: no overshoot at the corners, for ends that meet a joint disc.
export function tube(g, A: P2, B: P2, prof: number[][], H: number, fill: string) {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.max(1e-4, Math.hypot(dx, dy)), nx = dy / L, ny = -dx / L;
  const side = (k: 1 | 2) => prof.map((q): P2 => { const w = (k === 1 ? q[1] : -q[2]) * H; return [A[0] + dx * q[0] + nx * w, A[1] + dy * q[0] + ny * w]; });
  const run = (p: P2[]) => { for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  } };
  const f = side(1), r = side(2).reverse();
  g.beginPath(); g.moveTo(...f[0]); run(f); g.lineTo(...r[0]); run(r); g.closePath(); g.fillStyle = fill; g.fill();
}
const disc = (g, p: P2, r: number, fill: string) => { g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fillStyle = fill; g.fill(); };

const THIGH = [[-0.06, 0.03, 0.036], [0.12, 0.047, 0.05], [0.4, 0.051, 0.042], [0.72, 0.041, 0.032], [0.88, 0.0335, 0.0288], [1.0, 0.028, 0.028]];
const SHIN = [[0, 0.028, 0.028], [0.1, 0.027, 0.0295], [0.28, 0.022, 0.041], [0.5, 0.019, 0.034], [0.78, 0.015, 0.019], [1.02, 0.014, 0.017]];
const SHORT = [[-0.12, 0.034, 0.05], [0.1, 0.055, 0.058], [0.34, 0.06, 0.054], [0.5, 0.061, 0.054]];
const UPPER = [[-0.1, 0.022, 0.024], [0.1, 0.034, 0.032], [0.38, 0.031, 0.029], [0.7, 0.025, 0.023], [1.03, 0.019, 0.019]];
const FORE = [[-0.05, 0.018, 0.019], [0.2, 0.025, 0.023], [0.55, 0.02, 0.018], [1.0, 0.012, 0.012]];

// A leg. foot: angle of the sole, 0 = flat, + = toes down. toe: extra bend at the ball (toes stay flat at push-off).
export function leg(g, H: number, hip: P2, knee: P2, ankle: P2, foot: number, c: Tones, o: { far?: boolean; toe?: number; shorts?: number; bare?: boolean } = {}) {
  const skin = o.far ? c.skin2 : c.skin, kit = o.far ? c.kit2 : c.kit;
  tube(g, knee, ankle, SHIN, H, skin);
  shoe(g, H, ankle, foot, kit, o.far ? c.skin2 : c.skin, o.toe ?? 0); // over the shin, so the ankle goes into the collar
  tube(g, hip, knee, THIGH, H, skin);
  disc(g, knee, 0.028 * H, skin); // both ends are this wide, so the bend is always round
  if (!o.bare) {
    const k = (o.shorts ?? 0.5) / 0.5;
    seg(g, hip, knee, SHORT.map(([t, f, b]) => [t < 0 ? t : t * k, f, b]), H, kit);
  }
}

export function shoe(g, H: number, an: P2, a: number, kit: string, sole: string, toe = 0) {
  g.save(); g.translate(an[0], an[1]); g.rotate(a); g.scale(H, H);
  // ankle joint at the origin; sole at y = LEN.ankle; heel behind, toe ahead.
  const s = LEN.ankle, bx = 0.062, c = Math.cos(-toe), n = Math.sin(-toe);
  const b = (x, y): P2 => (x <= bx ? [x, y] : [bx + (x - bx) * c - (y - s) * n, s + (x - bx) * n + (y - s) * c]);
  blob(g, [[-0.018, -0.014], [0.018, -0.014], [0.034, 0.004], b(0.07, 0.014), b(0.098, 0.022), b(0.108, 0.032), b(0.1, s - 0.003), [0.05, s - 0.003], [-0.028, s - 0.003], [-0.04, s - 0.012], [-0.033, 0.008]]);
  g.fillStyle = kit; g.fill();
  g.strokeStyle = sole; g.lineWidth = 0.0075; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-0.036, s - 0.003); g.lineTo(bx, s - 0.003); g.lineTo(...b(0.1, s - 0.004)); g.stroke();
  g.restore();
}

// An arm with a loose fist (or a grip: pass `fist` = false to draw your own hand).
export function arm(g, H: number, sh: P2, el: P2, wr: P2, c: Tones, o: { far?: boolean; fist?: boolean; sleeve?: number } = {}) {
  const skin = o.far ? c.skin2 : c.skin;
  seg(g, el, wr, FORE, H, skin);
  seg(g, sh, el, UPPER, H, skin);
  disc(g, el, 0.0195 * H, skin); disc(g, sh, 0.033 * H, skin);
  if (o.fist !== false) {
    const L = Math.max(1e-4, Math.hypot(wr[0] - el[0], wr[1] - el[1])), ux = (wr[0] - el[0]) / L, uy = (wr[1] - el[1]) / L;
    g.save(); g.translate(wr[0] + ux * 0.02 * H, wr[1] + uy * 0.02 * H); g.rotate(Math.atan2(uy, ux));
    g.beginPath(); g.ellipse(0, 0, 0.0265 * H, 0.021 * H, 0, 0, TAU); g.fillStyle = skin; g.fill(); g.restore();
  }
}

// Torso from hip to the base of the neck. `curve` bows the back (+ = rounded forward).
// Singlet over skin; returns nothing. Shoulder joint sits at shoulder(hip, neck).
export const shoulder = (hip: P2, neck: P2): P2 => [lerp(hip[0], neck[0], 0.88), lerp(hip[1], neck[1], 0.88)];
export function torso(g, H: number, hip: P2, neck: P2, c: Tones, curve = 0) {
  const dx = neck[0] - hip[0], dy = neck[1] - hip[1], L = Math.max(1e-4, Math.hypot(dx, dy)), nx = -dy / L, ny = dx / L; // n = chest side
  const at = (t, w): P2 => { const k = Math.sin(Math.PI * clamp(t, 0, 1)) * -curve * 0.06 + w; return [hip[0] + dx * t + nx * k * H, hip[1] + dy * t + ny * k * H]; };
  // skin first: trapezius and the top of the chest show above the singlet
  blob(g, [at(0.7, 0.054), at(0.9, 0.04), at(1.03, 0.026), at(1.03, -0.026), at(0.93, -0.04), at(0.7, -0.05)]); g.fillStyle = c.skin; g.fill();
  blob(g, [at(-0.06, 0.03), at(0.1, 0.047), at(0.38, 0.05), at(0.62, 0.066), at(0.8, 0.062), at(0.93, 0.03), at(0.97, 0.004), at(0.96, -0.03), at(0.8, -0.058), at(0.6, -0.058), at(0.32, -0.042), at(0.08, -0.054), at(-0.06, -0.04)]);
  g.fillStyle = c.top; g.fill();
}

// Neck and head in profile, facing +x. tilt: head pitch, + = looking down.
export function head(g, H: number, neck: P2, lean: number, tilt: number, c: Tones, o: { visor?: boolean; shades?: boolean; beanie?: boolean } = {}) {
  const top = up(neck, 0.062 * H, lean * 0.7 + 0.12);
  seg(g, up(neck, -0.02 * H, lean), top, [[0, 0.03, 0.033], [0.5, 0.0235, 0.026], [1.05, 0.024, 0.027]], H, c.skin);
  g.save(); g.translate(top[0], top[1]); g.rotate(tilt); g.scale(H, H);
  // skull centre is up and forward of the top of the neck
  const S = (x, y): P2 => [x + 0.01, y - 0.034];
  blob(g, [S(-0.046, 0.012), S(-0.053, -0.018), S(-0.036, -0.052), S(0.002, -0.063), S(0.034, -0.05), S(0.045, -0.022), S(0.046, -0.01), S(0.058, 0.011), S(0.048, 0.019), S(0.049, 0.033), S(0.04, 0.05), S(0.02, 0.05), S(-0.008, 0.036), S(-0.03, 0.036)]);
  g.fillStyle = c.skin; g.fill();
  // hair: a short textured crop, longer on top
  blob(g, [S(-0.04, 0.026), S(-0.057, 0.0), S(-0.058, -0.036), S(-0.034, -0.066), S(0.004, -0.076), S(0.04, -0.066), S(0.055, -0.044), S(0.043, -0.036), S(0.02, -0.04), S(0.002, -0.026), S(-0.006, -0.006), S(-0.018, -0.002), S(-0.022, 0.018)]);
  g.fillStyle = c.kit; g.fill();
  // ear
  g.beginPath(); g.ellipse(-0.001, -0.028, 0.0085, 0.0125, -0.15, 0, TAU); g.fillStyle = c.skin; g.fill();
  if (o.visor) {
    g.strokeStyle = c.top; g.lineWidth = 0.017; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(...S(-0.056, -0.022)); g.quadraticCurveTo(...S(0, -0.044), ...S(0.05, -0.037)); g.stroke();
    g.lineCap = 'round'; g.lineWidth = 0.009; g.beginPath(); g.moveTo(...S(0.045, -0.034)); g.lineTo(...S(0.098, -0.022)); g.stroke();
  }
  if (o.shades) { blob(g, [S(0.008, -0.022), S(0.036, -0.026), S(0.053, -0.02), S(0.05, -0.002), S(0.03, 0.0)]); g.fillStyle = c.kit; g.fill(); }
  g.restore();
}
