"""Bakes the CC0 MakeHuman base mesh into the one file the game loads. Called by make-body.mjs: python3 -I bake-body.py data-folder body.bin
The file is a JSON header and arrays: all that is needed to blend one invented child of any age. Skin under clothes is left out for good."""
import gzip,json,os,struct,sys
import numpy as np
OUT=sys.argv[2]
D=sys.argv[1].rstrip('/')+'/'
M=D+'mpfb2/'
def obj():
    v=[];vt=[];F={};cur=None
    for l in open(M+'3dobjs/base.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): cur=l.split()[1]
        elif l.startswith('f '):
            F.setdefault(cur,[]).append([tuple(int(a)-1 for a in p.split('/')[:2]) for p in l.split()[1:]])
    return np.array(v),np.array(vt),F
def target(path):
    out={}
    op=gzip.open if path.endswith('.gz') else open
    with op(path,'rt') as f:
        ids=[];d=[]
        for l in f:
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); ids.append(int(a[0])); d.append([float(x) for x in a[1:4]])
    return np.array(ids,int),np.array(d,float).reshape(-1,3)
def dense(path,n):
    i,d=target(path); o=np.zeros((n,3)); o[i]=d; return o
def T(name): return M+'targets/'+name+'.target.gz'
def macro(eth,sex,age,n,muscle='averagemuscle',weight='averageweight'):
    return dense(T(f'macrodetails/{eth}-{sex}-{age}'),n)+dense(T(f'macrodetails/universal-{sex}-{age}-{muscle}-{weight}'),n)
v0,vt,F=obj(); N=len(v0)
rig=json.load(open(M+'rigs/standard/rig.game_engine.json')); W=json.load(open(M+'rigs/standard/weights.game_engine.json'))['weights']
bones=['Root','pelvis','spine_01','spine_02','spine_03','neck_01','head']
for s in 'lr':
    bones+=[f'{b}_{s}' for b in ['clavicle','upperarm','lowerarm','hand']]
    for f in ['thumb','index','middle','ring','pinky']: bones+=[f'{f}_0{i}_{s}' for i in (1,2,3)]
    bones+=[f'{b}_{s}' for b in ['thigh','calf','foot','ball']]
assert set(bones)==set(rig)
bi={b:i for i,b in enumerate(bones)}
# cube vertices of the joints
cubes={}
for g,fs in F.items():
    if g.startswith('joint'): cubes[g]=sorted({p[0] for f in fs for p in f})
def jverts(j):
    if j['strategy']=='CUBE': return cubes[j['cube_name']]
    return j['vertex_indices']
# keep: body 0..13379, tongue, teeth, lashes, tights, skirt, eyes
keep=list(range(0,13606))+list(range(14598,15128))+list(range(15328,18722))+list(range(18722,19150))
kidx=np.full(N,-1); kidx[keep]=np.arange(len(keep)); K=len(keep)
heads=[jverts(rig[b]['head']) for b in bones]; tails=[jverts(rig[b]['tail']) for b in bones]
def points(p):
    return np.concatenate([p[keep],np.array([p[h].mean(0) for h in heads]),np.array([p[h].mean(0) for h in tails])])
P0=points(v0); P=len(P0)
SC=1/2500.  # dm per step
def q(a):
    a=np.round(a/SC); assert np.abs(a).max()<32767,np.abs(a).max(); return a.astype('<i2')
anchors=[];names=[]
for eth in ['caucasian','african','asian']:
    for age in ['baby','child','young']:
        if age=='baby':
            d=(macro(eth,'female',age,N)+macro(eth,'male',age,N))/2; anchors.append(points(v0+d)); names.append(f'{eth}-any-{age}')
        else:
            for sex in ['female','male']: anchors.append(points(v0+macro(eth,sex,age,N))); names.append(f'{eth}-{sex}-{age}')
# sparse targets
sp=[]
def sparse(name,parts):
    d=np.zeros((N,3))
    for t,k in parts: d+=k*dense(t,N)
    p=points(v0+d)-P0
    ids=np.flatnonzero(np.abs(p).max(1)>SC*0.75)
    sp.append((name,ids,p[ids]))
