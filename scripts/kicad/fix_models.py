"""Make every 3D model in a KiCad board resolve, ready for a GLB export.

    python3 scripts/kicad/fix_models.py <board.kicad_pcb> <slug> <dir to search for STEP files>

Copies the board to $BOARDS/<slug>/<slug>.kicad_pcb with:
  - stock models pointed at ${KICAD10_3DMODEL_DIR} whatever KiCad version saved the
    file (the team mixes KiCad 6/8/9/10, which is why models "vanish" when a board
    is opened in a different version),
  - absolute C:/... and project-local models copied into <slug>/3dmodels/,
  - footprints whose STEP sits in the repo but was never linked, linked,
  - footprints whose named KiCad model was never published given the official
    generic model of the same package (SUBST, reported as stand-ins),
and writes report.json (stand-ins, still-missing parts, ref -> value). Parts with no
model are reported, never faked. scripts/kicad/model.sh runs the whole pipeline.
"""
import sys, os, re, shutil, json
src, slug = sys.argv[1], sys.argv[2]
extra = sys.argv[3:]  # extra dirs to search for project-local models
LIB = os.environ.get('KICAD_LIB3D', '/home/user/lib3d')        # extracted official .3dshapes folders
STOCK = os.environ.get('KICAD_STOCK3D', '/home/user/models3d')  # the stock models these boards use
SRC = os.environ.get('HPVDT_SRC', '/home/user/src')             # clones of the board repos
SUBST = {
 'PTS526_SMG15_SMTR2_LFS': 'Button_Switch_SMD.3dshapes/SW_SPST_SKQG_WithoutStem',
 'JST_XH_B2B-XH-AM_1x02_P2.50mm_Vertical': 'Connector_JST.3dshapes/JST_XH_B2B-XH-A_1x02_P2.50mm_Vertical',
 'JST_XH_B3B-XH-AM_1x03_P2.50mm_Vertical': 'Connector_JST.3dshapes/JST_XH_B3B-XH-A_1x03_P2.50mm_Vertical',
 'JST_XH_B4B-XH-AM_1x04_P2.50mm_Vertical': 'Connector_JST.3dshapes/JST_XH_B4B-XH-A_1x04_P2.50mm_Vertical',
 # official generic model with the same body, for footprints whose named model was never published
 'VQFN-16-1EP_3x3mm_P0.5mm_EP1.68x1.68mm': 'Package_DFN_QFN.3dshapes/WQFN-16-1EP_3x3mm_P0.5mm_EP1.68x1.68mm',
 'VQFN-20-1EP_3x3mm_P0.4mm_EP1.7x1.7mm': 'Package_DFN_QFN.3dshapes/UQFN-20-1EP_3x3mm_P0.4mm_EP1.85x1.85mm',
 'WQFN-20-1EP_3x3mm_P0.4mm_EP1.7x1.7mm': 'Package_DFN_QFN.3dshapes/UQFN-20-1EP_3x3mm_P0.4mm_EP1.85x1.85mm',
 'Texas_S-PWSON-N10': 'Package_SON.3dshapes/VSON-10-1EP_3x3mm_P0.5mm_EP1.65x2.4mm',
 'L_Taiyo-Yuden_NR-60xx': 'Inductor_SMD.3dshapes/L_Changjiang_FNR6045S',
}
LOCAL = {  # model files that live in other repos / folders
 'LC86G--3DModel-STEP-56544': os.environ.get('EDLPARTS_3D', '/mnt/user-data/uploads/edlparts/edlparts_3d') + '/LC86G--3DModel-STEP-56544.STEP',
 'USB_C_Receptacle_HRO_TYPE-C-31-M-12': SRC + '/typhoon_power_monitor/hardware/power/3dmodels/TYPE-C-31-M-12.step',
 'nRF24L01_Breakout': SRC + '/downlink/hardware/downlink_board/NRF24l01_with_antenna.STEP',
}
d = os.path.dirname(src); out = os.path.join(os.environ.get('BOARDS', '/home/user/boards'), slug); os.makedirs(out+'/3dmodels', exist_ok=True)
txt = open(src, encoding='utf-8').read()
report = {'stock': 0, 'local': [], 'subst': [], 'missing': [], 'nomodel': 0}
def find_local(base):
    for root in [d] + extra + [SRC]:
        for r, _, fs in os.walk(root):
            for f in fs:
                if f.lower() == base.lower(): return os.path.join(r, f)
