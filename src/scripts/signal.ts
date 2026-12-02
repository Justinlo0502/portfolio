// "Signal": oscilloscope traces behind a colour field, drawn by a small
// hand-written WebGL fragment shader (canvas 2D fallback).
//
// Any <canvas data-signal> becomes a trace field filling its parent.
//   data-wave   analog (sine, hardware) | digital (square, software) | mixed
//   data-lines  number of traces (1-5)
// Trace colour = the canvas's CSS `color`. The cursor acts like a probe:
// traces near it flatten and ring.

type Wave = 'analog' | 'digital' | 'mixed' | 'swing' | 'stroke';
type W4 = [number, number, number, number]; // sine, square, swing, stroke
const TARGET: Record<Wave, W4> = {
  analog: [1, 0, 0, 0],
  digital: [0, 1, 0, 0],
  mixed: [0.5, 0.5, 0, 0],
  swing: [0, 0, 1, 0],
  stroke: [0, 0, 0, 1],
};
const target = (c: HTMLCanvasElement) => TARGET[(c.dataset.wave as Wave) ?? 'analog'] ?? TARGET.analog;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;   // phones' mediump is 16-bit: large phases turn to noise
#else
precision mediump float;
#endif
uniform vec2 uRes;      // canvas size in CSS px
uniform float uDpr;
uniform float uTime;
uniform vec2 uMouse;    // CSS px, top-left origin; x < -500 means no pointer
uniform vec4 uW;        // weights: sine, square, swing, stroke
uniform float uLines;
uniform vec3 uColor;

