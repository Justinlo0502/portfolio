#!/usr/bin/env python3
"""Turn a KiCad 7/8/9 .kicad_pcb into the layer drawings for an exploded view.

    python3 scripts/kicad/extract.py <board.kicad_pcb> <slug> "<Board name>" [--rev "Rev 1"]

Writes, traced from the file (nothing invented):
    public/boards/<slug>/<layer>.svg   one flat drawing per physical layer,
                                       all on the same viewBox so they stack
    src/data/boards/<slug>.json        size, thickness, stackup, layer list,
                                       part counts, the main parts

Run it on Justin's KiCad files, commit the output. The site never needs the
KiCad files themselves. Exploded views are drawings, not photos, so the
no-crop rule doesn't come into it; the outline keeps the board's real shape.
"""
import json, math, os, re, sys

# ---------------------------------------------------------------- s-expressions
def parse(text):
    tok = re.compile(r'\(|\)|"(?:[^"\\]|\\.)*"|[^\s()"]+')
    stack, cur = [], []
    for m in tok.finditer(text):
        t = m.group(0)
        if t == '(':
            stack.append(cur); cur = []
        elif t == ')':
            done = cur; cur = stack.pop(); cur.append(done)
        elif t[0] == '"':
            cur.append(t[1:-1].replace('\\"', '"').replace('\\\\', '\\'))
        else:
            cur.append(t)
    return cur[0]

def kids(n, name):
    return [c for c in n if isinstance(c, list) and c and c[0] == name]

def kid(n, name):
    k = kids(n, name)
    return k[0] if k else None

def num(n, i=1, d=0.0):
    try: return float(n[i])
    except Exception: return d

def xy(n):
    return (float(n[1]), float(n[2]))

def layer_of(n):
    l = kid(n, 'layer')
    return l[1] if l else None

def layers_of(n):
    l = kid(n, 'layers')
    return l[1:] if l else ([layer_of(n)] if layer_of(n) else [])

# ---------------------------------------------------------------- geometry
def rot(p, deg):
    # KiCad: positive angle turns counter-clockwise on screen (y points down).
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return (p[0] * c + p[1] * s, -p[0] * s + p[1] * c)

def arc_pts(a, m, b, step_deg=8):
    (x1, y1), (x2, y2), (x3, y3) = a, m, b
    d = 2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2))
    if abs(d) < 1e-9:
        return [a, b]
    ux = ((x1*x1 + y1*y1) * (y2 - y3) + (x2*x2 + y2*y2) * (y3 - y1) + (x3*x3 + y3*y3) * (y1 - y2)) / d
    uy = ((x1*x1 + y1*y1) * (x3 - x2) + (x2*x2 + y2*y2) * (x1 - x3) + (x3*x3 + y3*y3) * (x2 - x1)) / d
    r = math.hypot(x1 - ux, y1 - uy)
    t1, t2, t3 = (math.atan2(p[1] - uy, p[0] - ux) for p in (a, m, b))
    def ccw(f, t):
        return (t - f) % (2 * math.pi)
    sweep = ccw(t1, t3)
    if ccw(t1, t2) > sweep:  # mid isn't on the ccw path: go the other way
        sweep -= 2 * math.pi
    n = max(2, int(abs(math.degrees(sweep)) / step_deg) + 1)
    return [(ux + r * math.cos(t1 + sweep * i / n), uy + r * math.sin(t1 + sweep * i / n)) for i in range(n + 1)]

def circle_pts(c, r, n=36):
    return [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n)) for i in range(n)]

def area(poly):
    return abs(sum(poly[i][0] * poly[i - 1][1] - poly[i - 1][0] * poly[i][1] for i in range(len(poly)))) / 2

def rdp(pts, eps):
    if len(pts) < 4: return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1e-9
    best, bi = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L
        if d > best: best, bi = d, i
    if best > eps:
        return rdp(pts[:bi + 1], eps)[:-1] + rdp(pts[bi:], eps)
    return [a, b]