def fix(m):
    path = m.group(1); base = os.path.basename(path.replace('\\','/')); stem = re.sub(r'\.(wrl|step|stp)$', '', base, flags=re.I)
    if path.startswith('kicad-embed://'):
        report['stock'] += 1; return m.group(0)  # model embedded in the board file
    mv = re.match(r'\$\{(KICAD\d*_3DMODEL_DIR|KISYS3DMOD)\}/(.+)', path)
    if mv:
        rel = re.sub(r'\.(wrl|step|stp)$', '', mv.group(2), flags=re.I)
        if os.path.exists(f'{STOCK}/{rel}.step'):
            report['stock'] += 1; return f'(model "${{KICAD10_3DMODEL_DIR}}/{rel}.step"'
    if stem in LOCAL:
        shutil.copy(LOCAL[stem], f'{out}/3dmodels/{stem}.step'); report['local'].append(stem)
        return f'(model "${{KIPRJMOD}}/3dmodels/{stem}.step"'
    if stem in SUBST:
        report['subst'].append({'ref': CUR['ref'], 'part': CUR['val'], 'footprint_model': stem, 'stand_in': SUBST[stem].split('/')[-1]})
        f = [os.path.join(r, x) for r, _, fs in os.walk(LIB) for x in fs if x == SUBST[stem].split('/')[-1] + '.step'][0]
        shutil.copy(f, f'{out}/3dmodels/{stem}.step')
        return f'(model "${{KIPRJMOD}}/3dmodels/{stem}.step"'
    f = find_local(base) or find_local(stem + '.step') or find_local(stem + '.stp')
    if f:
        ext = os.path.splitext(f)[1]; shutil.copy(f, f'{out}/3dmodels/{stem}{ext}'); report['local'].append(stem)
        return f'(model "${{KIPRJMOD}}/3dmodels/{stem}{ext}"'
    report['missing'].append({'ref': CUR['ref'], 'part': CUR['val'], 'model': stem}); return m.group(0)
CUR = {'ref': '?', 'val': ''}
def fix_fp(fm):
    block = fm.group(0)
    r = re.search(r'\(property "Reference" "([^"]*)"', block); v = re.search(r'\(property "Value" "([^"]*)"', block)
    CUR['ref'] = r.group(1) if r else '?'; CUR['val'] = v.group(1) if v else ''
    return re.sub(r'\(model "([^"]+)"', fix, block)
# footprint blocks start at "\n\t(footprint" and end before the next top-level "\n\t("
txt = re.sub(r'\n\t\(footprint .*?(?=\n\t\()', fix_fp, txt, flags=re.S)

# footprints with a model file in the repo but no (model) link
ROT = {'TPSM861253RDXR.step': '-90 0 0', 'CSTNE8M00G52Z000R0.step': '-90 0 0', 'TPS63802DLAR.step': '-90 0 0', 'SMBJ5.0A.step': '-90 0 0'}  # these STEPs are drawn Y-up
LINK = {'VREG_TPS63802DLAR': 'TPS63802DLAR.step', 'DIOM4336X265N': 'SMBJ5.0A.step', 'OSC_CSTNE8M00G52Z000R0': 'CSTNE8M00G52Z000R0.step',
        'VREG_TPSM861253RDXR': 'TPSM861253RDXR.step', 'SOP127P600X180-16N': 'HX711.step'}
