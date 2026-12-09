import json, os, re, shutil, sys
# usage: manifest.py <slug>...   (adds public boards to models.json)
def entry(slug, file):
    r = json.load(open(f'/home/user/boards/{slug}/report.json'))
    txt = open(f'/home/user/boards/{slug}/{slug}.kicad_pcb', encoding='utf-8').read()
    miss = [m for m in r['missing'] if 'SolderWire' not in m['model']]
    for fm in re.finditer(r'\n\t\(footprint "([^"]*)".*?(?=\n\t\()', txt, flags=re.S):
        b = fm.group(0); name = fm.group(1)
        if '(model' in b or re.search(r'MountingHole|logo|TestPoint|Fiducial|NetTie|SolderJumper|Jumper', name, re.I) or '(attr board_only' in b or 'exclude_from_bom' in b and 'exclude_from_pos' in b: continue
        ref = re.search(r'\(property "Reference" "([^"]*)"', b); val = re.search(r'\(property "Value" "([^"]*)"', b)
        if not ref or ref.group(1).startswith(('G', 'H', '#', 'TP', 'LOGO', 'REF')): continue
        miss.append({'ref': ref.group(1), 'part': val.group(1) if val else '', 'model': name.split(':')[-1]})
    return {'file': file, 'bytes': os.path.getsize('public' + file) if file.startswith('/boards') else 0, 'missing': miss, 'standIns': r['subst'], 'parts': r['parts']}
if __name__ == '__main__':
    m = json.load(open('src/data/boards/models.json'))
    for slug in sys.argv[1:]:
        shutil.copy(f'/home/user/boards/out/{slug}.glb', f'public/boards/{slug}/board.glb')
        m[slug] = entry(slug, f'/boards/{slug}/board.glb')
        print(slug, m[slug]['bytes'], [x['ref'] for x in m[slug]['missing']], [x['ref'] for x in m[slug]['standIns']])
    json.dump(m, open('src/data/boards/models.json', 'w'), indent=1)