def simplify(loop, eps):
    # rdp needs distinct ends: split a closed loop at its farthest point.
    if len(loop) < 5: return loop
    a = loop[0]
    i = max(range(len(loop)), key=lambda k: (loop[k][0] - a[0]) ** 2 + (loop[k][1] - a[1]) ** 2)
    if i in (0, len(loop) - 1): return rdp(loop, eps)
    return rdp(loop[:i + 1], eps)[:-1] + rdp(loop[i:], eps)

def chain(segs, tol=0.02):
    """Join polylines end to end into closed loops."""
    segs = [list(s) for s in segs if len(s) >= 2]
    loops = []
    close = lambda p, q: abs(p[0] - q[0]) < tol and abs(p[1] - q[1]) < tol
    while segs:
        cur = segs.pop(0)
        grown = True
        while grown and not close(cur[0], cur[-1]):
            grown = False
            for i, s in enumerate(segs):
                if close(cur[-1], s[0]): cur += s[1:]
                elif close(cur[-1], s[-1]): cur += s[::-1][1:]
                elif close(cur[0], s[-1]): cur = s[:-1] + cur
                elif close(cur[0], s[0]): cur = s[::-1][:-1] + cur
                else: continue
                segs.pop(i); grown = True; break
        if len(cur) >= 3: loops.append(cur)
    return loops

def shape_pts(n, origin=(0, 0), ang=0.0):
    """Points of a graphic item (line/arc/rect/circle/poly) in board coords."""
    k = n[0].split('_', 1)[-1]
    T = lambda p: (origin[0] + rot(p, ang)[0], origin[1] + rot(p, ang)[1])
    if k == 'line':
        return [T(xy(kid(n, 'start'))), T(xy(kid(n, 'end')))], False
    if k == 'arc':
        if kid(n, 'mid') is not None:
            return [T(p) for p in arc_pts(xy(kid(n, 'start')), xy(kid(n, 'mid')), xy(kid(n, 'end')))], False
        return [T(xy(kid(n, 'start'))), T(xy(kid(n, 'end')))], False
    if k == 'rect':
        (x1, y1), (x2, y2) = xy(kid(n, 'start')), xy(kid(n, 'end'))
        return [T(p) for p in [(x1, y1), (x2, y1), (x2, y2), (x1, y2), (x1, y1)]], True
    if k == 'circle':
        c, e = xy(kid(n, 'center')), xy(kid(n, 'end'))
        pts = circle_pts(c, math.hypot(e[0] - c[0], e[1] - c[1]))
        return [T(p) for p in pts + pts[:1]], True
    if k == 'poly':
        pts = [xy(p) for p in kids(kid(n, 'pts') or [], 'xy')]
        return [T(p) for p in pts + pts[:1]], True
    return [], False

def width_of(n, d=0.12):
    s = kid(n, 'stroke')
    if s is not None and kid(s, 'width') is not None: return num(kid(s, 'width'))
    if kid(n, 'width') is not None: return num(kid(n, 'width'))
    return d

# ---------------------------------------------------------------- read a board
MASK = {'green': '#4f5f47', 'black': '#26262a', 'blue': '#2c3a63', 'red': '#9a3f2a', 'white': '#e9e3d6', 'purple': '#5b4a6b', 'yellow': '#d9a948', 'matte black': '#26262a', 'matte green': '#4f5f47'}

