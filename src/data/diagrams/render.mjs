// Block diagram engine: one def file in, an SVG string out. No dependencies.
// Used by src/components/Diagram.astro (mode 'page') and scripts/diagrams/build.mjs
// (mode 'file', for docs/diagrams/). Check a def with `npm run diagrams <name>`.
//
// DATA FORMAT: src/data/diagrams/<name>.mjs, `export default { ... }`
//
//   name    'system'             must match the file name
//   title   'The whole loop'
//   alt     one full sentence for screen readers
//   zones   { id: { label: 'VERCEL' } }                  dashed boundary (optional)
//   blocks  { id: { label, sub, kind, note } }           DEF ORDER IS TAB ORDER
//             label  text face; sub  smaller mono. '\n' makes a new line (nothing auto-wraps).
//             kind   'block' (default) | 'store' | 'person' | 'screen' | 'decision'
//             note   one or two plain sentences, shown when the block is picked
//   wires   { id: { from, to, label, style, step } }
//             style  'signal' (solid, default) | 'bus' (thick, slash) | 'control' (dashed)
//             step   order in the travelling pulse. Same number = run together.
//                    An array ([4, 9]) sends the pulse down that wire twice. Omit = no pulse.
//   layouts { wide: L, tall: L }   where
//     L = { w, h,
//           zones:  { id: [x, y, w, h, corner] },   corner: 'tl' (default) 'tr' 'bl' 'br' for its label
//           blocks: { id: [x, y, w, h] },           every block, in both layouts
//           wires:  { id: { out, in, via, labelAt } } }
//       out/in   side of the from/to block: 'l' 'r' 't' 'b', or ['r', 0.3] for a point
//                0..1 along that side (left to right, top to bottom). Diamonds: sides only.
//       via      corner points [[x, y], ...]. Every segment must be horizontal or vertical.
//       labelAt  [x, y, anchor]. y is the VERTICAL CENTRE of the label (not the baseline);
//                anchor 'start' | 'middle' (default) | 'end'. Omit: middle of the longest segment.
//
// SIZES (viewBox units; see SIZE below). Keep wide.w <= 1030 (the component shows
// wide only when text would be >= 11px, so a wider drawing means more screens get
// the tall one; over 1200 fails lint). Keep tall.w between 360 and 390.
// Width guide per character: label 0.6 x size, sub / wire / zone (mono) 0.7 x size.
//   wide: label 17, sub 14, wire 14    tall: label 15, sub 12, wire 12

export const SIZE = {
  wide: { label: 17, sub: 14, wire: 14, zone: 14 },
  tall: { label: 15, sub: 12, wire: 12, zone: 12 },
};
export const STEP_S = 0.9;
export const PAUSE_S = 1.8;
const COLOURS = { ink: '#22301f', paper: '#dfe5d0', accent: '#a8442c', blue: '#2c3a63' };
// Block colours, by role, from the site's printed palette: [fill, text and linework].
// A block takes its kind's tone unless its data says `tone: '...'`.
const TONES = {
  ochre: ['#e0b25a', '#22301f'],  // people
  indigo: ['#2c3a63', '#f3ecdc'], // files and folders
  sky: ['#a3c0c6', '#22301f'],    // machines doing work
  clay: ['#a8442c', '#fbf3e6'],   // decisions
  moss: ['#4f5f47', '#f3ecdc'],   // what ends up on a screen
  rose: ['#e3b7a0', '#22301f'],   // outside help
};
const KIND_TONE = { person: 'ochre', store: 'indigo', screen: 'moss', decision: 'clay', block: 'sky' };
const ARROW = 10;

export const lines = (s) => (s ? String(s).split('\n') : []);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v) => Math.round(v * 100) / 100;

function port(r, side) {
  const [s, f = 0.5] = Array.isArray(side) ? side : [side];
  const [x, y, w, h] = r;
  if (s === 'l') return [n(x), n(y + h * f)];
  if (s === 'r') return [n(x + w), n(y + h * f)];
  if (s === 't') return [n(x + w * f), n(y)];
  if (s === 'b') return [n(x + w * f), n(y + h)];
  throw new Error(`bad side ${JSON.stringify(side)}`);
}

const segments = (pts) => pts.slice(1).map((p, i) => [pts[i], p]);
const segLen = ([a, b]) => Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);