fu=D+'faceunits01/targets/faceunits/'
units=sorted(f[:-7] for f in os.listdir(fu) if f.endswith('.target'))
for u in units: sparse('u:'+u,[(fu+u+'.target',1)])
def lr(folder,name): return [(T(f'{folder}/l-{name}'),1),(T(f'{folder}/r-{name}'),1)]
one=lambda n:[(T(n),1)]
feats={
 'cheekVol':lr('cheek','cheek-volume-incr'),'cheekVolDn':lr('cheek','cheek-volume-decr'),'cheekIn':lr('cheek','cheek-inner-incr'),'cheekDown':lr('cheek','cheek-trans-down'),
 'eyeBig':lr('eyes','eye-scale-incr'),'eyeSmall':lr('eyes','eye-scale-decr'),'eyeOut':lr('eyes','eye-trans-out'),'eyeIn':lr('eyes','eye-trans-in'),'eyeDown':lr('eyes','eye-trans-down'),
 'epi':lr('eyes','eye-epicanthus-in'),'bagUp':lr('eyes','eye-bag-incr'),'bagDn':lr('eyes','eye-bag-decr'),'corner2Up':lr('eyes','eye-corner2-up'),'corner2Dn':lr('eyes','eye-corner2-down'),
 'eyeH':lr('eyes','eye-height2-incr'),'eyeHdn':lr('eyes','eye-height2-decr'),'foldUp':lr('eyes','eye-eyefold-up'),'foldDn':lr('eyes','eye-eyefold-down'),
 'noseUp':one('nose/nose-point-up'),'noseShort':one('nose/nose-scale-vert-decr'),'noseFlat':one('nose/nose-scale-depth-decr'),'noseDeep':one('nose/nose-scale-depth-incr'),'noseWide':one('nose/nose-scale-horiz-incr'),'noseNarrow':one('nose/nose-scale-horiz-decr'),
 'noseConcave':one('nose/nose-curve-concave'),'noseConvex':one('nose/nose-curve-convex'),'noseTip':one('nose/nose-point-width-incr'),'noseVol':one('nose/nose-volume-incr'),'noseGreekDn':one('nose/nose-greek-decr'),'noseBaseUp':one('nose/nose-base-up'),
 'mouthSmall':one('mouth/mouth-scale-horiz-decr'),'mouthWide':one('mouth/mouth-scale-horiz-incr'),'mouthUp':one('mouth/mouth-trans-up'),'mouthDown':one('mouth/mouth-trans-down'),'upperFull':one('mouth/mouth-upperlip-volume-incr'),'lowerFull':one('mouth/mouth-lowerlip-volume-incr'),'cupid':one('mouth/mouth-cupidsbow-incr'),'upperTall':one('mouth/mouth-upperlip-height-incr'),'mouthFwd':one('mouth/mouth-trans-forward'),
 'chinSmall':one('chin/chin-height-decr'),'chinTall':one('chin/chin-height-incr'),'chinBack':one('chin/chin-prognathism-decr'),'chinWide':one('chin/chin-width-incr'),'chinNarrow':one('chin/chin-width-decr'),'chinPromDn':one('chin/chin-prominent-decr'),'chinTri':one('chin/chin-triangle'),
 'headRound':one('head/head-round'),'headFat':one('head/head-fat-incr'),'headWide':one('head/head-scale-horiz-incr'),'headNarrow':one('head/head-scale-horiz-decr'),'headDeep':one('head/head-scale-depth-incr'),'headBack':one('head/head-back-scale-depth-incr'),'headTall':one('head/head-scale-vert-incr'),'headShort':one('head/head-scale-vert-decr'),'headOval':one('head/head-oval'),'headAgeDn':one('head/head-age-decr'),
 'browFwd':one('forehead/forehead-trans-forward'),'browNub':one('forehead/forehead-nubian-incr'),'browTall':one('forehead/forehead-scale-vert-incr'),'temple':one('forehead/forehead-temple-incr'),
 'neckDouble':one('neck/neck-double-incr'),'neckShort':one('neck/neck-scale-vert-decr'),'neckThin':one('neck/neck-scale-horiz-decr'),
 'earBig':lr('ears','ear-scale-incr'),'earSmall':lr('ears','ear-scale-decr'),'earWing':lr('ears','ear-wing-incr'),'earWingDn':lr('ears','ear-wing-decr'),
 'handSmall':lr('hands','hand-scale-decr'),'fingShort':lr('hands','hand-fingers-length-decr'),'fingFat':lr('hands','hand-fingers-diameter-incr'),'footSmall':lr('feet','foot-scale-decr'),
 'armFat':lr('arms','upperarm-fat-incr')+lr('arms','lowerarm-fat-incr'),'legFat':lr('legs','upperleg-fat-incr')+lr('legs','lowerleg-fat-incr'),'belly':one('stomach/stomach-tone-decr'),
}
for k,p in feats.items(): sparse('f:'+k,p)
# skin weights, best four
ww=np.zeros((N,len(bones)))
for b,l in W.items():
    for i,x in l: ww[i,bi[b]]=x