def read(path):
    root = parse(open(path, encoding='utf-8').read())
    B = {'copper': [], 'thickness': 1.6, 'stackup': [], 'mask': 'Green', 'silkColor': 'White'}
    gen = kid(root, 'general')
    if gen and kid(gen, 'thickness'): B['thickness'] = num(kid(gen, 'thickness'))
    for l in kid(root, 'layers')[1:]:
        if isinstance(l, list) and len(l) >= 3 and l[1].endswith('.Cu'):
            B['copper'].append(l[1])
    B['copper'].sort(key=lambda n: (0 if n == 'F.Cu' else 2 if n == 'B.Cu' else 1, n))
    setup = kid(root, 'setup')
    st = kid(setup, 'stackup') if setup else None
    if st:
        for l in kids(st, 'layer'):
            e = {'name': l[1]}
            for key in ('type', 'color', 'material'):
                if kid(l, key): e[key] = kid(l, key)[1]
            if kid(l, 'thickness'): e['thickness'] = num(kid(l, 'thickness'))
            B['stackup'].append(e)
            if l[1] == 'F.Mask' and 'color' in e: B['mask'] = e['color']
            if l[1] == 'F.SilkS' and 'color' in e: B['silkColor'] = e['color']

    edge, cu, silk, parts, vias, holes = [], {c: {'tracks': [], 'pads': [], 'zones': []} for c in B['copper']}, {'F': [], 'B': []}, [], [], []

    texts = []  # (layer, text, x, y, angle, size, bold, justify, knockout)

    def add_text(n, string, origin=(0, 0), ang=0.0):
        L = layer_of(n)
        if not L or not (L.endswith('SilkS') or L in cu): return
        eff = kid(n, 'effects')
        hidden = 'hide' in n or (kid(n, 'hide') is not None and kid(n, 'hide')[1] == 'yes')
        if eff is not None and ('hide' in eff or (kid(eff, 'hide') is not None and kid(eff, 'hide')[1] == 'yes')): hidden = True
        if hidden or not string.strip() or '${' in string: return
        at = kid(n, 'at')
        p = xy(at) if at else (0, 0)
        if origin != (0, 0) or ang:
            p = (origin[0] + rot(p, ang)[0], origin[1] + rot(p, ang)[1])
        a = num(at, 3, 0.0) if at else 0.0
        font = kid(eff, 'font') if eff is not None else None
        size = num(kid(font, 'size'), 1, 1.0) if font is not None and kid(font, 'size') else 1.0
        bold = font is not None and (('bold' in font) or (kid(font, 'bold') is not None and kid(font, 'bold')[1] == 'yes'))
        j = kid(eff, 'justify') if eff is not None else None
        just = [t for t in (j[1:] if j else []) if isinstance(t, str)]
        lay = kid(n, 'layer')
        knock = lay is not None and 'knockout' in lay
        texts.append((L, string.replace('\\n', '\n'), p[0], p[1], a, size, bold, just, knock))

    def add_graphic(n, origin=(0, 0), ang=0.0):
        L = layer_of(n)
        if L is None: return
        pts, closed = shape_pts(n, origin, ang)
        if not pts: return
        w = width_of(n)
        fill = kid(n, 'fill')
        filled = closed and fill is not None and fill[1] in ('solid', 'yes')
        if L == 'Edge.Cuts': edge.append(pts)
        elif L in ('F.SilkS', 'B.SilkS'): silk[L[0]].append((pts, w, filled))
        elif L in cu and filled: cu[L]['zones'].append(pts)
        elif L in cu: cu[L]['tracks'].append((pts, w))

    for n in root:
        if not isinstance(n, list): continue
        t = n[0]
        if t == 'gr_text': add_text(n, n[1])
        elif t.startswith('gr_') and t != 'gr_text_box': add_graphic(n)
        elif t in ('segment', 'arc') and layer_of(n) in cu:
            pts = arc_pts(xy(kid(n, 'start')), xy(kid(n, 'mid')), xy(kid(n, 'end'))) if t == 'arc' else [xy(kid(n, 'start')), xy(kid(n, 'end'))]
            cu[layer_of(n)]['tracks'].append((pts, num(kid(n, 'width'))))
        elif t == 'via':
            vias.append((xy(kid(n, 'at')), num(kid(n, 'size')), num(kid(n, 'drill'), d=0.3)))
        elif t == 'zone':
            for fp in kids(n, 'filled_polygon'):
                L = layer_of(fp)
                pts = [xy(p) for p in kids(kid(fp, 'pts'), 'xy')]
                if L in cu:
                    cu[L]['zones'].append(pts)
                elif L in ('F.SilkS', 'B.SilkS') and len(pts) > 2:
                    silk[L[0]].append((pts + pts[:1], 0, True))
        elif t in ('footprint', 'module'):
            at = kid(n, 'at'); o = xy(at); a = num(at, 3, 0.0)
            side = 'B' if layer_of(n) == 'B.Cu' else 'F'
            ref = val = ''
            for p in kids(n, 'property'):
                if p[1] == 'Reference': ref = p[2]
                if p[1] == 'Value': val = p[2]
            for p in kids(n, 'property'):
                if p[1] in ('Reference', 'Value') or kid(p, 'layer') is not None:
                    add_text(p, ref if p[1] == 'Reference' else p[2], o, a)
            for p in kids(n, 'fp_text'):
                if p[1] == 'reference': ref = p[2]
                if p[1] == 'value': val = p[2]
            for p in kids(n, 'fp_text'):
                add_text(p, ref if p[1] == 'reference' else val if p[1] == 'value' else p[2], o, a)
            crt, fab = [], []
            for g in n:
                if isinstance(g, list) and g and g[0].startswith('fp_') and g[0] not in ('fp_text', 'fp_text_box'):
                    L = layer_of(g) or ''
                    if L.endswith('CrtYd'): crt.extend(shape_pts(g, o, a)[0])
                    elif L.endswith('Fab'): fab.extend(shape_pts(g, o, a)[0])
                    else: add_graphic(g, o, a)
            padpts = []
            for p in kids(n, 'pad'):
                pat = kid(p, 'at'); pp = xy(pat); pa = num(pat, 3, a)
                c = (o[0] + rot(pp, a)[0], o[1] + rot(pp, a)[1])
                sz = kid(p, 'size'); w, h = (num(sz, 1), num(sz, 2)) if sz else (0.5, 0.5)
                shape = p[3] if len(p) > 3 else 'rect'
                kind = p[2] if len(p) > 2 else 'smd'
                pl = layers_of(p)
                on = [L for L in cu if L in pl or ('*.Cu' in pl) or (L in ('F.Cu', 'B.Cu') and f'{L[0]}&B.Cu' in pl)]
                for L in on:
                    cu[L]['pads'].append((c, w, h, pa, shape))
                drill = kid(p, 'drill')
                if kind in ('thru_hole', 'np_thru_hole') and drill is not None:
                    holes.append((c, num(drill, 1, 0.8) if drill[1] != 'oval' else num(drill, 2, 0.8)))
                hw, hh = w / 2, h / 2
                padpts += [(c[0] + rot(q, pa)[0], c[1] + rot(q, pa)[1]) for q in [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)]]
            box = fab or crt or padpts
            lib = n[1] if len(n) > 1 and isinstance(n[1], str) else ''
            if box and ref and not ref.startswith(('#', 'REF')) and 'mountinghole' not in lib.lower():
                xs, ys = [q[0] for q in box], [q[1] for q in box]
                lib = n[1] if len(n) > 1 and isinstance(n[1], str) else ''
                # Footprint outline: courtyard if present, so rotated parts keep their angle.
                parts.append({'ref': ref, 'value': val, 'lib': lib, 'side': side, 'x': o[0], 'y': o[1], 'rot': a,
                              'box': [min(xs), min(ys), max(xs), max(ys)], 'poly': hull(box)})
    loops = chain(edge)
    if not loops:
        raise SystemExit(f'{path}: no closed Edge.Cuts outline')
    loops.sort(key=area, reverse=True)
    B.update(texts=texts, outline=loops[0], cutouts=loops[1:], cu=cu, silk=silk, parts=parts, vias=vias, holes=holes)
    return B