GEN = {  # custom footprints with no model: the official model of the same package (reported as stand-ins)
 'TRANS_BSS159NH6327XTSA2': 'Package_TO_SOT_SMD.3dshapes/SOT-23', 'SOT91P240X110-3N': 'Package_TO_SOT_SMD.3dshapes/SOT-23',
 'QNMOS1G2D3S_PG-SOT223_INF': 'Package_TO_SOT_SMD.3dshapes/SOT-223', 'BMI323_BOS': 'Package_LGA.3dshapes/Bosch_LGA-14_3x2.5mm_P0.5mm',
 'D16': 'Package_SO.3dshapes/SOIC-16_3.9x9.9mm_P1.27mm'}
def add_model(txt, fpname, path, rot='0 0 0', on_add=None):
    i = 0
    while True:
        i = txt.find(':' + fpname + '"', i)
        if i < 0: return txt
        st = txt.rfind('(footprint', 0, i); depth = 0; j = st
        while True:
            c = txt[j]
            if c == '(': depth += 1
            elif c == ')':
                depth -= 1
                if depth == 0: break
            elif c == '"': j = txt.index('"', j + 1)
            j += 1
        if '(model' not in txt[st:j]:
            if on_add: on_add(txt[st:j])
            ins = f'\n\t\t(model "{path}"\n\t\t\t(offset (xyz 0 0 0))\n\t\t\t(scale (xyz 1 1 1))\n\t\t\t(rotate (xyz {rot}))\n\t\t)\n\t'
            txt = txt[:j] + ins + txt[j:]
        i = j + 1
for fpname, rel in GEN.items():
    def note(b, rel=rel, fpname=fpname):
        r = re.search(r'\(property "Reference" "([^"]*)"', b); v = re.search(r'\(property "Value" "([^"]*)"', b)
        report['subst'].append({'ref': r.group(1) if r else '?', 'part': v.group(1) if v else '', 'footprint_model': fpname, 'stand_in': rel.split('/')[-1]})
    txt = add_model(txt, fpname, '${KICAD10_3DMODEL_DIR}/' + rel + '.step', on_add=note)
for fpname, stepf in LINK.items():
    f = find_local(stepf)
    if not f or fpname not in txt: continue
    shutil.copy(f, f'{out}/3dmodels/{stepf}')
    n0 = txt; i = 0
    while True:
        i = txt.find(':' + fpname + '"', i)
        if i < 0: break
        st = txt.rfind('(footprint', 0, i); depth = 0; j = st
        while True:
            c = txt[j]
            if c == '(': depth += 1
            elif c == ')':
                depth -= 1
                if depth == 0: break
            elif c == '"':
                j = txt.index('"', j + 1)
            j += 1
        if '(model' not in txt[st:j]:
            ins = f'\n\t\t(model "${{KIPRJMOD}}/3dmodels/{stepf}"\n\t\t\t(offset (xyz 0 0 0))\n\t\t\t(scale (xyz 1 1 1))\n\t\t\t(rotate (xyz {ROT.get(stepf, '0 0 0')}))\n\t\t)\n\t'
            txt = txt[:j] + ins + txt[j:]
        i = j + 1
    report['local'].append(('linked ' if txt != n0 else 'LINK-FAILED ') + stepf)
# The nRF24 STEP came from the downlink board, which placed it with this transform.
txt = re.sub(r'(\(model "\$\{KIPRJMOD\}/3dmodels/nRF24L01_Breakout\.step"\s*\(offset\s*\(xyz) 0 0 0(\)\s*\)\s*\(scale\s*\(xyz 1 1 1\)\s*\)\s*\(rotate\s*\(xyz) 0 0 0\)',
             r'\1 18.25 -3.75 2.5\2 90 180 -90)', txt)
PARTS = {}
for fm in re.finditer(r'\n\t\(footprint .*?(?=\n\t\()', txt, flags=re.S):
    b = fm.group(0)
    r = re.search(r'\(property "Reference" "([^"]*)"', b); v = re.search(r'\(property "Value" "([^"]*)"', b)
    if r and '(model' in b: PARTS[r.group(1)] = v.group(1) if v else ''
report['parts'] = PARTS
open(f'{out}/{slug}.kicad_pcb', 'w', encoding='utf-8').write(txt)
json.dump(report, open(f'{out}/report.json', 'w'), indent=1)
print(slug, json.dumps(report))
