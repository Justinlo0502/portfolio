// Lint every diagram def, then write docs/diagrams/<name>.svg (wide) and
// <name>-phone.svg (tall).   node scripts/diagrams/build.mjs [name]
// Format: see the top of src/data/diagrams/render.mjs.
import { readdir, writeFile, mkdir } from 'node:fs/promises';
import { geometry, renderDiagram, blockText, textArea, SIZE } from '../../src/data/diagrams/render.mjs';

const dataDir = new URL('../../src/data/diagrams/', import.meta.url);
const outDir = new URL('../../docs/diagrams/', import.meta.url);

// Rectangles are [x, y, w, h]. `pad` grows the first one.
const overlaps = (a, b, pad = 0) => a[0] - pad < b[0] + b[2] && a[0] + a[2] + pad > b[0] && a[1] - pad < b[1] + b[3] && a[1] + a[3] + pad > b[1];
const inside = (a, w, h) => a[0] >= 0 && a[1] >= 0 && a[0] + a[2] <= w && a[1] + a[3] <= h;
// Does an axis-aligned segment enter the interior of a rectangle (shrunk by `shrink`)?
const enters = ([a, b], r, shrink = 0) => Math.max(a[0], b[0]) > r[0] + shrink && Math.min(a[0], b[0]) < r[0] + r[2] - shrink && Math.max(a[1], b[1]) > r[1] + shrink && Math.min(a[1], b[1]) < r[1] + r[3] - shrink;
const segments = (pts) => pts.slice(1).map((p, i) => [pts[i], p]);
const flat = (s) => Math.abs(s[0][1] - s[1][1]) < 0.01;
const OUT = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] };