function textBox(x, y, anchor, rows, size) {
  const w = Math.max(...rows.map((r) => r.length)) * size * 0.7 + 6;
  const h = rows.length * size * 1.25 + 2;
  const left = anchor === 'start' ? x - 3 : anchor === 'end' ? x - w + 3 : x - w / 2;
  return [left, y - h / 2, w, h];
}

/** Everything positioned, so the renderer and the lint agree. */
export function geometry(def, layoutName) {
  const L = def.layouts[layoutName];
  const size = SIZE[layoutName];
  const wires = {};
  for (const [id, wire] of Object.entries(def.wires)) {
    const at = L.wires?.[id];
    const a = L.blocks[wire.from];
    const b = L.blocks[wire.to];
    if (!at || !a || !b) continue;
    const pts = [port(a, at.out), ...(at.via ?? []), port(b, at.in)];
    let label = null;
    if (wire.label) {
      const longest = segments(pts).reduce((m, s) => (segLen(s) > segLen(m) ? s : m));
      const [x, y, anchor = 'middle'] = at.labelAt ?? [(longest[0][0] + longest[1][0]) / 2, (longest[0][1] + longest[1][1]) / 2];
      const rows = lines(wire.label);
      label = { x, y, anchor, rows, box: textBox(x, y, anchor, rows, size.wire) };
    }
    wires[id] = { pts, label, side: { out: at.out, in: at.in } };
  }
  const zones = {};
  for (const [id, zone] of Object.entries(def.zones ?? {})) {
    const z = L.zones?.[id];
    if (!z) continue;
    const [x, y, w, h, corner = 'tl'] = z;
    const rows = [zone.label];
    const bw = zone.label.length * size.zone * 0.77 + 10; // letterspaced
    const bx = corner[1] === 'r' ? x + w - bw - 10 : x + 10;
    const by = corner[0] === 'b' ? y + h : y;
    zones[id] = { rect: [x, y, w, h], label: { x: bx + bw / 2, y: by, rows, box: [bx, by - size.zone * 0.65, bw, size.zone * 1.3] } };
  }
  return { w: L.w, h: L.h, size, blocks: L.blocks, wires, zones };
}

/** Area inside a block that text may use: [x, y, w, h]. */
export function textArea(rect, kind, layoutName) {
  const [x, y, w, h] = rect;
  if (kind === 'decision') return [x + w * 0.17, y + h * 0.17, w * 0.66, h * 0.66];
  if (kind === 'store') return [x + 6, y, w - 6, h];
  if (kind === 'screen') return [x, y + 14, w, h - 14];
  if (kind === 'person') { const g = layoutName === 'wide' ? 24 : 22; return [x, y + g, w, h - g]; }
  return rect;
}

export function blockText(block, layoutName) {
  const s = SIZE[layoutName];
  const rows = [
    ...lines(block.label).map((t) => ({ t, cls: 'dg-lbl', size: s.label, lh: s.label * 1.2, cw: 0.6 })),
    ...lines(block.sub).map((t) => ({ t, cls: 'dg-sub', size: s.sub, lh: s.sub * 1.35, cw: 0.7 })),
  ];
  const gap = block.sub && block.label ? 2 : 0;
  return {
    rows, gap,
    width: Math.max(0, ...rows.map((r) => r.t.length * r.size * r.cw)),
    height: rows.reduce((a, r) => a + r.lh, gap),
  };
}

function shape(rect, kind, cls) {
  const [x, y, w, h] = rect;
  if (kind === 'decision') return `<path class="${cls}" d="M${n(x + w / 2)} ${y}L${x + w} ${n(y + h / 2)}L${n(x + w / 2)} ${y + h}L${x} ${n(y + h / 2)}Z"/>`;
  return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
}

// The extra linework that tells the kinds apart.
function detail(rect, kind) {
  const [x, y, w] = rect;
  const h = rect[3];
  if (kind === 'store') return `<path class="dg-detail" d="M${x + 6} ${y}v${h}"/>`;
  if (kind === 'screen') {
    return `<path class="dg-detail" d="M${x} ${y + 14}h${w}"/>` + [6, 14, 22].map((d) => `<rect class="dg-detail" x="${x + d}" y="${y + 4.5}" width="5" height="5"/>`).join('');
  }
  if (kind === 'person') {
    const cx = n(x + w / 2);
    return `<circle class="dg-detail" cx="${cx}" cy="${y + 10}" r="4.5"/><path class="dg-detail" d="M${n(cx - 10)} ${y + 24}v-1c0-5 4-7.500 10-7.500s10 2.500 10 7.500v1"/>`;
  }
  return '';
}