def hull(pts):
    pts = sorted(set((round(p[0], 3), round(p[1], 3)) for p in pts))
    if len(pts) < 3: return pts
    def cross(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

# ---------------------------------------------------------------- draw
C = {'ink': '#1d1b18', 'paper': '#f1ece2', 'copper': '#c27a45', 'copperDim': '#a8653a', 'core': '#d9c58f', 'hole': '#1d1b18',
     'ic': '#1d1b18', 'conn': '#3b3a3f', 'passive': '#8b7f6c', 'led': '#e0b25a', 'switch': '#b4573a', 'module': '#2a3350'}

def f(v): return f'{v:.2f}'.rstrip('0').rstrip('.')

def path_d(pts, closed=False):
    if not pts: return ''
    s = 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in pts)
    return s + ('Z' if closed else '')

def kind_of(p):
    r, lib = p['ref'].upper(), p['lib'].lower()
    if 'led' in lib or r.startswith(('LED', 'D')) and 'led' in (p['value'] + lib).lower(): return 'led'
    if any(k in lib for k in ('connector', 'jst', 'pinheader', 'pin_header', 'usb', 'terminalblock', 'xt30', 'xt60')): return 'conn'
    if 'rf_module' in lib or 'esp32' in lib or 'module' in lib: return 'module'
    if r.startswith(('U', 'IC', 'Q')): return 'ic'
    if r.startswith(('J', 'P', 'CN', 'BT', 'CONN')): return 'conn'
    if r.startswith(('SW', 'S', 'BTN')): return 'switch'
    if r.startswith(('R', 'C', 'L', 'FB', 'D', 'Y', 'X', 'F', 'TP')): return 'passive'
    if r.startswith(('M', 'A', 'MOD')): return 'module'
    return 'ic'

