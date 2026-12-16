// The After hours shelf in three.js: a port of the approved prototype
// (/home/user/book3d/index.html). Same procedural hardcover books (rounded cloth
// spine, gilt bands, page block, bending page sheets), same shelf, lights,
// camera framings, sheet stagger and timings. What changed for the site:
//  - the scene lives in a host element (the shelf area of /outside/), not the window;
//  - open() ends with the title page filling the screen: the host element grows
//    to full screen, moved onto <body> for the duration, and the camera follows;
//  - closeFrom() starts from that same full-screen title page and shrinks back
//    into the shelf area;
//  - no HTML overlay: the real hobby page takes over.
// Used by src/scripts/book.ts only when WebGL is available and motion is allowed.
import * as THREE from 'three';
import { gsap } from 'gsap';

export interface BookData {
  id: string;
  title: string;
  where: string;
  bg: string;
  fg: string;
  accent: string;
  /** Upright cover photo, same origin. '' draws the barbell. Letterboxed, never cropped. */
  cover: string;
  /** Relative height on the shelf, e.g. 1, 0.9, 0.84. */
  height: number;
}

export interface ShelfOptions {
  /** Called when a book is clicked in the canvas. */
  onPick?: (id: string) => void;
}

export interface Shelf3D {
  /** Pull the book off the shelf, open it and grow the title page to fill the screen. */
  open(id: string): Promise<void>;
  /** Start from the end of open() (title page full screen) and put the book back. */
  closeFrom(id: string): Promise<void>;
  /** Lift a book as if pointed at (used for keyboard focus). null lowers it. */
  highlight(id: string | null): void;
  dispose(): void;
}

/* ---------- constants (units: cover width = 1), as in the prototype ---------- */
const W = 1;
const BASE_H = 1.42;
const OV = 0.022;
const BT = 0.022;
const BULGE = 0.05;
const NC = 20;
const NS = 6;
const SHEET_STEP = 0.0045;
const TH_OPEN = (170 * Math.PI) / 180;
const TILT = 0.21;
const SPINE_T = [0.2, 0.19, 0.22, 0.18, 0.21];
const GAP = 0.012;
const FOV = 22;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const CREAM = '#eee5cc';

// sy shifts the picture down by a fraction of the height (setViewOffset), so the
// shelf sits low on the page under the title while the open book stays centred.
type Cam = { x: number; y: number; z: number; lx: number; ly: number; lz: number; sy: number };
type Rect = { left: number; top: number; width: number; height: number };
type Fonts = { display: string; text: string };
type Fit = { size: number; lines: string[]; lh: number; weight: number; family: string };
interface Hob { id: string; title: string; where: string; bg: string; fg: string; ac: string; img: HTMLImageElement | null; h: number }
interface Sheet { p: number }
interface Book {
  hob: Hob;
  T: number;
  Hbk: number;
  sheetZ: number[];
  root: THREE.Group;
  A: THREE.Group;
  frontPivot: THREE.Group;
  sheetMeshes: THREE.Mesh[];
  st: { beta: number; sheets: Sheet[] };
  hit: THREE.Mesh;
  shelfX: number;
}

/* ---------- 2D helpers (canvas text and textures) ---------- */
function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

async function loadFonts(f: Fonts): Promise<void> {
  const loads = Promise.all([
    document.fonts.load(`800 64px ${f.display}`),
    document.fonts.load(`600 20px ${f.text}`),
  ]).catch(() => undefined);
  await Promise.race([loads, new Promise((r) => setTimeout(r, 2500))]);
  await document.fonts.ready;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    if (!src) return res(null);
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, size: number, weight: number, family: string, maxW: number): string[] {
  ctx.font = `${weight} ${size}px ${family}`;
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (!cur || ctx.measureText(t).width <= maxW) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  o: { maxW: number; maxH: number; maxLines?: number; weight?: number; family: string; start?: number },
): Fit {
  const weight = o.weight ?? 800;
  const maxLines = o.maxLines ?? 2;
  for (let s = o.start ?? 220; s >= 14; s -= 2) {
    const lines = wrapLines(ctx, text, s, weight, o.family, o.maxW);
    ctx.font = `${weight} ${s}px ${o.family}`;
    const fits = lines.length <= maxLines
      && lines.every((l) => ctx.measureText(l).width <= o.maxW)
      && lines.length * s * 1.04 <= o.maxH;
    if (fits) return { size: s, lines, lh: s * 1.04, weight, family: o.family };
  }
  return { size: 14, lines: [text], lh: 15, weight, family: o.family };
}