const pathD = (pts) => 'M' + pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L');

function arrowHead(pts) {
  const [a, b] = [pts.at(-2), pts.at(-1)];
  const dx = Math.sign(b[0] - a[0]);
  const dy = Math.sign(b[1] - a[1]);
  const base = [b[0] - dx * ARROW, b[1] - dy * ARROW];
  return {
    head: `M${n(b[0])} ${n(b[1])}L${n(base[0] - dy * 4.5)} ${n(base[1] + dx * 4.5)}L${n(base[0] + dy * 4.5)} ${n(base[1] - dx * 4.5)}Z`,
    line: [...pts.slice(0, -1), [b[0] - dx * (ARROW - 1), b[1] - dy * (ARROW - 1)]],
  };
}

function slash(pts) {
  const [a, b] = segments(pts).reduce((m, s) => (segLen(s) > segLen(m) ? s : m));
  const x = a[0] + (b[0] - a[0]) * 0.28;
  const y = a[1] + (b[1] - a[1]) * 0.28;
  return `<path class="dg-slash" d="M${n(x - 4)} ${n(y + 7)}L${n(x + 4)} ${n(y - 7)}"/>`;
}

function rowsSvg(cls, x, y, rows, size, anchor = 'middle') {
  const lh = size * 1.25;
  const top = y - ((rows.length - 1) * lh) / 2;
  return rows.map((r, i) => `<text class="${cls}" x="${n(x)}" y="${n(top + i * lh + size * 0.35)}" text-anchor="${anchor}">${esc(r)}</text>`).join('');
}

// Pulse timing: distinct step numbers, in order, one slot each, then a pause.
function timing(def) {
  const stepsOf = (w) => (w.step === undefined ? [] : [w.step].flat());
  const order = [...new Set(Object.values(def.wires).flatMap(stepsOf))].sort((a, b) => a - b);
  const total = order.length * STEP_S + PAUSE_S;
  const slots = {};
  for (const [id, w] of Object.entries(def.wires)) slots[id] = stepsOf(w).map((s) => order.indexOf(s));
  const lit = {}; // block id -> moments it lights up (seconds)
  for (const [id, w] of Object.entries(def.wires)) {
    for (const i of slots[id]) {
      (lit[w.to] ??= []).push((i + 1) * STEP_S - 0.15);
      // A block that only sends at this point lights as the pulse leaves it.
      const fed = Object.entries(def.wires).some(([other, v]) => v.to === w.from && slots[other].some((j) => j < i));
      if (!fed) (lit[w.from] ??= []).push(i * STEP_S);
    }
  }
  return { total, slots, lit };
}

const pc = (t, total) => `${n(Math.min(100, Math.max(0, (t / total) * 100)))}%`;

function pulseFrames(name, slots, length, total) {
  const stops = [`0%{stroke-dashoffset:26;opacity:0}`];
  for (const i of [...slots].sort((a, b) => a - b)) {
    const a = i * STEP_S;
    const b = a + STEP_S;
    stops.push(`${pc(a - 0.005, total)}{stroke-dashoffset:26;opacity:0}`, `${pc(a, total)}{stroke-dashoffset:26;opacity:1}`,
      `${pc(b, total)}{stroke-dashoffset:${-length};opacity:1}`, `${pc(b + 0.005, total)}{stroke-dashoffset:${-length};opacity:0}`);
  }
  stops.push(`100%{stroke-dashoffset:26;opacity:0}`);
  return `@keyframes ${name}{${stops.join('')}}`;
}

function litFrames(name, times, total) {
  const spans = [];
  for (const t of [...times].sort((a, b) => a - b)) {
    const last = spans.at(-1);
    if (last && t <= last[1] + 0.2) last[1] = t + 0.9;
    else spans.push([t, t + 0.9]);
  }
  const stops = spans.flatMap(([a, b]) => [`${pc(a - 0.1, total)}{opacity:0}`, `${pc(a + 0.05, total)}{opacity:1}`, `${pc(b, total)}{opacity:1}`, `${pc(b + 0.35, total)}{opacity:0}`]);
  return `@keyframes ${name}{0%{opacity:0}${stops.join('')}100%{opacity:0}}`;
}