class Svg:
    def __init__(s, B, margin=2.0):
        xs = [p[0] for p in B['outline']]; ys = [p[1] for p in B['outline']]
        s.bw, s.bh = max(xs) - min(xs), max(ys) - min(ys)  # the board itself
        # Parts that hang off the edge (radio modules, antennas) stay in frame.
        for p in B['parts']:
            xs += [p['box'][0], p['box'][2]]; ys += [p['box'][1], p['box'][3]]
        s.x0, s.y0, s.w, s.h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
        s.m = margin
        s.B = B
    def wrap(s, body):
        vb = f'{f(s.x0 - s.m)} {f(s.y0 - s.m)} {f(s.w + 2 * s.m)} {f(s.h + 2 * s.m)}'
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{f((s.w + 2 * s.m) * 10)}" height="{f((s.h + 2 * s.m) * 10)}">{body}</svg>\n'
    def board(s, fill, opacity=1, stroke=None):
        d = path_d(simplify(s.B['outline'], 0.02), True) + ''.join(path_d(c, True) for c in s.B['cutouts'])
        st = f' stroke="{stroke}" stroke-width="0.25"' if stroke else ''
        return f'<path d="{d}" fill="{fill}" fill-opacity="{opacity}" fill-rule="evenodd"{st}/>'
    def ghost(s):
        d = path_d(simplify(s.B['outline'], 0.02), True)
        return f'<path d="{d}" fill="none" stroke="{C["paper"]}" stroke-width="0.25" stroke-dasharray="1 1.2" opacity="0.55"/>'
    def pads(s, pads, color):
        out = []
        for (c, w, h, a, shape) in pads:
            if shape == 'circle':
                out.append(f'<circle cx="{f(c[0])}" cy="{f(c[1])}" r="{f(w / 2)}"/>')
            else:
                hw, hh = w / 2, h / 2
                pts = [(c[0] + rot(q, a)[0], c[1] + rot(q, a)[1]) for q in [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)]]
                out.append(f'<path d="{path_d(pts, True)}"/>')
        return f'<g fill="{color}">{"".join(out)}</g>'
    def copper(s, L):
        d = s.B['cu'][L]
        out = [s.ghost()]
        if d['zones']:
            zd = ''.join(path_d(simplify(z, 0.08), True) for z in d['zones'] if len(z) > 2)
            out.append(f'<path d="{zd}" fill="{C["copper"]}" fill-opacity="0.5" fill-rule="evenodd"/>')
        by_w = {}
        for pts, w in d['tracks']:
            by_w.setdefault(round(w, 2), []).append(path_d(pts))
        for w, ds in by_w.items():
            out.append(f'<path d="{"".join(ds)}" fill="none" stroke="{C["copper"]}" stroke-width="{f(max(w, 0.1))}" stroke-linecap="round" stroke-linejoin="round"/>')
        out.append(s.pads(d['pads'], C['copper']))
        out.append(f'<g fill="{C["copper"]}">' + ''.join(f'<circle cx="{f(c[0])}" cy="{f(c[1])}" r="{f(sz / 2)}"/>' for c, sz, _ in s.B['vias']) + '</g>')
        out.append(s.text(L, C['copper'], '#26262a'))
        return s.wrap(''.join(out))
    def core(s):
        holes = ''.join(f'<circle cx="{f(c[0])}" cy="{f(c[1])}" r="{f(max(d, 0.2) / 2)}"/>' for c, d in s.B['holes'])
        vias = ''.join(f'<circle cx="{f(c[0])}" cy="{f(c[1])}" r="{f(max(d, 0.2) / 2)}"/>' for c, _, d in s.B['vias'])
        return s.wrap(s.board(C['core'], 1, C['paper']) + f'<g fill="{C["hole"]}" opacity="0.8">{holes}{vias}</g>')
    def mask(s, side):
        L = f'{side}.Cu'
        col = MASK.get(s.B['mask'].lower(), '#4f5f47')
        openings = s.pads(s.B['cu'][L]['pads'], C['copper']) if L in s.B['cu'] else ''
        return s.wrap(s.board(col, 0.94, C['paper']) + openings)
    def silk(s, side):
        out = [s.ghost()]
        col = C['paper'] if s.B['silkColor'].lower() == 'white' else MASK.get(s.B['silkColor'].lower(), C['paper'])
        by_w = {}
        fills = []
        for pts, w, filled in s.B['silk'][side]:
            if filled: fills.append(path_d(pts, True))
            else: by_w.setdefault(round(w, 2), []).append(path_d(pts))
        for w, ds in by_w.items():
            out.append(f'<path d="{"".join(ds)}" fill="none" stroke="{col}" stroke-width="{f(max(w, 0.1))}" stroke-linecap="round"/>')
        if fills: out.append(f'<path d="{"".join(fills)}" fill="{col}"/>')
        out.append(s.text(f'{side}.SilkS', col, MASK.get(s.B['mask'].lower(), '#4f5f47')))
        return s.wrap(''.join(out))
    def text(s, L, col, knock_bg):
        out = []
        for (tl, string, x, y, a, size, bold, just, knock) in s.B['texts']:
            if tl != L: continue
            a = a % 360
            just = list(just)
            swap = lambda j, x, y: [y if t == x else x if t == y else t for t in j]
            # Back-side text is mirrored in the file; we draw it readable, so its
            # horizontal justification flips too.
            if 'mirror' in just: just = swap(just, 'left', 'right')
            if 90 < a <= 270:  # KiCad keeps text upright: turn it round, anchors flip
                a -= 180
                just = swap(swap(just, 'left', 'right'), 'top', 'bottom')
            lines = string.split('\n')
            fs = size * 1.38
            anchor = 'start' if 'left' in just else 'end' if 'right' in just else 'middle'
            lh = size * 1.6
            # Vertical placement of the block around the anchor point.
            n = len(lines)
            if 'top' in just: y0 = size
            elif 'bottom' in just: y0 = -(n - 1) * lh
            else: y0 = size / 2 - (n - 1) * lh / 2
            esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
            spans = ''.join(f'<tspan x="0" y="{f(y0 + i * lh)}">{esc(t)}</tspan>' for i, t in enumerate(lines))
            w = max(len(t) for t in lines) * size * (0.92 if bold else 0.8)
            bg = ''
            if knock:
                bx = 0 if anchor == 'start' else -w if anchor == 'end' else -w / 2
                by = y0 - size * 1.25
                bg = f'<rect x="{f(bx - size * 0.4)}" y="{f(by)}" width="{f(w + size * 0.8)}" height="{f((n - 1) * lh + size * 1.7)}" fill="{col}"/>'
            fill = knock_bg if knock else col
            out.append(f'<g transform="translate({f(x)} {f(y)}) rotate({f(-a)})">{bg}<text font-family="Arial, Helvetica, sans-serif" font-size="{f(fs)}" font-weight="{700 if bold else 400}" text-anchor="{anchor}" fill="{fill}">{spans}</text></g>')
        return ''.join(out)
    def parts(s, side):
        out = [s.ghost()]
        for p in s.B['parts']:
            if p['side'] != side or len(p['poly']) < 3: continue
            k = kind_of(p)
            out.append(f'<path d="{path_d(p["poly"], True)}" fill="{C[k]}" stroke="{C["paper"]}" stroke-width="0.12" stroke-opacity="0.6"/>')
        return s.wrap(''.join(out))