function drawFit(ctx: CanvasRenderingContext2D, fit: Fit, x: number, y: number, align: CanvasTextAlign, color: string) {
  ctx.font = `${fit.weight} ${fit.size}px ${fit.family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  fit.lines.forEach((l, i) => ctx.fillText(l, x, y + i * fit.lh));
}

function setSpacing(ctx: CanvasRenderingContext2D, px: string) {
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = px;
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

function texFromCanvas(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function noiseCanvas(size: number, amp: number): HTMLCanvasElement {
  const c = canvas(size, size);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const weave = ((x >> 1) + (y >> 1)) % 2 ? 6 : -6; // crude over/under weave
    const v = 128 + (Math.random() - 0.5) * amp + weave;
    const i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function stripeCanvas(vertical: boolean): HTMLCanvasElement {
  const c = canvas(64, 64);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i += 2) {
    ctx.fillStyle = `rgba(110,92,62,${0.1 + Math.random() * 0.12})`;
    if (vertical) ctx.fillRect(i, 0, 1, 64); else ctx.fillRect(0, i, 64, 1);
  }
  return c;
}

function drawCoverBarbell(ctx: CanvasRenderingContext2D, cx: number, cy: number, span: number, c: { bg: string; fg: string; ac: string }) {
  const bar = span * 0.012;
  ctx.fillStyle = c.fg;
  ctx.fillRect(cx - span / 2, cy - bar / 2, span, bar);
  for (const side of [-1, 1]) {
    const px = cx + side * span * 0.36;
    ctx.fillStyle = c.ac;
    ctx.beginPath(); ctx.arc(px, cy, span * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.bg;
    ctx.beginPath(); ctx.arc(px, cy, span * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.ac;
    ctx.fillRect(px - side * span * 0.11, cy - span * 0.09, span * 0.035, span * 0.18);
    ctx.fillStyle = c.fg;
    ctx.fillRect(cx + side * span * 0.16 - span * 0.014, cy - span * 0.04, span * 0.028, span * 0.08);
  }
}

function coverCanvas(hob: Hob, Hb: number, f: Fonts): HTMLCanvasElement {
  const cw = 900, ch = Math.round((cw * Hb) / (W + OV));
  const c = canvas(cw, ch);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hob.bg; ctx.fillRect(0, 0, cw, ch);
  // gilt frame rule
  ctx.strokeStyle = hob.ac; ctx.lineWidth = 3;
  ctx.strokeRect(34, 34, cw - 68, ch - 68);
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, cw - 84, ch - 84);
  // photo box: contained, keeps its aspect, never cropped
  const pad = cw * 0.12;
  const areaX = pad, areaY = ch * 0.12, areaW = cw - 2 * pad, areaH = ch * 0.56;
  if (hob.img) {
    const im = hob.img;
    const s = Math.min(areaW / im.naturalWidth, areaH / im.naturalHeight);
    const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    const dx = areaX + (areaW - dw) / 2, dy = areaY + (areaH - dh) / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
    ctx.drawImage(im, dx, dy, dw, dh);
    ctx.restore();
    ctx.strokeStyle = hob.ac; ctx.lineWidth = 2;
    ctx.strokeRect(dx - 6, dy - 6, dw + 12, dh + 12);
  } else {
    // Gym: no photo, so a simple barbell
    drawCoverBarbell(ctx, cw / 2, areaY + areaH / 2, areaW * 0.92, hob);
  }
  // title and where
  const tx = pad, ty = areaY + areaH + ch * 0.07;
  ctx.fillStyle = hob.ac;
  ctx.fillRect(tx, ty - ch * 0.028, cw * 0.1, 4);
  const title = fitText(ctx, hob.title.toUpperCase(), { maxW: areaW, maxH: ch * 0.2, maxLines: 2, start: 150, family: f.display });
  drawFit(ctx, title, tx, ty, 'left', hob.fg);
  const wy = ty + title.lines.length * title.lh + ch * 0.02;
  ctx.font = `600 ${Math.round(cw * 0.026)}px ${f.text}`;
  ctx.fillStyle = hob.ac;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  setSpacing(ctx, '2px');
  ctx.fillText(hob.where.toUpperCase().slice(0, 44), tx, wy);
  setSpacing(ctx, '0px');
  return c;
}

function spineCanvas(hob: Hob, T: number, Hb: number, f: Fonts): HTMLCanvasElement {
  const cw = 180, ch = Math.round((cw * Hb) / T);
  const c = canvas(cw, ch);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hob.bg; ctx.fillRect(0, 0, cw, ch);
  // gilt bands near head and tail
  ctx.fillStyle = hob.ac;
  for (const k of [0.035, 0.065, 0.935, 0.965]) ctx.fillRect(0, ch * k, cw, ch * 0.009);
  // hinge joints where the boards meet the spine
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(0, 0, 3, ch); ctx.fillRect(cw - 3, 0, 3, ch);
  // title reads top to bottom
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(Math.PI / 2);
  const fit = fitText(ctx, hob.title.toUpperCase(), { maxW: ch * 0.6, maxH: cw * 0.66, maxLines: 1, start: 110, family: f.display });
  drawFit(ctx, fit, 0, -fit.size * 0.52, 'center', hob.fg);
  ctx.restore();
  return c;
}

function endpaperCanvas(hob: Hob, Hb: number): HTMLCanvasElement {
  const cw = 512, ch = Math.round((cw * Hb) / (W + OV));
  const c = canvas(cw, ch);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hob.ac; ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = 'rgba(34,32,29,.22)';
  for (let y = 12; y < ch; y += 22) for (let x = (((y / 22) % 2) ? 11 : 22); x < cw; x += 22) {
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  return c;
}

function titlePageCanvas(hob: Hob, H1: number, f: Fonts): HTMLCanvasElement {
  const cw = 800, ch = Math.round(cw * H1);
  const c = canvas(cw, ch);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hob.bg; ctx.fillRect(0, 0, cw, ch);
  const x = cw * 0.1;
  const title = fitText(ctx, hob.title, { maxW: cw * 0.8, maxH: ch * 0.28, maxLines: 2, weight: 800, family: f.display, start: 150 });
  const titleTop = ch * 0.9 - title.lines.length * title.lh;
  ctx.fillStyle = hob.ac;
  ctx.fillRect(x, titleTop - ch * 0.07, cw * 0.14, 5);
  ctx.font = `600 ${Math.round(cw * 0.03)}px ${f.text}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  setSpacing(ctx, '3px');
  ctx.fillStyle = hob.ac;
  ctx.fillText(hob.where.toUpperCase().slice(0, 48), x, titleTop - ch * 0.055);
  setSpacing(ctx, '0px');
  drawFit(ctx, title, x, titleTop, 'left', hob.fg);
  ctx.font = `500 ${Math.round(cw * 0.03)}px ${f.text}`;
  ctx.fillStyle = hob.fg; ctx.globalAlpha = 0.6;
  ctx.textAlign = 'right';
  ctx.fillText('1', cw * 0.9, ch * 0.94);
  ctx.globalAlpha = 1;
  return c;
}