function styles(scope, size, mode) {
  const file = mode === 'file';
  const c = (k) => (file ? COLOURS[k] : `var(--dg-${k}, ${COLOURS[k]})`);
  const sans = file ? `system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif` : `var(--text, system-ui, sans-serif)`;
  const mono = file ? `ui-monospace,SFMono-Regular,Menlo,Consolas,'DejaVu Sans Mono',monospace` : `var(--mono, ui-monospace, monospace)`;
  const s = `.${scope}`;
  return [
    `${s} path,${s} rect,${s} circle{fill:none;stroke:${c('ink')};stroke-width:1.5;stroke-linejoin:miter}`,
    `${s} .dg-shape,${s} .dg-knock,${s} .dg-bg{fill:${c('paper')}}`,
    `${s} .dg-knock,${s} .dg-bg{stroke:none}`,
    `${s} .dg-zone{stroke:${c('blue')};stroke-width:1.25;stroke-dasharray:7 5;fill:${c('blue')};fill-opacity:0.06}`,
    `${s} .dg-head{fill:${c('ink')};stroke:none}`,
    `${s} .dg-bus .dg-line{stroke-width:4}`,
    `${s} .dg-control .dg-line{stroke-dasharray:6 4}`,
    `${s} .dg-slash{stroke-width:1.5}`,
    `${s} .dg-pulse{stroke:${c('accent')};stroke-width:3.5;opacity:0}`,
    `${s} .dg-bus .dg-pulse{stroke-width:6}`,
    `${s} .dg-glow{stroke:${c('accent')};stroke-width:3;opacity:0}`,
    `${s} .dg-ring{stroke:none}`,
    `${s} text{fill:${c('ink')};stroke:none}`,
    ...Object.entries(TONES).flatMap(([k, [fill, text]]) => [`${s} .dg-t-${k} .dg-shape{fill:${fill}}`, ...(text === COLOURS.ink ? [] : [`${s} .dg-t-${k} text{fill:${text}}`, `${s} .dg-t-${k} .dg-detail{stroke:${text}}`])]),
    `${s} .dg-lbl{font:600 ${size.label}px ${sans}}`,
    `${s} .dg-sub,${s} .dg-wl{font:400 ${size.sub}px ${mono};letter-spacing:0}`,
    `${s} .dg-wl{font-size:${size.wire}px}`,
    `${s} .dg-zl{font:500 ${size.zone}px ${mono};letter-spacing:0.07em;fill:${c('blue')}}`,
  ].join('');
}