def label_cu(L, n):
    if L == 'F.Cu': return 'Top copper'
    if L == 'B.Cu': return 'Bottom copper'
    return f'Inner copper {L[2:-3]}'

def main():
    if len(sys.argv) < 4:
        print(__doc__); sys.exit(1)
    path, slug, name = sys.argv[1:4]
    rev = sys.argv[sys.argv.index('--rev') + 1] if '--rev' in sys.argv else None
    here = os.path.dirname(os.path.abspath(__file__))
    repo = os.path.dirname(os.path.dirname(here))
    out_dir = os.path.join(repo, 'public', 'boards', slug)
    os.makedirs(out_dir, exist_ok=True)
    for old in os.listdir(out_dir):
        if old.endswith('.svg'): os.remove(os.path.join(out_dir, old))
    B = read(path)
    S = Svg(B)
    n_cu = len(B['copper'])
    counts = {}
    for p in B['parts']: counts[kind_of(p)] = counts.get(kind_of(p), 0) + 1
    layers = []  # top to bottom
    def emit(file, label, kind, svg):
        open(os.path.join(out_dir, file), 'w').write(svg)
        layers.append({'file': file, 'label': label, 'kind': kind})
    top_parts = [p for p in B['parts'] if p['side'] == 'F']
    bot_parts = [p for p in B['parts'] if p['side'] == 'B']
    if top_parts: emit('parts-top.svg', 'Parts, top side', 'parts', S.parts('F'))
    if B['silk']['F'] or any(t[0] == 'F.SilkS' for t in B['texts']): emit('silk-top.svg', 'Silkscreen, top', 'silk', S.silk('F'))
    emit('mask-top.svg', f'Solder mask, top ({B["mask"].lower()})', 'mask', S.mask('F'))
    for L in B['copper']:
        if L == 'B.Cu': continue
        emit(f'{L.replace(".", "-").lower()}.svg', label_cu(L, n_cu), 'copper', S.copper(L))
    core_mat = next((e.get('material') for e in B['stackup'] if e.get('type') == 'core'), None) or 'FR-4'
    emit('core.svg', f'{core_mat} core, {f(B["thickness"])} mm board', 'core', S.core())
    if 'B.Cu' in B['copper']:
        emit('b-cu.svg', label_cu('B.Cu', n_cu), 'copper', S.copper('B.Cu'))
    if B['silk']['B'] or any(t[0] == 'B.SilkS' for t in B['texts']): emit('silk-bottom.svg', 'Silkscreen, bottom', 'silk', S.silk('B'))
    if bot_parts: emit('parts-bottom.svg', 'Parts, bottom side', 'parts', S.parts('B'))
    # The parts worth naming: ICs and modules, then connectors, by size.
    def big(p): return (p['box'][2] - p['box'][0]) * (p['box'][3] - p['box'][1])
    main_parts = sorted([p for p in B['parts'] if kind_of(p) in ('ic', 'module')], key=big, reverse=True)[:8]
    meta = {
        'slug': slug, 'name': name, 'rev': rev, 'source': os.path.basename(path),
        'size_mm': [round(S.bw, 1), round(S.bh, 1)], 'thickness_mm': B['thickness'], 'copper_layers': n_cu,
        'mask': B['mask'], 'silk': B['silkColor'], 'stackup': B['stackup'],
        'viewbox': [round(S.x0 - S.m, 3), round(S.y0 - S.m, 3), round(S.w + 2 * S.m, 3), round(S.h + 2 * S.m, 3)],
        'layers': layers,
        'counts': {'parts': len(B['parts']), 'top': len(top_parts), 'bottom': len(bot_parts), **counts,
                   'vias': len(B['vias']), 'tracks': sum(len(v['tracks']) for v in B['cu'].values())},
        'main_parts': [{'ref': p['ref'], 'value': p['value'] if p['value'] not in ('~', '') else p['lib'].split(':')[-1], 'footprint': p['lib'].split(':')[-1], 'side': p['side']} for p in main_parts],
    }
    data_dir = os.path.join(repo, 'src', 'data', 'boards')
    os.makedirs(data_dir, exist_ok=True)
    json.dump(meta, open(os.path.join(data_dir, f'{slug}.json'), 'w'), indent=2)
    kb = sum(os.path.getsize(os.path.join(out_dir, l['file'])) for l in layers) // 1024
    print(f'{slug}: {S.bw:.1f} x {S.bh:.1f} mm, {n_cu} copper layers, {len(B["parts"])} parts, {len(layers)} drawings, {kb} KB')

if __name__ == '__main__':
    main()