def top4(w):
    o=np.argsort(-w,1)[:,:4]; x=np.take_along_axis(w,o,1); s=x.sum(1,keepdims=True); s[s==0]=1; x=x/s
    return o.astype('u1'),np.round(x*255).astype('u1')
si,sw=top4(ww[keep])
# faces per part; body faces under clothes are left out for good, so there is no bare torso in the game's data
dom=ww.argmax(1)
def part(b): return bones[b]
hidden=np.zeros(N,bool)
yb=v0[:,1]
arm_y=v0[cubes['joint-l-shoulder']].mean(0)[1]; hip=v0[cubes['joint-l-upper-leg']].mean(0)[1]; knee=v0[cubes['joint-l-knee']].mean(0)[1]
for i in range(13380):
    b=part(dom[i]); y=yb[i]
    if b in('pelvis','spine_01','spine_02','Root'): hidden[i]=True
    if b in('spine_03','clavicle_l','clavicle_r') and y<arm_y-0.45: hidden[i]=True
    if b.startswith('thigh') and y>hip-(hip-knee)*0.42: hidden[i]=True
print('hidden',hidden.sum(),'arm',arm_y,'hip',hip,'knee',knee)
parts={}
def faces(gs,drop=None):
    out=[]
    for g in gs:
        for f in F[g]:
            if drop is not None and any(drop[p[0]] for p in f): continue
            out.append(f)
    return out
P_={'body':faces(['body'],hidden),'teeth':faces(['helper-upper-teeth','helper-lower-teeth']),'tongue':faces(['helper-tongue']),
 'lashes':faces(['helper-l-eyelashes-1','helper-l-eyelashes-2','helper-r-eyelashes-1','helper-r-eyelashes-2']),'tights':faces(['helper-tights']),'skirt':faces(['helper-skirt']),'cap':faces(['helper-hair'])}
# what each point of skin is like: lips, eyelids, blush, shade (baby), shade (grown), nails, thin skin (ears), scalp
from PIL import Image
import trimesh
TX=M+'textures/mpfb_'
uvof=np.zeros((N,2))
for f in F['body']:
    for a,b in f: uvof[a]=vt[b]
def mask(n):
    im=np.asarray(Image.open(TX+n+'.jpg').convert('L'),float)/255; h,w=im.shape
    x=np.clip((uvof[:,0]*w).astype(int),0,w-1); y=np.clip(((1-uvof[:,1])*h).astype(int),0,h-1)
    r=im[y,x]; r[13380:]=0; return np.where(r<0.06,0,r)