export function renderDiagram(def, layoutName, { mode = 'page' } = {}) {
  const g = geometry(def, layoutName);
  const file = mode === 'file';
  const scope = `dg-${def.name}-${layoutName}`;
  const { total, slots, lit } = timing(def);
  const anim = [];
  const frames = [];
  const animate = (cls, name) => anim.push(`.${scope} .${cls}{animation:${name} ${n(total)}s linear infinite}`);

  const zones = Object.values(g.zones);
  const zoneRects = zones.map((z) => `<rect class="dg-zone" x="${z.rect[0]}" y="${z.rect[1]}" width="${z.rect[2]}" height="${z.rect[3]}"/>`).join('');
  const zoneLabels = zones.map(({ label }) => {
    const [x, y, w, h] = label.box;
    return `<rect class="dg-knock" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/>` + rowsSvg('dg-zl', label.x, label.y, label.rows, g.size.zone);
  }).join('');

  const wireEls = [];
  const labelEls = [];
  for (const [id, w] of Object.entries(g.wires)) {
    const wire = def.wires[id];
    const { head, line } = arrowHead(w.pts);
    let pulse = '';
    if (slots[id].length) {
      const length = Math.round(segments(w.pts).reduce((a, s) => a + segLen(s), 0));
      const key = `${scope}-w-${id}`;
      pulse = `<path class="dg-pulse dg-p-${id}" d="${pathD(w.pts)}" pathLength="${length}" stroke-dasharray="26 ${length + 100}"/>`;
      frames.push(pulseFrames(key, slots[id], length, total));
      animate(`dg-p-${id}`, key);
    }
    const style = wire.style ?? 'signal';
    wireEls.push(`<g class="dg-wire dg-${style}" data-wire="${id}" data-from="${wire.from}" data-to="${wire.to}"><path class="dg-line" d="${pathD(line)}"/>${style === 'bus' ? slash(w.pts) : ''}<path class="dg-head" d="${head}"/>${pulse}</g>`);
    if (w.label) {
      const [x, y, bw, bh] = w.label.box;
      labelEls.push(`<g class="dg-wirelabel" data-wire="${id}"><rect class="dg-knock" x="${n(x)}" y="${n(y)}" width="${n(bw)}" height="${n(bh)}"/>${rowsSvg('dg-wl', w.label.x, w.label.y, w.label.rows, g.size.wire, w.label.anchor)}</g>`);
    }
  }

  const blockEls = Object.entries(def.blocks).map(([id, block]) => {
    const rect = g.blocks[id];
    if (!rect) return '';
    const kind = block.kind ?? 'block';
    const [ax, ay, aw, ah] = textArea(rect, kind, layoutName);
    const text = blockText(block, layoutName);
    let top = ay + (ah - text.height) / 2;
    if (kind === 'person') top = ay + (ah - text.height) / 2 + 1;
    const out = text.rows.map((r, i) => {
      if (i && r.cls === 'dg-sub' && text.rows[i - 1].cls === 'dg-lbl') top += text.gap;
      const y = top + r.lh / 2 + r.size * 0.35;
      top += r.lh;
      return `<text class="${r.cls}" x="${n(ax + aw / 2)}" y="${n(y)}" text-anchor="middle">${esc(r.t)}</text>`;
    }).join('');
    let glow = '';
    if (lit[id]) {
      const key = `${scope}-b-${id}`;
      glow = shape(rect, kind, `dg-glow dg-g-${id}`);
      frames.push(litFrames(key, lit[id], total));
      animate(`dg-g-${id}`, key);
    }
    const [x, y, w, h] = rect;
    const name = [...lines(block.label), ...lines(block.sub)].join(' ').replace(/www\. /, 'www.');
    const a11y = file ? '' : ` tabindex="0" role="button" aria-pressed="false" aria-label="${esc(name)}"`;
    const ring = file ? '' : `<rect class="dg-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}"/>`;
    return `<g class="dg-block dg-kind-${kind} dg-t-${block.tone ?? KIND_TONE[kind]}" data-block="${id}"${a11y}>${ring}${shape(rect, kind, 'dg-shape')}${detail(rect, kind)}${glow}${out}</g>`;
  }).join('');

  const motion = anim.length ? `@media (prefers-reduced-motion:no-preference){${frames.join('')}${anim.join('')}}` : '';
  const attrs = file
    ? ` xmlns="http://www.w3.org/2000/svg" width="${g.w}" height="${g.h}" role="img" aria-labelledby="t d"`
    : ` role="group" aria-label="${esc(def.alt)}"`;
  const head = file ? `<title id="t">${esc(def.title)}</title><desc id="d">${esc(def.alt)}</desc>` : '';
  const back = file
    ? `<defs><pattern id="minor" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" style="fill:none;stroke:${COLOURS.blue};stroke-width:1;opacity:0.09"/></pattern><pattern id="major" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" style="fill:none;stroke:${COLOURS.blue};stroke-width:1;opacity:0.16"/></pattern></defs>`
      + `<rect class="dg-bg" width="${g.w}" height="${g.h}"/><rect style="fill:url(#minor);stroke:none" width="${g.w}" height="${g.h}"/><rect style="fill:url(#major);stroke:none" width="${g.w}" height="${g.h}"/>`
    : '';
  return `<svg class="dg ${scope}" viewBox="0 0 ${g.w} ${g.h}"${attrs}>${head}<style>${styles(scope, g.size, mode)}${motion}</style>${back}${zoneRects}${wireEls.join('')}${blockEls}${zoneLabels}${labelEls.join('')}</svg>`;
}

/** Narrowest container (px) at which the wide drawing keeps text at 11px or more. */
export function wideFrom(def) {
  const smallest = Math.min(...Object.values(SIZE.wide));
  return Math.max(640, Math.ceil((def.layouts.wide.w * 11) / smallest));
}
