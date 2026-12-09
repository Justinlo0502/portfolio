"""Point footprints at the part models downloaded from public KiCad libraries (see model_transforms.json for each offset/rotation, checked against the pads). usage: NEW3D=<dir of .step files> point_models.py <pcb> <3dmodels dir> [transforms.json]"""
import re,sys,json,shutil,os
pcb, mdir = sys.argv[1], sys.argv[2]
T = json.loads(open(sys.argv[3]).read()) if len(sys.argv)>3 else {}
SRC=os.environ.get('NEW3D','/home/user/dl3d')
# footprint-name suffix -> model file
FP = {
 'USB_C_Receptacle_JAE_DX07S016JA1R1500': 'DX07S016JA1R1500.step',
 'JST_XA_B04B-XASK-1_1x04_P2.50mm_Vertical': 'B04B-XASK-1.step',
 'SW_TS04-66-70-BK-100-SMT': 'TS04-66-70-BK-100-SMT.step',
 'SAMTECH_FTSH-105-01-L-DV-K': 'FTSH-105-01-L-DV-K.step',
 'TVS_ESD321DPYR': 'TI_DPY0002A_X1SON-2.step',
 'LED_JE2835_CRW': 'LED_JE2835_CRW.step',
 'AMASS_XT30U-F_1x02_P5.0mm_Vertical': 'AMASS_XT30U-F_1x02_P5.0mm_Vertical.step',
}
txt=open(pcb,encoding='utf-8').read()
def block_end(t,st):
    d=0;j=st
    while True:
        c=t[j]
        if c=='(':d+=1
        elif c==')':
            d-=1
            if d==0:return j
        elif c=='"':
            j+=1
            while t[j]!='"':
                j+=2 if t[j]=='\\' else 1
        j+=1
def model_end(t,st):
    return block_end(t,st)+1
done={}
i=0
while True:
    m=re.compile(r'\(footprint "(?:[^":]*:)?([^"]+)"').search(txt,i)
    if not m: break
    st=m.start(); name=m.group(1); e=block_end(txt,st)
    blk0=txt[st:e]
    if name in FP or 'PTS526' in blk0:
        f=FP.get(name) or 'PTS526SM15SMTR2LFS.step'; off,rot=T.get(f,['0 0 0','0 0 0'])
        blk=txt[st:e]
        # drop existing model blocks
        while True:
            k=blk.find('(model ')
            if k<0: break
            ke=model_end(blk,k)
            # also eat the preceding whitespace
            ks=k
            while ks>0 and blk[ks-1] in ' \t\n\r': ks-=1
            blk=blk[:ks]+blk[ke:]
        # insert before closing paren of footprint: find indentation
        ind='\t\t' if '\n\t\t(' in blk else '    '
        mb=f'\n{ind}(model "${{KIPRJMOD}}/3dmodels/{f}"\n{ind}\t(offset\n{ind}\t\t(xyz {off})\n{ind}\t)\n{ind}\t(scale\n{ind}\t\t(xyz 1 1 1)\n{ind}\t)\n{ind}\t(rotate\n{ind}\t\t(xyz {rot})\n{ind}\t)\n{ind})'
        # closing: blk ends right before ')' of footprint at index e
        tail=blk.rstrip()
        newblk=tail+mb+'\n'+ind[:-1]
        txt=txt[:st]+newblk+txt[e:]
        e=st+len(newblk)
        r=re.search(r'\(property "Reference" "([^"]*)"',newblk)
        done.setdefault(f,[]).append(r.group(1) if r else '?')
        os.makedirs(mdir,exist_ok=True); shutil.copy(f'{SRC}/{f}',f'{mdir}/{f}')
    i=e+1
# drop a model block repeated verbatim inside one footprint (two copies z-fight into a garbled part)
def dedupe(m):
    b=m.group(0); seen=set(); out=b; k=0
    for mm in list(re.finditer(r'\n\s*\(model "[^"]+"\s*\(offset\s*\(xyz[^)]*\)\s*\)\s*\(scale\s*\(xyz[^)]*\)\s*\)\s*\(rotate\s*\(xyz[^)]*\)\s*\)\s*\)',b)):
        key=re.sub(r'\s+',' ',mm.group(0)).replace('-0 ','0 ').strip()
        if key in seen: out=out.replace(mm.group(0),'',1); done.setdefault('deduped',[]).append(1)
        seen.add(key)
    return out
txt=re.sub(r'\n\t\(footprint .*?(?=\n\t\()',dedupe,txt,flags=re.S)
open(pcb,'w',encoding='utf-8').write(txt)
print(json.dumps(done))
