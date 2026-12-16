// @ts-nocheck  (plain canvas drawing, ported from the preview set in /mnt/project-files/design/backgrounds)
import { TAU, clamp, lerp, smooth, rgba, rng, noise1, H } from './h';

export default function scene() {
  const r = rng(23);
  const MONO = '"Martian Mono", ui-monospace, monospace';
  const NL = 6, ADDR = Array.from({ length: NL }, (_, i) => 0x80 + i * 0x40);
  const cache = [0, 1].map(() => Array.from({ length: NL }, () => ({ st: 'I', val: 0, fl: 0, pend: false })));
  const busy = new Array(NL).fill(false);
  const pkts = [], memFl = new Array(NL).fill(0);
  let T = 0, nextOp = 0.2, warmed = false, hover = null, lastTrig = -9, geo = null, lastKey = '';
  const tag = (l) => '0x' + ADDR[l].toString(16).toUpperCase().padStart(3, '0');
  const hx = (v) => (v & 255).toString(16).toUpperCase().padStart(2, '0');

  const layout = (s) => {
    const key = s.W + 'x' + s.H; if (geo && lastKey === key) return geo; lastKey = key;
    const wide = s.W >= 1100, narrow = s.W < 700, fs = narrow ? 10 : wide ? 12 : 11;
    const rowH = clamp(s.H * 0.05, 15, 27), m = s.W * (narrow ? 0.036 : 0.06);
    const memW0 = Math.min(300, s.W * 0.22), cw = narrow ? (s.W - 3 * m) / 2 : Math.min(400, wide ? (s.W - memW0 - 4.5 * m - s.W * 0.06) / 2 : (s.W - 3 * m) / 2);
    const top = s.H * 0.07, bh = 62 + NL * rowH + 8;
    const x0 = m, x1 = wide ? x0 + cw + s.W * 0.06 : s.W - m - cw;
    const by = top + bh + clamp(s.H * 0.1, 28, 70);
    const memW = wide ? memW0 : cw;
    const mem = wide ? { x: s.W - m - memW, y: top, w: memW, h: Math.max(80, bh * 0.62) } : { x: s.W - m - memW, y: by + clamp(s.H * 0.07, 26, 40), w: memW, h: clamp(s.H * 0.16, 56, 100) };
    const cores = [{ x: x0, y: top, w: cw, h: bh }, { x: x1, y: top, w: cw, h: bh }];
    geo = { wide, narrow, fs, rowH, top, bh, cores, by, mem, speed: clamp(Math.min(s.W, 1400) * 0.42, 200, 520) };
    return geo;
  };
  const stubX = (c) => geo.cores[c].x + geo.cores[c].w / 2;
  const memStub = () => geo.mem.x + geo.mem.w * 0.5;
  const pathCoreToCore = (a, b) => [[stubX(a), geo.cores[a].y + geo.cores[a].h], [stubX(a), geo.by], [stubX(b), geo.by], [stubX(b), geo.cores[b].y + geo.cores[b].h]];
  const pathMemToCore = (c) => { const ms = geo.mem; const up = geo.wide; const sy = up ? ms.y + ms.h : ms.y; return [[memStub(), sy], [memStub(), geo.by], [stubX(c), geo.by], [stubX(c), geo.cores[c].y + geo.cores[c].h]]; };
  const mk = (pts) => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, total: cum[cum.length - 1] }; };
  const at = (p, d) => { d = clamp(d, 0, p.total); let i = 1; while (i < p.cum.length - 1 && p.cum[i] < d) i++; const u = (d - p.cum[i - 1]) / ((p.cum[i] - p.cum[i - 1]) || 1); return [lerp(p.pts[i - 1][0], p.pts[i][0], u), lerp(p.pts[i - 1][1], p.pts[i][1], u)]; };

  const set = (c, l, st, val) => { const L = cache[c][l]; if (L.st !== st) L.fl = 1; L.st = st; if (val != null) L.val = val; };
  const send = (path, label, hot, cb, instant) => { if (instant) { cb(); return; } pkts.push({ ...mk(path), d: 0, label, hot, cb }); };

  const issue = (c, l, write, instant) => {
    if (busy[l]) return false;
    const o = 1 - c, me = cache[c][l], ot = cache[o][l], addr = tag(l), narrow = geo.narrow;
    const nm = (n) => (narrow ? n : n + ' ' + addr);
    if (!write) {
      if (me.st !== 'I') { me.fl = 0.5; return true; }
      busy[l] = true; me.pend = true;
      const fin = (st, val) => () => { me.pend = false; busy[l] = false; set(c, l, st, val); };
      send(pathCoreToCore(c, o), nm('BusRd'), false, () => {
        if (ot.st === 'M') { set(o, l, 'S'); memFl[l] = 1; send(pathCoreToCore(o, c), 'Flush', false, fin('S', ot.val), instant); }
        else if (ot.st === 'E' || ot.st === 'S') { set(o, l, 'S'); send(pathMemToCore(c), 'Data', false, fin('S', ot.val), instant); }
        else send(pathMemToCore(c), 'Data', false, fin('E', ot.val), instant);
      }, instant);
      return true;
    }
    if (me.st === 'M') { me.val++; me.fl = 1; return true; }
    if (me.st === 'E') { set(c, l, 'M', me.val + 1); return true; }
    busy[l] = true; me.pend = 'w';
    if (me.st === 'S') {
      send(pathCoreToCore(c, o), nm('Inv'), true, () => { set(o, l, 'I'); me.pend = false; busy[l] = false; set(c, l, 'M', me.val + 1); }, instant);
    } else {
      send(pathCoreToCore(c, o), nm('BusRdX'), true, () => {
        const wasM = ot.st === 'M', v = ot.val; set(o, l, 'I');
        const done = () => { me.pend = false; busy[l] = false; set(c, l, 'M', v + 1); };
        if (wasM) { memFl[l] = 1; send(pathCoreToCore(o, c), 'Flush', true, done, instant); } else send(pathMemToCore(c), 'Data', true, done, instant);
      }, instant);
    }
    return true;
  };

  const step = (dt) => {
    T += dt; nextOp -= dt;
    if (nextOp <= 0) {
      nextOp = 0.35 + r() * 0.8;
      if (pkts.length < 4) issue(r() < 0.5 ? 0 : 1, Math.floor(Math.pow(r(), 1.5) * NL), r() < 0.55);
    }
    for (let i = pkts.length - 1; i >= 0; i--) { const p = pkts[i]; p.d += geo.speed * dt; if (p.d >= p.total) { pkts.splice(i, 1); p.cb(); } }
    for (const c of cache) for (const L of c) L.fl = Math.max(0, L.fl - dt * 1.6);
    for (let i = 0; i < NL; i++) memFl[i] = Math.max(0, memFl[i] - dt * 1.2);
  };

  const hit = (x, y) => {
    for (let c = 0; c < 2; c++) {
      const b = geo.cores[c], ty = b.y + 62;
      if (x >= b.x && x <= b.x + b.w && y >= ty && y < ty + NL * geo.rowH) return { c, l: Math.floor((y - ty) / geo.rowH) };
    }
    return null;
  };
  const poke = (s, h, force) => {
    if (!h) return;
    if (!force && T - lastTrig < 1.3) return;
    if (issue(h.c, h.l, true, s.still)) lastTrig = T;
  };

  return {
    down(s, x, y) { if (geo) { hover = hit(x, y); poke(s, hover, true); } },
    draw(s) {
      const gm = layout(s), g = s.g, fs = gm.fs, I = (a) => rgba(s.ink, a), A = (a) => rgba(s.accent, a);
      if (!warmed) { warmed = true; for (let i = 0; i < 160; i++) step(0.05); }
      step(s.dt);
      hover = s.mx > -500 ? hit(s.mx, s.my) : null;
      if (hover) poke(s, hover, false);
      const calm = (x, y) => 1 - 0.6 * clamp((0.44 * s.W - x) / (0.12 * s.W), 0, 1) * clamp((y - 0.6 * s.H) / (0.1 * s.H), 0, 1);
      g.textBaseline = 'alphabetic';
      const by = gm.by;

      // snooping bus (a pair of rails) with stubs
      const bxa = gm.cores[0].x + gm.cores[0].w / 2 - 14, bxb = Math.max(stubX(1), memStub()) + 14;
      g.lineWidth = 1.3;
      for (const dy of [-2.5, 2.5]) { g.strokeStyle = I(0.4 * calm(bxa + 60, by)); g.beginPath(); g.moveTo(bxa, by + dy); g.lineTo(bxb, by + dy); g.stroke(); }
      g.strokeStyle = I(0.4); g.beginPath();
      for (const c of [0, 1]) { g.moveTo(stubX(c), gm.cores[c].y + gm.cores[c].h); g.lineTo(stubX(c), by - 2.5); }
      const ms = gm.mem; g.moveTo(memStub(), gm.wide ? ms.y + ms.h : ms.y); g.lineTo(memStub(), gm.wide ? by - 2.5 : by + 2.5);
      g.stroke();
      g.font = `9px ${MONO}`; g.fillStyle = I(0.4);
      g.fillText('SNOOP BUS', bxb - 66, by + 18);
      if (!gm.narrow) { g.fillText('M modified · E exclusive · S shared · I invalid', bxb - 250, s.H - 14); }

      // memory
      g.strokeStyle = I(0.55); g.lineWidth = 1.3; g.strokeRect(ms.x, ms.y, ms.w, ms.h);
      g.font = `${fs}px ${MONO}`; g.fillStyle = I(0.75); g.fillText('SHARED MEMORY', ms.x + 10, ms.y + 17);
      g.font = `9px ${MONO}`; g.fillStyle = I(0.4); g.fillText('L2 / DRAM', ms.x + ms.w - 62, ms.y + 17);
      const nrows = Math.min(NL, Math.max(2, Math.floor((ms.h - 28) / 12)));
      for (let i = 0; i < nrows; i++) {
        const y = ms.y + 28 + i * 12, l = i % NL;
        g.strokeStyle = I(0.2); g.lineWidth = 1; g.beginPath(); g.moveTo(ms.x + 8, y + 5); g.lineTo(ms.x + ms.w - 8, y + 5); g.stroke();
        g.fillStyle = I(0.4 + memFl[l] * 0.5); g.fillText(tag(l), ms.x + 10, y + 3);
      }

      // cores
      for (let c = 0; c < 2; c++) {
        const b = gm.cores[c], a = calm(b.x + b.w / 2, b.y + b.h);
        g.strokeStyle = I(0.55 * a); g.lineWidth = 1.3; g.strokeRect(b.x, b.y, b.w, b.h);
        g.font = `${fs}px ${MONO}`; g.fillStyle = I(0.9); g.fillText('CORE ' + c, b.x + 10, b.y + 17);
        g.font = `9px ${MONO}`; g.fillStyle = I(0.42);
        const tk = Math.floor(T * 2.3 + c * 3);
        g.fillText(gm.narrow ? 'RV32IMA' : 'RV32IMA · PC 0x' + (0x1000 + ((tk * 4) % 0x400)).toString(16).toUpperCase().padStart(4, '0'), b.x + b.w - (gm.narrow ? 54 : 150), b.y + 17);
        // five-stage pipeline strip
        const names = ['IF', 'ID', 'EX', 'MEM', 'WB'], px0 = b.x + 8, cwid = (b.w - 16) / 5;
        const writing = cache[c].some((L) => L.pend === 'w');
        names.forEach((nmS, i) => {
          const id = tk - i, bubble = ((id * 2654435761 + c * 97) >>> 0) % 7 === 0, x = px0 + i * cwid;
          const isMem = i === 3 && writing;
          g.strokeStyle = isMem ? A(0.95) : I(bubble ? 0.2 : 0.45); g.lineWidth = isMem ? 1.6 : 1;
          g.strokeRect(x + 1, b.y + 26, cwid - 2, 18);
          if (!bubble) { g.fillStyle = isMem ? A(0.95) : I(0.5); g.fillRect(x + 1, b.y + 26, cwid - 2, 3); }
          g.font = `${gm.narrow ? 9 : 10}px ${MONO}`; g.fillStyle = isMem ? A(1) : I(bubble ? 0.3 : 0.72);
          g.textAlign = 'center'; g.fillText(nmS, x + cwid / 2, b.y + 40); g.textAlign = 'left';
        });
        // L1 cache table
        const ty = b.y + 62, rh = gm.rowH, tw = b.w - 16, cx = b.x + 8;
        g.font = `9px ${MONO}`; g.fillStyle = I(0.4); g.fillText('L1 D$', cx + 2, b.y + 58);
        g.textAlign = 'center'; g.fillText('st', cx + tw * 0.5, b.y + 58); g.textAlign = 'right'; g.fillText('data', cx + tw - 4, b.y + 58); g.textAlign = 'left';
        for (let l = 0; l < NL; l++) {
          const L = cache[c][l], y = ty + l * rh, isHov = hover && hover.c === c && hover.l === l;
          if (L.fl > 0) { g.fillStyle = I(L.fl * 0.2); g.fillRect(cx, y, tw, rh); }
          g.strokeStyle = I(0.15); g.lineWidth = 1; g.beginPath(); g.moveTo(cx, y + rh); g.lineTo(cx + tw, y + rh); g.stroke();
          if (isHov) { g.strokeStyle = A(0.95); g.lineWidth = 1.5; g.strokeRect(cx - 2, y + 0.5, tw + 4, rh - 1); }
          g.font = `${fs - 1}px ${MONO}`; g.fillStyle = I(L.st === 'I' ? 0.4 : 0.8); g.fillText(tag(l), cx + 3, y + rh - 5);
          g.fillStyle = I(L.st === 'I' ? 0.25 : 0.6); g.textAlign = 'right'; g.fillText(hx(L.val), cx + tw - 4, y + rh - 5); g.textAlign = 'center';
          const sx = cx + tw * 0.5;
          if (L.st === 'M') {
            g.fillStyle = A(0.95); g.fillRect(sx - 8, y + 2, 16, rh - 4);
            g.save(); g.globalCompositeOperation = 'destination-out'; g.font = `700 ${fs}px ${MONO}`; g.fillStyle = '#000'; g.fillText('M', sx, y + rh - 5); g.restore();
          } else if (L.st === 'I') {
            g.fillStyle = I(0.3); g.fillText('I', sx, y + rh - 5); g.strokeStyle = I(0.2); g.beginPath(); g.moveTo(sx - 6, y + rh / 2); g.lineTo(sx + 6, y + rh / 2); g.stroke();
          } else {
            g.fillStyle = I(0.9); g.fillText(L.st, sx, y + rh - 5);
            if (L.st === 'E') { g.strokeStyle = I(0.5); g.lineWidth = 1; g.strokeRect(sx - 8, y + 2, 16, rh - 4); }
          }
          g.textAlign = 'left';
          if (L.pend) { const pa = 0.5 + 0.5 * Math.sin(T * 9); g.fillStyle = L.pend === 'w' ? A(pa) : I(pa * 0.7); g.beginPath(); g.arc(cx + tw * 0.5 + 18, y + rh / 2, 2.4, 0, TAU); g.fill(); }
        }
      }

      // packets on the bus
      for (const p of pkts) {
        const head = at(p, p.d);
        g.strokeStyle = p.hot ? A(0.9) : I(0.7); g.lineWidth = 2.2; g.beginPath();
        const t0 = at(p, Math.max(0, p.d - 36)); g.moveTo(t0[0], t0[1]); g.lineTo(head[0], head[1]); g.stroke();
        g.font = `${gm.narrow ? 9 : 10}px ${MONO}`;
        const w = g.measureText(p.label).width + 10, h = 15, bx = head[0] - w / 2, bY = head[1] - h / 2 + (head[1] > by + 1 || head[1] < by - 1 ? 0 : (p.hot ? -12 : 13));
        const bxc = clamp(bx, 2, s.W - w - 2);
        g.clearRect(bxc - 1, bY - 1, w + 2, h + 2);
        g.strokeStyle = p.hot ? A(1) : I(0.8); g.lineWidth = 1.2; g.strokeRect(bxc, bY, w, h);
        g.fillStyle = p.hot ? A(1) : I(0.9); g.fillText(p.label, bxc + 5, bY + 11);
      }
    },
  };
}