float wave(float x, float k){
  float f = 0.0055 + k * 0.005;
  float ph = x * f - uTime * (0.8 + k * 0.3);
  float s = sin(ph);
  float sq = s / sqrt(s * s + 0.0035);          // smooth square
  // Swing: two notes per beat, long then short (2:1, a triplet feel).
  float u = ph / 6.2832;
  float b = fract(u);
  // Distances wrap around the beat so the trace never jumps between beats.
  float d1 = b - 0.08; d1 -= floor(d1 + 0.5);
  float d2 = b - 0.72; d2 -= floor(d2 + 0.5);
  float sw = exp(-d1 * d1 / 0.004) + 0.75 * exp(-d2 * d2 / 0.003);
  sw = (sw * (0.7 + 0.3 * sin(u * 1.7))) * 2.0 - 0.6;
  // Stroke: a sharp hit once per stroke, ringing out like a wake behind the boat.
  float q = fract(u * 0.5);
  float st = exp(-q * 7.0) * sin(q * 60.0) * 1.6 * smoothstep(0.0, 0.015, q);
  return uW.x * s + uW.y * sq + uW.z * sw + uW.w * st;
}
float trace(float x, float k, float y0, float amp){
  float near = 0.0;
  if (uMouse.x > -500.0) near = max(0.0, 1.0 - abs(x - uMouse.x) / 160.0) * (1.0 - smoothstep(50.0, 150.0, abs(y0 - uMouse.y)));
  near = near * near * (3.0 - 2.0 * near);
  // The probe swells the trace under the cursor instead of scribbling on it.
  return y0 + wave(x, k) * amp * (1.0 + near * 0.6);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  float a = 0.0;
  for (int i = 0; i < 5; i++){
    float k = float(i);
    if (k >= uLines) break;
    float y0 = uRes.y * (k + 1.0) / (uLines + 1.0);
    float amp = min(uRes.y * 0.07, 34.0) * (1.0 - k * 0.16);
    float y1 = trace(px.x, k, y0, amp);
    float slope = (trace(px.x + 0.5, k, y0, amp) - trace(px.x - 0.5, k, y0, amp));
    float d = abs(px.y - y1) / sqrt(1.0 + slope * slope);
    bool lead = (i == 1);
    float w = lead ? 0.95 : 0.6;
    float core = 1.0 - smoothstep(w, w + 1.0, d);
    float glow = exp(-d * 0.28) * (lead ? 0.22 : 0.1);   // phosphor bloom
    a = max(a, (core + glow) * (lead ? 1.0 : 0.55));
  }
  gl_FragColor = vec4(uColor * a, a);
}`;

type Field = { canvas: HTMLCanvasElement; destroy: () => void };
let fields: Field[] = [];

function parseColor(c: string): [number, number, number] {
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255];
  return [m[0] / 255, m[1] / 255, m[2] / 255];
}

function setup(canvas: HTMLCanvasElement): Field {
  const host = canvas.parentElement as HTMLElement;
  let W = 0, H = 0, dpr = 1, t = Math.random() * 20;
  const w: W4 = [...target(canvas)] as W4;
  let mx = -999, my = -999, tx = -999, ty = -999, visible = false, raf = 0;
  // Trace colour follows the CSS colour; read it on resize, not every frame.
  let color = parseColor(getComputedStyle(canvas).color);
  let last = 0;
  const lines = Math.min(5, Math.max(1, Number(canvas.dataset.lines ?? 3)));


  // The same trace as the shader, in JS: the 2D fallback draws it and the riders sit on it.
  const waveY = (x: number, k: number) => {
    const ph = x * (0.0055 + k * 0.005) - t * (0.8 + k * 0.3), s = Math.sin(ph), sq = s / Math.sqrt(s * s + 0.0035);
    const u = ph / 6.2832, b = u - Math.floor(u), q = u * 0.5 - Math.floor(u * 0.5);
    const d1 = b - 0.08 - Math.floor(b - 0.08 + 0.5), d2 = b - 0.72 - Math.floor(b - 0.72 + 0.5);
    const sw = (Math.exp(-(d1 * d1) / 0.004) + 0.75 * Math.exp(-(d2 * d2) / 0.003)) * (0.7 + 0.3 * Math.sin(u * 1.7)) * 2 - 0.6;
    const st = Math.exp(-q * 7) * Math.sin(q * 60) * 1.6 * Math.min(1, q / 0.015);
    return w[0] * s + w[1] * sq + w[2] * sw + w[3] * st;
  };
  const traceY = (x: number, k: number) => {
    const y0 = (H * (k + 1)) / (lines + 1), amp = Math.min(H * 0.07, 34) * (1 - k * 0.16);
    const fy = Math.min(1, Math.max(0, (Math.abs(y0 - my) - 50) / 100));
    let near = mx < -500 ? 0 : Math.max(0, 1 - Math.abs(x - mx) / 160) * (1 - fy * fy * (3 - 2 * fy));
    near = near * near * (3 - 2 * near);
    return y0 + waveY(x, k) * amp * (1 + near * 0.6);
  };

  // Riders: small icons (a dragon boat, music notes, weight plates...) that travel along the lead trace.
  const lead = lines > 1 ? 1 : 0;
  const SPEED: Record<string, number> = { boat: 34, note: 62, plate: 26, camera: 30, ball: 52 };
  const riders = [...host.querySelectorAll<HTMLElement>(':scope > .riders > [data-rider]')].map((el, i, all) => ({
    el, kind: el.dataset.rider ?? 'note', x: 0, seed: i, frac: (i + 0.5) / all.length,
  }));
  const placeRiders = (dt: number) => {
    for (const r of riders) {
      const size = r.el.offsetWidth || 28;
      if (!r.x) r.x = r.frac * W;
      r.x += (SPEED[r.kind] ?? 40) * dt;
      if (r.x > W + size) r.x = -size;
      const y = traceY(r.x, lead);
      const slope = traceY(r.x + 6, lead) - traceY(r.x - 6, lead);
      let rot = (Math.atan2(slope, 12) * 180) / Math.PI, lift = 0;
      if (r.kind === 'plate' || r.kind === 'ball') rot = ((r.x / (size / 2)) * 180) / Math.PI; // roll
      if (r.kind === 'note') lift = Math.abs(Math.sin(t * 3 + r.seed * 1.7)) * 10;           // hop
      if (r.kind === 'ball') lift = Math.abs(Math.sin(t * 4 + r.seed)) * 14;                  // bounce
      r.el.style.transform = `translate(${r.x - size / 2}px, ${y - size * 0.82 - lift}px) rotate(${rot}deg)`;
    }
  };

  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  let draw: () => void;

  if (gl) {
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = u('uRes'), uDpr = u('uDpr'), uTime = u('uTime'), uMouse = u('uMouse'), uW = u('uW'), uLines = u('uLines'), uColor = u('uColor');
    draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, W, H); gl.uniform1f(uDpr, dpr); gl.uniform1f(uTime, t);
      gl.uniform2f(uMouse, mx, my); gl.uniform4f(uW, w[0], w[1], w[2], w[3]); gl.uniform1f(uLines, lines);
      gl.uniform3fv(uColor, color);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  } else {
    const ctx = canvas.getContext('2d')!;
    draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = `rgb(${color.map((c) => c * 255).join(',')})`;
      for (let k = 0; k < lines; k++) {
        ctx.beginPath(); ctx.globalAlpha = k === 1 ? 1 : 0.55; ctx.lineWidth = k === 1 ? 1.8 : 1.2;
        for (let x = 0; x <= W; x += 3) {
          const y = traceY(x, k);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    };
  }

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.75);
    const nw = host.clientWidth, nh = host.clientHeight;
    color = parseColor(getComputedStyle(canvas).color);
    // Phones resize the viewport as the address bar slides; skip redraws that change nothing.
    if (nw === W && nh === H && canvas.width) return;
    W = nw; H = nh;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
    placeRiders(0);
  };
  // Something recoloured the section (a home chapter following its deck): re-read the colour.
  canvas.addEventListener('signal:recolor', () => { color = parseColor(getComputedStyle(canvas).color); if (still()) draw(); });
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const onMove = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    tx = e.clientX - b.left; ty = e.clientY - b.top;
    if (still()) { mx = tx; my = ty; draw(); }
  };
  const onLeave = () => { tx = -999; ty = -999; };
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerleave', onLeave);

  const tick = (now: number) => {
    // Advance by real time so 60, 90 and 120 Hz screens all run at the same speed.
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    t = (t + dt) % 4000;
    const tg = target(canvas);
    for (let i = 0; i < 4; i++) w[i] += (tg[i] - w[i]) * 0.06;
    if (tx < -500) { mx = -999; my = -999; } else { mx += (tx - mx) * 0.18; my += (ty - my) * 0.18; }
    draw();
    placeRiders(dt);
    raf = visible ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf && !still()) raf = requestAnimationFrame(tick);
  });
  io.observe(canvas);

  // Pointer-driven wave switching: [data-wave-hover="#canvas-id"][data-wave="digital"]
  resize();
  return {
    canvas,
    destroy: () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export function initSignals() {
  fields.forEach((f) => f.destroy());
  fields = [...document.querySelectorAll<HTMLCanvasElement>('canvas[data-signal]')].map(setup);

  document.querySelectorAll<HTMLElement>('[data-wave-hover]').forEach((el) => {
    const canvas = document.querySelector<HTMLCanvasElement>(el.dataset.waveHover!);
    if (!canvas) return;
    const base = canvas.dataset.wave;
    el.addEventListener('pointerenter', () => { canvas.dataset.wave = el.dataset.wave; });
    el.addEventListener('pointerleave', () => { canvas.dataset.wave = base; });
    el.addEventListener('focus', () => { canvas.dataset.wave = el.dataset.wave; });
    el.addEventListener('blur', () => { canvas.dataset.wave = base; });
  });
}

export function destroySignals() {
  fields.forEach((f) => f.destroy());
  fields = [];
}
