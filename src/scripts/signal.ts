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
precision mediump float;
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
  float sw = exp(-pow(b - 0.08, 2.0) / 0.004) + 0.75 * exp(-pow(b - 0.72, 2.0) / 0.003);
  sw = (sw * (0.7 + 0.3 * sin(u * 1.7))) * 2.0 - 0.6;
  // Stroke: a sharp hit once per stroke, ringing out like a wake behind the boat.
  float q = fract(u * 0.5);
  float st = exp(-q * 7.0) * sin(q * 60.0) * 1.6;
  return uW.x * s + uW.y * sq + uW.z * sw + uW.w * st;
}
float trace(float x, float k, float y0, float amp){
  float near = 0.0;
  if (uMouse.x > -500.0 && abs(y0 - uMouse.y) < 120.0) near = max(0.0, 1.0 - abs(x - uMouse.x) / 130.0);
  near = near * near * (3.0 - 2.0 * near);
  return y0 + wave(x, k) * amp * (1.0 - near * 0.7) + sin(x * 0.32 + uTime * 18.0) * near * 11.0;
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
    float y2 = trace(px.x + 1.0, k, y0, amp);
    float d = abs(px.y - y1) / sqrt(1.0 + (y2 - y1) * (y2 - y1));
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
  const lines = Math.min(5, Math.max(1, Number(canvas.dataset.lines ?? 3)));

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
      gl.uniform3fv(uColor, parseColor(getComputedStyle(canvas).color));
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  } else {
    const ctx = canvas.getContext('2d')!;
    draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = getComputedStyle(canvas).color;
      for (let k = 0; k < lines; k++) {
        const y0 = (H * (k + 1)) / (lines + 1), amp = Math.min(H * 0.07, 34) * (1 - k * 0.16);
        ctx.beginPath(); ctx.globalAlpha = k === 1 ? 1 : 0.55; ctx.lineWidth = k === 1 ? 1.8 : 1.2;
        for (let x = 0; x <= W; x += 3) {
          const ph = x * (0.0055 + k * 0.005) - t * (0.8 + k * 0.3), s = Math.sin(ph), sq = s / Math.sqrt(s * s + 0.0035);
          const u = ph / 6.2832, b = u - Math.floor(u), q = u * 0.5 - Math.floor(u * 0.5);
          const sw = (Math.exp(-((b - 0.08) ** 2) / 0.004) + 0.75 * Math.exp(-((b - 0.72) ** 2) / 0.003)) * (0.7 + 0.3 * Math.sin(u * 1.7)) * 2 - 0.6;
          const st = Math.exp(-q * 7) * Math.sin(q * 60) * 1.6;
          const v = w[0] * s + w[1] * sq + w[2] * sw + w[3] * st;
          const near = Math.abs(y0 - my) < 120 ? Math.max(0, 1 - Math.abs(x - mx) / 130) : 0;
          const y = y0 + v * amp * (1 - near * 0.7) + Math.sin(x * 0.32 + t * 18) * near * 11;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    };
  }

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.75);
    W = host.clientWidth; H = host.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
  };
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

  const tick = () => {
    t += 0.016;
    const tg = target(canvas);
    for (let i = 0; i < 4; i++) w[i] += (tg[i] - w[i]) * 0.06;
    if (tx < -500) { mx = -999; my = -999; } else { mx += (tx - mx) * 0.18; my += (ty - my) * 0.18; }
    draw();
    raf = visible ? requestAnimationFrame(tick) : 0;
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