function lerpCam(a: Cam, b: Cam, t: number): Cam {
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t,
    lx: a.lx + (b.lx - a.lx) * t, ly: a.ly + (b.ly - a.ly) * t, lz: a.lz + (b.lz - a.lz) * t,
    sy: a.sy + (b.sy - a.sy) * t,
  };
}

function lerpRect(a: Rect, b: Rect, t: number): Rect {
  return {
    left: a.left + (b.left - a.left) * t, top: a.top + (b.top - a.top) * t,
    width: a.width + (b.width - a.width) * t, height: a.height + (b.height - a.height) * t,
  };
}

function rectOf(r: DOMRect | Rect): Rect {
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function disposeMaterial(m: THREE.Material) {
  const holder = m as unknown as Record<string, THREE.Texture | null | undefined>;
  for (const key of ['map', 'bumpMap']) holder[key]?.dispose();
  m.dispose();
}

/* ---------- the mounted shelf ---------- */
export async function mountShelf3D(host: HTMLElement, data: BookData[], options: ShelfOptions = {}): Promise<Shelf3D> {
  const fonts: Fonts = {
    display: cssVar('--display', '"Arial Black", Arial, sans-serif'),
    text: cssVar('--text', 'Arial, sans-serif'),
  };
  await loadFonts(fonts);
  const images = await Promise.all(data.map((d) => loadImage(d.cover)));
  const hobs: Hob[] = data.map((d, i) => ({
    id: d.id, title: d.title, where: d.where, bg: d.bg, fg: d.fg, ac: d.accent, img: images[i], h: d.height || 1,
  }));

  const initialStyle = host.getAttribute('style') ?? '';
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvasEl = renderer.domElement;
  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvasEl.style.cssText = 'display:block;width:100%;height:100%;pointer-events:auto;touch-action:manipulation';
    host.appendChild(canvasEl);
  } catch (err) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw err;
  }

  /* camera state (a plain object that GSAP tweens) and framings */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);
  const camState: Cam = { x: 0, y: 0.62, z: 3, lx: 0, ly: 0.62, lz: -0.3, sy: 0 };
  let vw = 1, vh = 1;
  const aspect = () => vw / vh;
  const distFor = (halfW: number, halfH: number) => Math.max(halfH / TAN, halfW / (TAN * aspect()));
  const shelfCam = (): Cam => {
    // The host is the whole After hours section: keep the books to its lower half.
    const d = distFor(0.95, 1.7);
    return { x: 0, y: 0.5, z: -0.3 + d, lx: 0, ly: 0.5, lz: -0.3, sy: 0.15 };
  };
  const spreadCam = (): Cam => {
    const d = distFor(1.2, 0.95);
    return { x: 0, y: 0, z: 0.35 + d, lx: 0, ly: 0, lz: 0.35, sy: 0 };
  };
  const pageCam = (): Cam => {
    const d = Math.min(0.5 / (TAN * aspect()), 0.71 / TAN) * 0.98;
    return { x: 0.5, y: -0.26, z: 0.4 + d, lx: 0.5, ly: -0.26, lz: 0.4, sy: 0 };
  };
  const applyCam = (c: Cam) => Object.assign(camState, c);

  /* lights, as in the prototype */
  scene.add(new THREE.HemisphereLight('#fff1dc', '#2a2622', 0.85));
  const key = new THREE.DirectionalLight('#ffe2b8', 2.3);
  key.position.set(-2.6, 3.6, 3.2);
  key.target.position.set(0, 0.6, -0.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -2.2; key.shadow.camera.right = 2.2;
  key.shadow.camera.top = 2.2; key.shadow.camera.bottom = -1.2;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 12;
  key.shadow.radius = 7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.015;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#c9d4ff', 0.35);
  fill.position.set(3, 1.5, 4);
  scene.add(fill);

  const shelfRoot = new THREE.Group();
  scene.add(shelfRoot);

  /* shared materials */
  const bumpTex = (() => {
    const t = new THREE.CanvasTexture(noiseCanvas(256, 70));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    return t;
  })();
  const edgeV = texFromCanvas(stripeCanvas(true), true);
  const edgeH = texFromCanvas(stripeCanvas(false), true);
  [edgeV, edgeH].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); });
  const creamMat = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.9 });
  const pageMat = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.92, side: THREE.DoubleSide });
  const edgeVMat = new THREE.MeshStandardMaterial({ map: edgeV, roughness: 0.95 });
  const edgeHMat = new THREE.MeshStandardMaterial({ map: edgeH, roughness: 0.95 });
  const clothMat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, bumpMap: bumpTex, bumpScale: 1.4 });

  /* one book, in local frame L (cover faces +z, spine at -x) */
  function buildBook(hob: Hob, T: number): Book {
    const Hbk = BASE_H * hob.h;
    const Hb = Hbk + 2 * OV;
    const Bw = W + OV;
    const Tb = T - 2 * BT;                       // page block thickness
    const blockTop = Tb / 2 - 0.0285;
    const titleZ = blockTop + 0.0012;
    const bodyCloth = clothMat(hob.bg);

    const L = new THREE.Group();                 // pivot at spine bottom: (-W/2, -Hbk/2)

    // spine: half-ellipse bulging to -x
    const spineMat = new THREE.MeshStandardMaterial({
      map: texFromCanvas(spineCanvas(hob, T, Hb, fonts)), bumpMap: bumpTex, bumpScale: 1.0, roughness: 0.85,
    });
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, Hb, 40, 1, false, Math.PI, Math.PI), spineMat);
    spine.scale.set(BULGE, 1, T / 2);
    spine.position.set(-W / 2, 0, 0);
    spine.castShadow = true; spine.receiveShadow = true;
    L.add(spine);

    // front board (rotates about the spine hinge)
    const boardGeo = new THREE.BoxGeometry(Bw, Hb, BT);
    const coverMat = new THREE.MeshStandardMaterial({
      map: texFromCanvas(coverCanvas(hob, Hb, fonts)), roughness: 0.85, bumpMap: bumpTex, bumpScale: 0.6,
    });
    const endMat = new THREE.MeshStandardMaterial({ map: texFromCanvas(endpaperCanvas(hob, Hb)), roughness: 0.9 });
    const frontPivot = new THREE.Group();
    frontPivot.position.set(-W / 2, 0, T / 2 - BT / 2);
    const front = new THREE.Mesh(boardGeo, [bodyCloth, bodyCloth, bodyCloth, bodyCloth, coverMat, endMat]);
    front.position.set(Bw / 2, 0, 0);
    front.castShadow = true; front.receiveShadow = true;
    frontPivot.add(front);
    L.add(frontPivot);

    // back board (static)
    const back = new THREE.Mesh(boardGeo, [bodyCloth, bodyCloth, bodyCloth, bodyCloth, endMat, bodyCloth]);
    back.position.set(-W / 2 + Bw / 2, 0, -(T / 2 - BT / 2));
    back.castShadow = true; back.receiveShadow = true;
    L.add(back);

    // page block (static part)
    const blockZ0 = -Tb / 2;
    const blockD = blockTop - blockZ0;
    const block = new THREE.Mesh(new THREE.BoxGeometry(W, Hbk, blockD), [edgeVMat, creamMat, edgeHMat, edgeHMat, creamMat, creamMat]);
    block.position.set(0, 0, (blockTop + blockZ0) / 2);
    block.castShadow = true; block.receiveShadow = true;
    L.add(block);

    // title page (static, right-hand page once open)
    const titleMat = new THREE.MeshStandardMaterial({ map: texFromCanvas(titlePageCanvas(hob, Hbk, fonts)), roughness: 0.9 });
    const titlePage = new THREE.Mesh(new THREE.PlaneGeometry(W, Hbk), titleMat);
    titlePage.position.set(0, 0, titleZ);
    titlePage.receiveShadow = true;
    L.add(titlePage);

    // moving page sheets: they go with the cover; each one bends
    const sheets: Sheet[] = [];
    const sheetMeshes: THREE.Mesh[] = [];
    const sheetZ: number[] = [];
    for (let k = 0; k < NS; k++) {
      const z = Tb / 2 - 0.0015 - k * SHEET_STEP;
      sheetZ.push(z);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, Hbk, NC, 1), pageMat);
      m.frustumCulled = false;
      // Sheets cast soft shadows but don't receive them: self-shadowing on a bending plane breaks into blocks.
      m.castShadow = true; m.receiveShadow = false;
      L.add(m);
      sheetMeshes.push(m);
      sheets.push({ p: 0 });
    }

    // wrapper hierarchy: root (shelf slot, pivot at spine bottom) -> A (turn) -> L (offset)
    const root = new THREE.Group();
    const A = new THREE.Group();
    L.position.set(W / 2, Hbk / 2, 0);
    A.add(L);
    root.add(A);

    // invisible hit box for raycasting on the shelf
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(T, Hbk, 1),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hit.position.set(0, Hbk / 2, -0.5);
    root.add(hit);

    return {
      hob, T, Hbk, sheetZ, root, A, frontPivot, sheetMeshes,
      st: { beta: 0, sheets }, hit, shelfX: 0,
    };
  }

  /* sheet bending: each page is a column of segments whose heading turns along the page */
  const colX = new Float32Array(NC + 1), colZ = new Float32Array(NC + 1);
  function updateSheets(b: Book) {
    for (let k = 0; k < NS; k++) {
      const mesh = b.sheetMeshes[k];
      const p = b.st.sheets[k].p;
      const heading = p * TH_OPEN;
      const lam = 0.38 * Math.sin(Math.PI * p);   // far edge lags while the page is in motion
      let x = -W / 2, z = b.sheetZ[k];
      colX[0] = x; colZ[0] = z;
      const ds = W / NC;
      for (let i = 0; i < NC; i++) {
        const sm = (i + 0.5) / NC;
        const th = heading * (1 - lam * sm);
        x += Math.cos(th) * ds; z += Math.sin(th) * ds;
        colX[i + 1] = x; colZ[i + 1] = z;
      }
      const pos = mesh.geometry.attributes.position;
      const nor = mesh.geometry.attributes.normal;
      const cols = NC + 1;
      const hh = b.Hbk / 2;
      for (let v = 0; v < pos.count; v++) {
        const col = v % cols;
        const row = Math.floor(v / cols);
        pos.setXYZ(v, colX[col], row === 0 ? hh : -hh, colZ[col]);
        const th = heading * (1 - lam * (col / NC));
        nor.setXYZ(v, -Math.sin(th), 0, Math.cos(th));
      }
      pos.needsUpdate = true;
      nor.needsUpdate = true;
    }
  }

  /* build the shelf */
  const books: Book[] = [];
  hobs.forEach((hob, i) => {
    const b = buildBook(hob, SPINE_T[i % SPINE_T.length]);
    books.push(b);
    shelfRoot.add(b.root);
    b.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.userData.book = b; o.castShadow = true; } });
  });
  {
    const total = SPINE_T.slice(0, books.length).reduce((a, t) => a + t, 0) + GAP * (books.length - 1);
    let x = -total / 2;
    books.forEach((b) => {
      b.shelfX = x + b.T / 2;
      b.root.position.set(b.shelfX, 0, 0);
      b.root.rotation.set(0, 0, 0);
      b.A.rotation.set(0, Math.PI / 2, 0);
      x += b.T + GAP;
    });
  }
  // ledge (wood) and a wall that only takes shadow
  const wc = canvas(512, 512);
  const wctx = wc.getContext('2d')!;
  wctx.fillStyle = '#4b4032'; wctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    wctx.strokeStyle = `rgba(${Math.random() < 0.5 ? '20,14,8' : '120,100,74'},${0.05 + Math.random() * 0.12})`;
    wctx.lineWidth = 0.6 + Math.random() * 2.2;
    const y = Math.random() * 512;
    wctx.beginPath(); wctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) wctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 1.5 + (Math.random() - 0.5) * 1.2);
    wctx.stroke();
  }
  const woodTex = texFromCanvas(wc);
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.repeat.set(1.6, 1);
  const ledge = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.1, 1.4),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8, color: '#cdbfa6' }),
  );
  ledge.position.set(0, -0.05, -0.7);
  ledge.receiveShadow = true;
  shelfRoot.add(ledge);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.ShadowMaterial({ opacity: 0.3 }));
  wall.position.set(0, 2, -1.6);
  wall.receiveShadow = true;
  shelfRoot.add(wall);

  /* host sizing: the canvas follows the host element, which moves to full screen during open/close */
  function layout() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    vw = w; vh = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let placeholder: HTMLElement | null = null;
  function setRect(r: Rect) {
    const s = host.style;
    s.left = `${r.left}px`; s.top = `${r.top}px`; s.width = `${r.width}px`; s.height = `${r.height}px`;
  }
  function fullScreen() {
    const s = host.style;
    s.left = '0px'; s.top = '0px'; s.width = '100%'; s.height = '100%';
  }
  // Move the host onto <body> as a fixed layer at rect r, leaving a same-sized slot in the page.
  function detach(r: Rect) {
    if (!placeholder) {
      placeholder = document.createElement('div');
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.style.cssText = 'position:absolute;inset:0;visibility:hidden';
      host.replaceWith(placeholder);
      document.body.appendChild(host);
    }
    const s = host.style;
    s.position = 'fixed'; s.zIndex = '60'; s.margin = '0'; s.right = 'auto'; s.bottom = 'auto';
    setRect(r);
  }
  function attachBack() {
    if (!placeholder) return;
    placeholder.replaceWith(host);
    placeholder = null;
    host.setAttribute('style', initialStyle);
  }

  /* render loop: draws only when something changed (tweens, hover, resize, visibility) */
  let raf = 0;
  let visible = true;
  let disposed = false;
  let anim: gsap.core.Animation | null = null;
  let pendingDone: (() => void) | null = null;
  let hovered: Book | null = null;
  let active: Book | null = null;
  let mode: 'shelf' | 'opening' | 'open' | 'closing' = 'shelf';
  let busy = false;

  function invalidate() {
    if (raf || !visible || disposed) return;
    raf = requestAnimationFrame(loop);
  }
  function loop() {
    raf = 0;
    if (active && (mode === 'opening' || mode === 'open' || mode === 'closing')) {
      active.frontPivot.rotation.y = -active.st.beta;
      updateSheets(active);
    }
    camera.position.set(camState.x, camState.y, camState.z);
    camera.lookAt(camState.lx, camState.ly, camState.lz);
    camera.setViewOffset(vw, vh, 0, -camState.sy * vh, vw, vh);
    renderer.render(scene, camera);
  }

  const find = (id: string) => books.find((b) => b.hob.id === id) ?? null;

  /* hover lift and picking */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(e: PointerEvent | MouseEvent): Book | null {
    const r = canvasEl.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(books.map((b) => b.hit), false);
    return hits.length ? (hits[0].object.userData.book as Book) : null;
  }
  function setHover(b: Book | null) {
    if (b === hovered) return;
    if (hovered && mode === 'shelf') gsap.to(hovered.root.position, { y: 0, duration: 0.3, ease: 'power2.out', onUpdate: invalidate });
    hovered = b;
    if (b && mode === 'shelf') gsap.to(b.root.position, { y: b.Hbk * 0.04, duration: 0.3, ease: 'power2.out', onUpdate: invalidate });
    canvasEl.style.cursor = b ? 'pointer' : 'default';
    invalidate();
  }

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    setHover(mode === 'shelf' && !busy ? pick(e) : null);
  };
  const onLeave = () => setHover(null);
  const onClick = (e: MouseEvent) => {
    if (mode !== 'shelf' || busy) return;
    const b = pick(e);
    if (b && options.onPick) options.onPick(b.hob.id);
  };
  canvasEl.addEventListener('pointermove', onMove);
  canvasEl.addEventListener('pointerleave', onLeave);
  canvasEl.addEventListener('click', onClick);

  /* open: the prototype's timeline; the canvas takes over the screen as it starts */
  function open(id: string): Promise<void> {
    const b = find(id);
    if (!b || busy || mode !== 'shelf') return Promise.resolve();
    setHover(null);
    busy = true; mode = 'opening'; active = b;
    const { root, A, st } = b;
    const hy = -b.Hbk / 2;
    return new Promise<void>((resolve) => {
      pendingDone = resolve;
      const tl = gsap.timeline({
        onUpdate: invalidate,
        onComplete: () => {
          mode = 'open'; fullScreen(); layout(); applyCam(pageCam()); invalidate();
          busy = false; pendingDone = null; anim = null; resolve();
        },
      });
      anim = tl;
      // The canvas leaves the page and grows over the header to the full
      // screen while the book comes off the shelf (one continuous move).
      scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      const r0 = rectOf(host.getBoundingClientRect());
      detach(r0);
      const grow = { t: 0 };
      tl.to(grow, { t: 1, duration: 0.6, ease: 'expo.inOut', onUpdate: () => {
        setRect(lerpRect(r0, { left: 0, top: 0, width: innerWidth, height: innerHeight }, grow.t)); layout();
      } }, 0.1);
      // 1. tip out by the top, slide toward the camera
      tl.to(root.position, { z: 0.35, duration: 0.32, ease: 'power2.out' }, 0);
      tl.to(root.rotation, { x: TILT, duration: 0.32, ease: 'power2.out' }, 0);
      // 2. turn to face the camera and move to the centre
      tl.to(root.rotation, { x: 0, duration: 0.7, ease: 'expo.inOut' }, 0.32);
      tl.to(A.rotation, { y: 0, duration: 0.7, ease: 'expo.inOut' }, 0.32);
      tl.to(root.position, { x: -0.5, y: hy, duration: 0.7, ease: 'expo.inOut' }, 0.32);
      tl.to(camState, { ...spreadCam(), duration: 0.7, ease: 'expo.inOut' }, 0.32);
      // 3. open the cover, the sheets follow with a stagger, the spread centres
      tl.to(st, { beta: TH_OPEN, duration: 0.8, ease: 'power3.inOut' }, 1.02);
      tl.to(root.position, { x: 0, duration: 0.8, ease: 'power3.inOut' }, 1.02);
      for (let k = 0; k < NS; k++) {
        tl.to(st.sheets[k], { p: 1, duration: 0.8, ease: 'power3.inOut' }, 1.1 + 0.06 * k);
      }
      // 4. dolly into the title page until it fills the frame
      tl.to(camState, { ...pageCam(), duration: 0.6, ease: 'expo.inOut' }, 2.0);
    });
  }

  /* close: start from the end of open (book open, title page full screen), play it back into its slot */
  function closeFrom(id: string): Promise<void> {
    const b = find(id);
    if (!b || busy || mode !== 'shelf') return Promise.resolve();
    setHover(null);
    busy = true; mode = 'closing'; active = b;
    const { root, A, st } = b;
    const hy = -b.Hbk / 2;
    st.beta = TH_OPEN;
    st.sheets.forEach((s) => { s.p = 1; });
    root.position.set(0, hy, 0);
    root.rotation.set(0, 0, 0);
    A.rotation.set(0, 0, 0);
    detach(rectOf(host.getBoundingClientRect()));
    fullScreen();
    layout();
    applyCam(pageCam());
    invalidate();
    return new Promise<void>((resolve) => {
      pendingDone = resolve;
      const tl = gsap.timeline({
        onUpdate: invalidate,
        onComplete: () => {
          attachBack();
          layout();
          applyCam(shelfCam());
          mode = 'shelf'; busy = false; active = null; anim = null; pendingDone = null;
          st.beta = 0;
          st.sheets.forEach((s) => { s.p = 0; });
          invalidate();
          resolve();
        },
      });
      anim = tl;
      // cover shuts, sheets follow
      tl.to(camState, { ...spreadCam(), duration: 0.3, ease: 'power2.inOut' }, 0.1);
      tl.to(st, { beta: 0, duration: 0.6, ease: 'power3.inOut' }, 0.5);
      for (let k = NS - 1; k >= 0; k--) {
        tl.to(st.sheets[k], { p: 0, duration: 0.5, ease: 'power3.inOut' }, 0.3 + 0.04 * (NS - 1 - k));
      }
      tl.to(root.position, { x: -0.5, duration: 0.6, ease: 'power3.inOut' }, 0.5);
      // return to the slot, tip back in, straighten
      tl.to(root.position, { x: b.shelfX, y: 0, z: 0, duration: 0.7, ease: 'expo.inOut' }, 1.1);
      tl.to(A.rotation, { y: Math.PI / 2, duration: 0.7, ease: 'expo.inOut' }, 1.1);
      tl.to(root.rotation, { x: TILT, duration: 0.2, ease: 'power2.out' }, 1.1);
      tl.to(root.rotation, { x: 0, duration: 0.25, ease: 'power2.inOut' }, 1.3);
      // the camera pulls back to the shelf and the canvas shrinks into the page
      const back = { t: 0 };
      const rFull = rectOf(host.getBoundingClientRect());
      tl.to(camState, { ...shelfCam(), duration: 0.7, ease: 'expo.inOut' }, 1.1);
      tl.to(back, { t: 1, duration: 0.6, ease: 'expo.inOut', onUpdate: () => {
        const r1 = placeholder ? rectOf(placeholder.getBoundingClientRect()) : rFull;
        setRect(lerpRect(rFull, r1, back.t)); layout();
      } }, 1.2);
    });
  }

  function highlight(id: string | null) {
    if (mode !== 'shelf') return;
    setHover(id ? find(id) : null);
  }

  /* resize and visibility */
  const ro = new ResizeObserver(() => {
    layout();
    if (!busy && mode === 'shelf') applyCam(shelfCam());
    if (!busy && mode === 'open') applyCam(pageCam());
    invalidate();
  });
  ro.observe(host);
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) invalidate();
  }, { threshold: 0 });
  io.observe(host);

  /* boot: first frame of the shelf */
  layout();
  applyCam(shelfCam());
  shelfRoot.updateMatrixWorld(true);
  invalidate();

  return {
    open,
    closeFrom,
    highlight,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      anim?.kill();
      anim = null;
      const settle = pendingDone;
      pendingDone = null;
      gsap.killTweensOf(camState);
      for (const b of books) gsap.killTweensOf([b.root.position, b.root.rotation, b.A.rotation, b.st, ...b.st.sheets]);
      gsap.killTweensOf(hovered?.root.position ?? []);
      io.disconnect();
      ro.disconnect();
      canvasEl.removeEventListener('pointermove', onMove);
      canvasEl.removeEventListener('pointerleave', onLeave);
      canvasEl.removeEventListener('click', onClick);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach(disposeMaterial);
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvasEl.remove();
      if (placeholder) {
        host.remove();
        placeholder.remove();
        placeholder = null;
      } else {
        host.setAttribute('style', initialStyle);
      }
      settle?.();
    },
  };
}
