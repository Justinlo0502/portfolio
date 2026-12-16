// @ts-nocheck  (the speedbike drawing below is plain canvas code)
// Shared helpers for the page background scenes (see ../scenes.ts).
// Each scene file default-exports a factory: () => ({ draw(s), pointer?(s,x,y), down?(s,x,y) }).
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (u: number) => u * u * (3 - 2 * u);
export type RGB = [number, number, number];
export const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`;
// Small seeded random, so every visit draws the same scene.
export const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// Smooth 1D value noise, for ridgelines and drift.
export const noise1 = (seed: number) => { const r = rng(seed), v = Array.from({ length: 256 }, r); return (x: number) => { const i = Math.floor(x), f = x - i; return lerp(v[i & 255], v[(i + 1) & 255], smooth(f)); }; };

// HPVDT speedbike in side profile, from the team's photos (Tempest, Cyclone, Bluenose):
// a long white shell, tall rounded tail where the rider's head sits, a long taper
// to a low rounded nose (feet first), flat belly with two small wheels peeking out,
// a small canopy window near the top of the tail. (x, y) = ground contact under the
// middle; L = length; dir 1 = nose to the right; pitch in radians (nose up negative);
// sx squashes it for a 3/4 view. Fills in `fill`, outlines and details in `line`.
export function streamliner(g: CanvasRenderingContext2D, x: number, y: number, L: number, o: any = {}) {
  const dir = o.dir ?? 1, pitch = o.pitch ?? 0, sx = o.sx ?? 1, spin = o.spin ?? 0;
  g.save();
  g.translate(x, y); g.rotate(pitch); g.scale(dir * sx, 1);
  const X = (u) => (u - 0.5) * L, Y = (v) => -v * L;
  const clear = 0.035; // ride height
  // Wheels: small, mostly hidden.
  g.strokeStyle = o.line; g.lineWidth = Math.max(1, L * 0.006);
  for (const u of [0.2, 0.78]) {
    g.beginPath(); g.arc(X(u), Y(0.05), L * 0.05, 0, TAU); g.stroke();
    if (L > 120) { for (let k = 0; k < 3; k++) { const a = spin + (k * TAU) / 3; g.beginPath(); g.moveTo(X(u), Y(0.05)); g.lineTo(X(u) + Math.cos(a) * L * 0.045, Y(0.05) + Math.sin(a) * L * 0.045); g.stroke(); } }
  }
  // Shell.
  g.beginPath();
  g.moveTo(X(0.0), Y(clear + 0.09));
  g.bezierCurveTo(X(-0.005), Y(clear + 0.22), X(0.07), Y(clear + 0.285), X(0.2), Y(clear + 0.29));   // tail dome
  g.bezierCurveTo(X(0.38), Y(clear + 0.295), X(0.55), Y(clear + 0.245), X(0.78), Y(clear + 0.17));   // long top taper
  g.bezierCurveTo(X(0.93), Y(clear + 0.125), X(1.0), Y(clear + 0.1), X(1.0), Y(clear + 0.06));        // nose
  g.bezierCurveTo(X(1.0), Y(clear + 0.02), X(0.95), Y(clear + 0.0), X(0.85), Y(clear + 0.0));
  g.lineTo(X(0.12), Y(clear + 0.0));                                                               // belly
  g.bezierCurveTo(X(0.04), Y(clear + 0.0), X(0.005), Y(clear + 0.03), X(0.0), Y(clear + 0.09));
  g.closePath();
  g.fillStyle = o.fill; g.fill();
  g.strokeStyle = o.line; g.lineWidth = Math.max(0.8, L * 0.004); g.stroke();
  // Wheel wells, canopy window, panel seam and a racing stripe.
  g.save(); g.clip();
  g.fillStyle = o.line;
  for (const u of [0.2, 0.78]) { g.beginPath(); g.ellipse(X(u), Y(clear), L * 0.065, L * 0.03, 0, Math.PI, TAU); g.fill(); }
  g.beginPath(); g.moveTo(X(0.13), Y(clear + 0.255)); g.quadraticCurveTo(X(0.21), Y(clear + 0.3), X(0.33), Y(clear + 0.27)); g.lineTo(X(0.3), Y(clear + 0.235)); g.quadraticCurveTo(X(0.2), Y(clear + 0.25), X(0.13), Y(clear + 0.255)); g.fill();
  g.lineWidth = Math.max(0.6, L * 0.0025);
  g.beginPath(); g.moveTo(X(0.36), Y(clear + 0.26)); g.quadraticCurveTo(X(0.4), Y(clear + 0.12), X(0.36), Y(clear + 0.0)); g.stroke();
  if (o.stripe) { g.strokeStyle = o.stripe; g.lineWidth = Math.max(1.2, L * 0.012); g.beginPath(); g.moveTo(X(0.02), Y(clear + 0.13)); g.bezierCurveTo(X(0.4), Y(clear + 0.15), X(0.7), Y(clear + 0.1), X(1.0), Y(clear + 0.055)); g.stroke(); }
  g.restore();
  g.restore();
}

export const H = { TAU, clamp, lerp, smooth, rgba, rng, noise1, streamliner };