function lint(def, file) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const crossed = new Set(); // dashed/solid crossings already reported
  if (def.name !== file) err(`name '${def.name}' does not match the file name '${file}.mjs'`);
  for (const k of ['title', 'alt', 'blocks', 'wires', 'layouts']) if (!def[k]) err(`missing '${k}'`);
  if (errors.length) return { errors, warnings };
  for (const [id, w] of Object.entries(def.wires)) {
    if (!def.blocks[w.from]) err(`wire ${id}: 'from' block '${w.from}' does not exist`);
    if (!def.blocks[w.to]) err(`wire ${id}: 'to' block '${w.to}' does not exist`);
  }
  for (const [id, b] of Object.entries(def.blocks)) if (!b.note) err(`block ${id}: no note`);
  if (/—/.test(JSON.stringify(def))) err('copy contains an em-dash');

  for (const ln of ['wide', 'tall']) {
    const L = def.layouts[ln];
    if (!L) { err(`${ln}: layout missing`); continue; }
    const say = (m) => err(`${ln}: ${m}`);
    for (const group of ['zones', 'blocks', 'wires']) {
      for (const id of Object.keys(def[group] ?? {})) if (!L[group]?.[id]) say(`${group.slice(0, -1)} '${id}' is missing from the layout`);
      for (const id of Object.keys(L[group] ?? {})) if (!def[group]?.[id]) say(`layout has unknown ${group.slice(0, -1)} '${id}'`);
    }
    if (ln === 'wide' && L.w > 1200) say(`w ${L.w} is over 1200; text would drop under 11px`);
    if (ln === 'wide' && L.w > 1030) warnings.push(`wide: w ${L.w} is over 1030, so common laptops will get the tall drawing`);
    if (ln === 'tall' && L.w > 390) say(`w ${L.w} is over 390; phone text would drop under 11px`);
    let g;
    try { g = geometry(def, ln); } catch (e) { say(e.message); continue; }
    const size = SIZE[ln];
    const canvas = (r, what) => { if (!inside(r, g.w, g.h)) say(`${what} leaves the canvas (${r.map(Math.round)} in ${g.w}x${g.h})`); };

    const blocks = Object.entries(g.blocks).filter(([id]) => def.blocks[id]);
    blocks.forEach(([id, r], i) => {
      canvas(r, `block ${id}`);
      for (const [other, s] of blocks.slice(i + 1)) if (overlaps(r, s, 1)) say(`blocks ${id} and ${other} overlap or touch`);
      const block = def.blocks[id];
      const area = textArea(r, block.kind, ln);
      const t = blockText(block, ln);
      if (t.width > area[2] - 8) say(`block ${id}: text is about ${Math.round(t.width)} wide, room for ${Math.round(area[2] - 8)} (widen it or add '\\n')`);
      if (t.height > area[3] - 4) say(`block ${id}: text is about ${Math.round(t.height)} tall, room for ${Math.round(area[3] - 4)}`);
    });

    const zoneEntries = Object.entries(g.zones);
    for (const [id, z] of zoneEntries) {
      canvas(z.rect, `zone ${id}`);
      canvas(z.label.box, `zone ${id} label`);
      for (const [bid, r] of blocks) {
        const within = r[0] > z.rect[0] && r[1] > z.rect[1] && r[0] + r[2] < z.rect[0] + z.rect[2] && r[1] + r[3] < z.rect[1] + z.rect[3];
        if (!within && overlaps(r, z.rect)) say(`block ${bid} straddles the edge of zone ${id}`);
        if (overlaps(r, z.label.box, 1)) say(`zone ${id} label overlaps block ${bid}`);
      }
    }

    const labels = [
      ...zoneEntries.map(([id, z]) => ({ id: null, what: `zone ${id} label`, box: z.label.box })),
      ...Object.entries(g.wires).filter(([, w]) => w.label).map(([id, w]) => ({ id, what: `wire ${id} label`, box: w.label.box })),
    ];
    labels.forEach((a, i) => {
      canvas(a.box, a.what);
      for (const b of labels.slice(i + 1)) if (overlaps(a.box, b.box, 1)) say(`${a.what} overlaps ${b.what}`);
      if (a.id) for (const [bid, r] of blocks) if (overlaps(a.box, r, -0.5)) say(`${a.what} overlaps block ${bid}`);
    });

    const wires = Object.entries(g.wires);
    for (const [id, w] of wires) {
      const { from, to } = def.wires[id];
      const segs = segments(w.pts);
      for (const [x, y] of w.pts) if (x < 0 || y < 0 || x > g.w || y > g.h) say(`wire ${id} leaves the canvas at ${Math.round(x)},${Math.round(y)}`);
      let straight = true;
      for (const [a, b] of segs) if (Math.abs(a[0] - b[0]) > 0.01 && Math.abs(a[1] - b[1]) > 0.01) { straight = false; say(`wire ${id} has a diagonal segment ${a.map(Math.round)} -> ${b.map(Math.round)}`); }
      if (!straight) continue;
      for (const [end, side, a, b] of [['out', w.side.out, w.pts[0], w.pts[1]], ['in', w.side.in, w.pts.at(-1), w.pts.at(-2)]]) {
        const s = Array.isArray(side) ? side[0] : side;
        const d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
        if (d[0] !== OUT[s][0] || d[1] !== OUT[s][1]) say(`wire ${id}: '${end}: ${s}' does not leave that side at a right angle (check via)`);
        const kind = def.blocks[end === 'out' ? from : to].kind;
        if (kind === 'decision' && Array.isArray(side) && side[1] !== 0.5) say(`wire ${id}: a diamond only takes wires at its side midpoints`);
      }
      const last = segs.at(-1);
      if (Math.abs(last[1][0] - last[0][0]) + Math.abs(last[1][1] - last[0][1]) < 14) say(`wire ${id}: last segment is too short for its arrowhead`);
      for (const [bid, r] of blocks) {
        const own = bid === from || bid === to;
        if (segs.some((s) => enters(s, r, own ? 0.5 : -3))) say(`wire ${id} passes through ${own ? 'its own' : 'or grazes'} block ${bid}`);
      }
      for (const l of labels) {
        if (l.id !== id && segs.some((s) => enters(s, l.box, -1))) say(`wire ${id} runs through ${l.what}`);
      }
      const label = labels.find((l) => l.id === id);
      if (label) {
        const tip = w.pts.at(-1);
        if (overlaps([tip[0] - 7, tip[1] - 7, 14, 14], label.box)) say(`wire ${id}: its label covers its own arrowhead`);
      }
    }
    wires.forEach(([id, a], i) => {
      const da = def.wires[id];
      for (const [other, b] of wires.slice(i + 1)) {
        const db = def.wires[other];
        // Wires from or to the same block are one trunk: that is drawn on purpose.
        const trunk = da.from === db.from || da.to === db.to;
        // A dashed trunk over a solid one is one crossing to report, however many branches.
        const dashed = (da.style === 'control') !== (db.style === 'control');
        const pair = dashed ? [da.from, db.from].sort().join(' and ') : null;
        for (const s of segments(a.pts)) for (const t of segments(b.pts)) {
          if (flat(s) !== flat(t)) {
            const [h, v] = flat(s) ? [s, t] : [t, s];
            const x = v[0][0];
            const y = h[0][1];
            if (x > Math.min(h[0][0], h[1][0]) && x < Math.max(h[0][0], h[1][0]) && y > Math.min(v[0][1], v[1][1]) && y < Math.max(v[0][1], v[1][1])) {
              if (!pair) warnings.push(`${ln}: wires ${id} and ${other} cross at ${Math.round(x)},${Math.round(y)}`);
              else if (!crossed.has(pair)) { crossed.add(pair); warnings.push(`dashed and solid wires from ${pair} cross (${ln}, ${Math.round(x)},${Math.round(y)})`); }
            }
          } else {
            const axis = flat(s) ? 0 : 1;
            const across = 1 - axis;
            const shared = Math.min(Math.max(s[0][axis], s[1][axis]), Math.max(t[0][axis], t[1][axis])) - Math.max(Math.min(s[0][axis], s[1][axis]), Math.min(t[0][axis], t[1][axis]));
            if (!trunk && Math.abs(s[0][across] - t[0][across]) < 5 && shared > 1) warnings.push(`${ln}: wires ${id} and ${other} run on top of each other`);
          }
        }
      }
    });
  }
  return { errors, warnings };
}

const only = process.argv[2];
const names = (await readdir(dataDir)).filter((f) => f.endsWith('.mjs') && f !== 'render.mjs').map((f) => f.slice(0, -4)).filter((f) => !only || f === only);
if (!names.length) { console.error(only ? `No diagram called '${only}'.` : 'No diagrams found.'); process.exit(1); }
await mkdir(outDir, { recursive: true });
let failed = false;
for (const name of names) {
  const def = (await import(new URL(`${name}.mjs`, dataDir))).default;
  const { errors, warnings } = lint(def, name);
  for (const w of warnings) console.warn(`  warn  ${name}: ${w}`);
  if (errors.length) {
    failed = true;
    for (const e of errors) console.error(`  FAIL  ${name}: ${e}`);
    continue;
  }
  await writeFile(new URL(`${name}.svg`, outDir), renderDiagram(def, 'wide', { mode: 'file' }) + '\n');
  await writeFile(new URL(`${name}-phone.svg`, outDir), renderDiagram(def, 'tall', { mode: 'file' }) + '\n');
  console.log(`  ok    ${name}`);
}
process.exit(failed ? 1 : 0);