lips,lids,ears=mask('lips'),mask('eyelids'),mask('ears'); nails=np.maximum(mask('fingernails'),mask('toenails'))
def shade(v,rays=96,reach=1.2):
    """How much open air each point sees."""
    tri=[]
    for f in F['body']+F['helper-l-eye']+F['helper-r-eye']+F['helper-upper-teeth']+F['helper-lower-teeth']+F['helper-tongue']:
        p=[a for a,_ in f]; tri.append(p[:3])
        if len(p)==4: tri.append([p[0],p[2],p[3]])
    tri=np.array(tri); m=trimesh.Trimesh(v,tri,process=False); nb=[t for t in range(len(tri))]
    nrm=np.zeros((N,3)); t=tri[:sum(2 if len(f)==4 else 1 for f in F['body'])]
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for c in range(3): np.add.at(nrm,t[:,c],fn)
    nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)+1e-12
    rng=np.random.default_rng(1); out=np.ones(N); ids=np.arange(13380); hit=np.zeros(13380); size=np.ptp(v[:13380,1])/17
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    R=RayMeshIntersector(m)
    for k in range(rays):
        d=rng.normal(size=(13380,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); d=nrm[:13380]+d*0.999; d/=np.linalg.norm(d,axis=1,keepdims=True)
        o=v[:13380]+nrm[:13380]*0.004*size+d*0.002*size
        loc,ir,_=R.intersects_location(o,d,multiple_hits=False)
        dist=np.linalg.norm(loc-o[ir],axis=1); hit[ir]+=np.clip(1-dist/(reach*size*2),0,1)**0.5
    out[:13380]=1-hit/rays; return out
def eyes_of(v): return v[14598:14670].mean(0),v[14670:14742].mean(0)
vb=v0+(macro('caucasian','female','baby',N)+macro('caucasian','male','baby',N))/2; vy=v0+macro('caucasian','female','young',N)
aob,aoy=shade(vb),shade(vy)
eL,eR=eyes_of(vb); dd=np.linalg.norm(eL-eR); mid=(eL+eR)/2
rel=(vb-mid)/dd; g=lambda c,s:np.exp(-(((rel-np.array(c))/np.array(s))**2).sum(1))
front=np.clip((rel[:,2]+0.6)/0.5,0,1)
red=np.zeros(N)
for sd in (-1,1): red=np.maximum(red,g([sd*0.72,-0.62,-0.05],[0.42,0.36,0.7]))
i=np.argmax(np.where((np.abs(rel[:,0])<0.1)&(rel[:,1]<0)&(rel[:,1]>-0.9),rel[:,2],-9)); tip=rel[i]; print('nose tip',tip)
red=np.maximum(red,0.75*g(tip,[0.28,0.2,0.3])); red=np.maximum(red,0.45*g([0,-1.45,0.1],[0.3,0.2,0.5]))
red=np.maximum(red,0.7*ears)
def near(j,r):
    c=vb[cubes[j]].mean(0); return np.exp(-(((vb-c)**2).sum(1))/(r*r))
for s_ in 'lr':
    for j,r,k in ((f'joint-{s_}-elbow',.35,.5),(f'joint-{s_}-knee',.5,.6),(f'joint-{s_}-hand',.0001,0)): red=np.maximum(red,k*near(j,r))
domn=np.array([bones[b] for b in ww.argmax(1)])
for i in range(13380):
    b=domn[i]
    if b[:-2] in('hand',): red[i]=max(red[i],.3)
    if b.split('_')[0] in('thumb','index','middle','ring','pinky'): red[i]=max(red[i],{'01':.35,'02':.5,'03':.75}[b.split('_')[1]])
    if b[:-2]=='ball': red[i]=max(red[i],.75)
    if b[:-2]=='foot': red[i]=max(red[i],.45)
# scalp: above a hairline that dips at the temples and runs behind the ears to the nape
c=np.array([0,0.25,-1.15]); r=rel-c; az=np.degrees(np.arctan2(np.abs(r[:,0]),r[:,2]))
line=np.interp(az,[0,18,35,52,66,76,84,95,106,120,150,180],[1.32,1.36,1.38,1.1,.86,.42,.02,.05,-.45,-.85,-1.2,-1.28])
scalp=np.clip((rel[:,1]-line)/0.12+0.5,0,1); scalp[13380:]=0; scalp*=(1-np.clip(ears*2,0,1)); scalp[~np.isin(domn,['head','neck_01'])]=0
# not the inside of the mouth
scalp[(np.abs(rel[:,0])<0.5)&(rel[:,1]<0.9)&(rel[:,2]>-1)]=0
mk=np.stack([lips,lids,red,aob,aoy,nails,ears,scalp],1)[keep]
arrays={}
meta={'scale':SC*0.1,'n':P,'k':K,'bones':bones,'parent':[bi.get(rig[b]['parent'],-1) if rig[b]['parent'] else -1 for b in bones],'names':names,'parts':{},'sparse':[],'eyes':{'l':[int(kidx[14598]),int(kidx[14669])],'r':[int(kidx[14670]),int(kidx[14741])]}}
blob=bytearray()
def put(name,a):
    while len(blob)%4: blob.append(0)
    arrays[name]=[len(blob),a.dtype.str[1:],int(a.size)]; blob.extend(a.tobytes())
put('base',q(P0))
for i,a in enumerate(anchors): put(f'a{i}',q(a-P0))
put('si',si); put('sw',sw); put('mk',np.round(np.clip(mk,0,1)*255).astype('u1'))
for name,fs in P_.items():
    # render vertices: unique (position, uv)
    uniq={};rv=[];uv=[];quads=[]
    for f in fs:
        qd=[]
        for p in f:
            if p not in uniq: uniq[p]=len(rv); rv.append(kidx[p[0]]); uv.append(vt[p[1]])
            qd.append(uniq[p])
        if len(qd)==3: qd.append(qd[2])
        quads.append(qd)
    put(name+'.v',np.array(rv,'<u2')); put(name+'.uv',np.clip(np.round(np.array(uv)*65535),0,65535).astype('<u2')); put(name+'.q',np.array(quads,'<u2').ravel())
    meta['parts'][name]=[len(rv),len(quads)]
    print(name,len(rv),len(quads))
for name,ids,d in sp:
    put(name+'.i',ids.astype('<u2')); put(name+'.d',q(d)); meta['sparse'].append(name)
meta['arrays']=arrays
h=json.dumps(meta,separators=(',',':')).encode(); 
while (len(h)+8)%4: h+=b' '
open(OUT,'wb').write(b'BABY'+struct.pack('<I',len(h))+h+bytes(blob))
print('body.bin',os.path.getsize(OUT))
