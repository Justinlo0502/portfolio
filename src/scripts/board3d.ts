// Interactive 3D model of a real board (Board.astro, "3D" view).
// The .glb is exported from Justin's KiCad file by scripts/kicad/model.sh:
// one node per footprint (named by reference designator) plus the board's
// physical layers (core, copper, mask, silk). Loaded only when someone opens
// the 3D view, so three.js never touches the first paint.
//
// Drag to turn, pinch or ctrl/cmd + scroll to zoom (plain scroll keeps
// scrolling the page), the slider pulls the parts and layers apart, and
// pointing at a part names it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface Viewer { explode(f: number): void; flip(): void; reset(): void; dispose(): void }
type Parts = Record<string, string>;

export async function mountBoard3D(host: HTMLElement, url: string, parts: Parts, tip: HTMLElement): Promise<Viewer> {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Studio lighting with contrast: a dim environment for reflections, one
  // warm key light low from the side so parts cast real shadows across the
  // board, and a cool rim from behind to separate the edges from the field.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  const key = new THREE.DirectionalLight(0xffe9c9, 3.2);
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.4);
  const fill = new THREE.HemisphereLight(0xf1ece2, 0x1d2240, 0.35);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target, rim, fill);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.001, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableZoom = false; // our own wheel/pinch handling below
  controls.autoRotate = !still;
  controls.autoRotateSpeed = 0.8;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  // Centre the board on the origin, millimetres -> scene units stay metres.
  const box = new THREE.Box3().setFromObject(model);
  // Centre on the board, not on everything (an antenna would pull it off-centre).
  const boardBox = new THREE.Box3();
  {
    const r0 = model.children.length === 1 && !model.children[0].name ? model.children[0] : model;
    for (const o of r0.children) if (!parts[o.name]) boardBox.expandByObject(o);
  }
  const centre = (boardBox.isEmpty() ? box : boardBox).getCenter(new THREE.Vector3()).lerp(box.getCenter(new THREE.Vector3()), 0.45);
  model.position.sub(centre);
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);
  const size = box.getSize(new THREE.Vector3());
  // Frame the board itself (its widest flat layer), so a long antenna or cable
  // doesn't shrink the board to a speck.
  let span = Math.max(size.x, size.z);
  {
    const r0 = model.children.length === 1 && !model.children[0].name ? model.children[0] : model;
    let best = 0;
    for (const o of r0.children) {
      if (parts[o.name]) continue;
      const s = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
      best = Math.max(best, s.x, s.z);
    }
    if (best > 0) span = Math.min(span, best * 1.6);
  }
  key.position.set(-span * 0.9, span * 1.1, span * 0.5);
  rim.position.set(span * 0.8, span * 0.5, -span * 1.1);
  const sc = key.shadow.camera;
  sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.near = span * 0.1; sc.far = span * 4;
  sc.updateProjectionMatrix();
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    // KiCad's materials come out flat and bright; give them some depth.
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
      if (!mat.color) continue;
      const hsl = { h: 0, s: 0, l: 0 };
      mat.color.getHSL(hsl);
      if (hsl.l > 0.8) mat.color.setHSL(hsl.h, hsl.s, 0.8); // white plastic reads as ivory, not paper
      if (hsl.s > 0.15) mat.color.offsetHSL(0, 0.08, -0.06); // mask, copper and bodies a touch richer
      mat.roughness = Math.min(mat.roughness ?? 1, 0.7);
    }
  });

  // Explode: parts above the board rise, parts below sink, and the board's own
  // layers spread in proportion to where they sit in the stack.
  const root = model.children.length === 1 && !model.children[0].name ? model.children[0] : model;
  // Measure from the board itself (its thickest layer, the core), not from the
  // middle of everything: tall connectors would otherwise drag the centre up.
  const boxes = root.children.map((o) => ({ o, b: new THREE.Box3().setFromObject(o) }));
  const core = boxes.filter(({ o }) => !parts[o.name]).sort((a, b) => (b.b.max.y - b.b.min.y) - (a.b.max.y - a.b.min.y))[0];
  const boardY = core ? (core.b.min.y + core.b.max.y) / 2 : centre.y;
  const all = boxes.map(({ o, b }) => ({ o, y0: o.position.y, cy: (b.min.y + b.max.y) / 2 - boardY, part: !!parts[o.name] }));
  // Board layers (core, copper, mask, silk) spread evenly in stack order;
  // parts clear the outermost layer on their own side.
  const layers = all.filter((m) => !m.part).sort((a, b) => a.cy - b.cy);
  const mid = (layers.length - 1) / 2;
  const STEP = 0.07;
  const offs = new Map(layers.map((m, i) => [m, (i - mid) * STEP]));
  const edge = (mid + 1.6) * STEP;
  const movers = all.map((m) => ({ ...m, k: m.part ? Math.sign(m.cy || 1) * edge : offs.get(m)! }));
  const explode = (f: number) => {
    for (const m of movers) m.o.position.y = m.y0 + m.k * span * f;
    fit(f);
  };
  const target = new THREE.Vector3();
  const FAR = 2.5;
  let spread = 0;
  const home = () => {
    // far enough that the long side fits the frame's width, whatever its shape
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(span * FAR * 0.8, (span * 0.62) / (half * Math.min(camera.aspect, 1.6)));
    camera.position.set(d * 0.55, d * 0.62, d * 0.56).normalize().multiplyScalar(d);
    controls.target.copy(target);
    controls.update();
  };
  // Pulling the board apart makes it taller, so ease the camera back with it.
  function fit(f: number) {
    const v = camera.position.clone().sub(controls.target);
    v.multiplyScalar((1 + f * 0.3) / (1 + spread * 0.3));
    camera.position.copy(controls.target).add(v);
    spread = f;
  }
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  home();

  // Zoom: pinch (two pointers) or ctrl/cmd + wheel, so the page still scrolls.
  const zoomBy = (k: number) => {
    const v = camera.position.clone().sub(controls.target);
    const d = THREE.MathUtils.clamp(v.length() * k, span * 0.6, span * 6);
    camera.position.copy(controls.target).add(v.setLength(d));
  };
  const onWheel = (e: WheelEvent) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * 0.0025));
  };
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
  const touches = new Map<number, PointerEvent>();
  let pinch0 = 0;
  const pd = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, e); if (touches.size === 2) pinch0 = pd(); controls.autoRotate = false; });
  el.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e);
    if (touches.size === 2) { const d = pd(); zoomBy(pinch0 / d); pinch0 = d; }
    hover(e);
  });
  const up = (e: PointerEvent) => { touches.delete(e.pointerId); };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', (e) => { up(e); tip.hidden = true; });

  // Point at a part: name it.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hover = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && touches.size) return;
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(model, true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !parts[o.name]) o = o.parent;
    if (!o) { tip.hidden = true; return; }
    tip.textContent = `${o.name} · ${parts[o.name]}`;
    tip.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 10}px)`;
    tip.hidden = false;
  };

  let raf = 0, visible = true;
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible && !raf) loop(); });
  io.observe(host);
  const loop = () => {
    if (!visible) { raf = 0; return; }
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  loop();

  let flipped = false;
  return {
    explode,
    flip() {
      flipped = !flipped;
      pivot.rotation.x = flipped ? Math.PI : 0;
    },
    reset() { flipped = false; pivot.rotation.x = 0; explode(0); spread = 0; home(); },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose();
      renderer.domElement.removeEventListener('wheel', onWheel);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x?.dispose()); });
      pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
