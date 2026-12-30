# Builds the four surfers' real heads from the MakeHuman base mesh and its bundled assets (released CC0): own bone structure,
# skin, eyes, lashes, brows, teeth and hair, plus a handful of expressions. Fits the necks of docs/js/body.js.
# usage: python3 tools/heads.py <body folder as for body.py> <git checkout data/> <1.1.1 release data/> docs
import numpy as np, json, sys, base64, os
from PIL import Image, ImageFilter
from scipy.interpolate import griddata
B, T, A, OUT = [x.rstrip('/') + '/' for x in sys.argv[1:5]]
V, UV, F, g = [], [], [], ''
for l in open(B + 'base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '): UV.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): F.append((g, [[int(y) - 1 for y in x.split('/')[:2]] for x in l.split()[1:]]))
V, UV = np.array(V), np.array(UV); n = len(V); sk = json.load(open(B + 'default.mhskel')); W = json.load(open(B + 'default_weights.mhw'))['weights']
def target(f):
    o = np.zeros((n, 3))
    for l in open(f + '.target'):
        a = l.split()
        if a and not l.startswith('#'): o[int(a[0])] = [float(x) for x in a[1:4]]
    return o
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body.py')).read(); exec(src[src.index('side = ['):src.index('body = [f for')])      # BONES, group and w exactly as the body has them
hw = w[:, BONES.index('head')].copy(); used = {i for g, f in F if g == 'body' for i, _ in f}
helper = np.array([i not in used for i in range(n)]); hw[helper] = 1; Mh = hw * hw * (3 - 2 * hw)
MIX = {'m': [('universal-male-young-averagemuscle-averageweight', .35), ('universal-male-young-maxmuscle-averageweight', .25), ('universal-male-young-maxmuscle-minweight', .30), ('caucasian-male-young', .55), ('african-male-young', .25), ('asian-male-young', .20)],
       'f': [('universal-female-young-averagemuscle-averageweight', .55), ('universal-female-young-maxmuscle-averageweight', .45), ('caucasian-female-young', .5), ('african-female-young', .25), ('asian-female-young', .25)]}
# Who they are: roots (caucasian, african, asian), then what makes each face its own
both = lambda d: {k2: v for k, v in d.items() for k2 in ([k.replace('*', 'l'), k.replace('*', 'r')] if '*' in k else [k])}
WHO = {      # four different skulls: heart, broad and square, round and soft, long and bony. grow: how much larger than life the eyes are
 # Maya: high cheekbones over a narrow chin, eyes that rise outward, a broad nose and full lips
 'maya': dict(lip='#b04a50', sex='f', grow=.38, roots=(.22, .55, .23), skin=('young_lightskinned_female_diffuse3', 'young_darkskinned_female_diffuse', .7), tone='#96603f', hair='ponytail01', brow='eyebrow001', lash='eyelashes02',
   face=both({'head/head-diamond': .45, 'head/head-oval': .4, 'cheek/*-cheek-bones-incr': .9, 'mouth/mouth-lowerlip-volume-incr': .55, 'mouth/mouth-upperlip-volume-incr': .5, 'mouth/mouth-lowerlip-height-incr': .45, 'mouth/mouth-upperlip-height-incr': .55, 'mouth/mouth-trans-backward': .35, 'forehead/forehead-scale-vert-decr': .5, 'eyes/*-eye-corner2-up': .9, 'nose/nose-width3-incr': .7, 'nose/nose-flaring-incr': .5, 'nose/nose-scale-horiz-incr': .45, 'nose/nose-scale-depth-incr': .3, 'chin/chin-prominent-incr': .6, 'chin/chin-height-incr': .2, 'chin/chin-triangle': .6, 'chin/chin-width-decr': .5, 'chin/chin-bones-decr': .5, 'eyebrows/eyebrows-angle-up': .6})),
 # Noa: a wide head with a heavy jaw, a broad flat nose, low straight brows and a full beard
 'noa': dict(lip='#94564a', sex='m', grow=.16, roots=(.30, .35, .35), skin=('young_lightskinned_male_diffuse3', 'young_darkskinned_male_diffuse', .45), tone='#ae7048', beard='full', hairy='#241917', hair='short01', brow='eyebrow009', lash='eyelashes01',
   face=both({'head/head-square': .9, 'head/head-scale-horiz-incr': .7, 'head/head-fat-incr': .25, 'chin/chin-width-incr': .6, 'chin/chin-bones-incr': .35, 'nose/nose-width2-incr': .6, 'nose/nose-width3-incr': 1.0, 'nose/nose-scale-horiz-incr': .9, 'nose/nose-flaring-incr': .8, 'nose/nose-volume-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .5, 'eyebrows/eyebrows-trans-down': .7, 'eyebrows/eyebrows-angle-down': .4, 'forehead/forehead-nubian-incr': .2})),
 # Ines: round and soft, a small turned-up nose, wide-set eyes and a small mouth
 'ines': dict(lip='#d9776c', sex='f', grow=.42, roots=(1, 0, 0), skin=('young_lightskinned_female_diffuse2', 'young_lightskinned_female_diffuse', .5), tone='#eec0a0', freckles=1.5, hair='long01', brow='eyebrow001', lash='eyelashes02',
   face=both({'head/head-round': .8, 'head/head-scale-vert-decr': .3, 'cheek/*-cheek-volume-incr': .8, 'cheek/*-cheek-bones-decr': .4, 'nose/nose-point-up': .35, 'nose/nose-curve-concave': .35, 'nose/nose-scale-vert-decr': .2, 'mouth/mouth-scale-horiz-decr': .35, 'eyes/*-eye-trans-out': .45, 'eyes/*-eye-corner2-down': .5, 'chin/chin-height-decr': .1, 'eyebrows/eyebrows-trans-up': .5, 'eyebrows/eyebrows-angle-up': .5})),
 # Finn: long and bony, a long nose with a bump, hollow cheeks, a cleft chin, narrow eyes and a moustache
 'finn': dict(lip='#c47866', sex='m', grow=.14, roots=(1, 0, 0), skin=('young_lightskinned_male_diffuse', 'young_lightskinned_male_diffuse2', .5), tone='#dca582', freckles=.4, stubble=.7, beard='tash', hairy='#9a6a3e', hair='short02', brow='eyebrow009', lash='eyelashes01',
   face=both({'head/head-rectangular': .65, 'head/head-scale-vert-incr': .35, 'head/head-scale-horiz-decr': .5, 'chin/chin-height-incr': .15, 'chin/chin-prominent-incr': .35, 'chin/chin-cleft-incr': .8, 'nose/nose-hump-incr': .6, 'nose/nose-scale-vert-incr': .55, 'nose/nose-scale-depth-incr': .5, 'nose/nose-point-down': .1, 'cheek/*-cheek-bones-incr': .5, 'cheek/*-cheek-volume-decr': .8, 'eyes/*-eye-height2-decr': .4, 'eyes/*-eye-trans-in': .25, 'ears/*-ear-wing-incr': .5})),
}
for k, v in json.loads(os.environ.get('TRY', '{}')).items(): WHO[k].update(v)      # to try something out
GAME = both({'eyes/*-eye-scale-incr': 1.2, 'eyes/*-eye-height2-incr': .55, 'eyes/*-eye-height1-incr': .3, 'head/head-age-decr': .55, 'nose/nose-scale-horiz-decr': .45, 'nose/nose-scale-vert-decr': .35, 'nose/nose-scale-depth-decr': .35, 'nose/nose-point-up': .35, 'nose/nose-flaring-decr': .4, 'nose/nose-nostrils-width-decr': .4, 'forehead/forehead-nubian-decr': .3, 'mouth/mouth-scale-horiz-incr': .15, 'mouth/mouth-laugh-lines-out': .4, 'eyes/*-eye-bag-decr': .8})
MORE = {'f': both({'chin/chin-width-decr': .5, 'chin/chin-height-decr': .35, 'cheek/*-cheek-volume-incr': .2, 'chin/chin-prominent-decr': .2}), 'm': both({'chin/chin-height-decr': .2, 'chin/chin-width-incr': .2, 'eyebrows/eyebrows-trans-up': .3})}
for v in WHO.values():
    for d in (GAME, MORE[v['sex']]):
        for k, x in d.items(): v['face'][k] = v['face'].get(k, 0) + x
HEAD = 1.12      # and the head itself a little larger than life
X = T + 'targets/expression/units/caucasian/'
EXPR = {'shut': {'eye-left-closure': 1.3, 'eye-right-closure': 1.3}, 'smile': {'mouth-corner-puller': .95, 'mouth-retraction': .15, 'eye-left-slit': .12, 'eye-right-slit': .12, 'eyebrows-left-inner-up': .35, 'eyebrows-right-inner-up': .35, 'eyebrows-left-up': .15, 'eyebrows-right-up': .15},
        'grin': {'mouth-corner-puller': .85, 'mouth-parling': .55, 'mouth-open': .16, 'eye-left-slit': .38, 'eye-right-slit': .38}, 'work': {'eyebrows-left-down': .75, 'eyebrows-right-down': .75, 'mouth-compression': .35, 'eye-left-slit': .3, 'eye-right-slit': .3}, 'oh': {'mouth-open': .62, 'eyebrows-left-up': .9, 'eyebrows-right-up': .9, 'eye-left-opened-up': .6, 'eye-right-opened-up': .6}}
tg = {}
def tgt(p):
    if p not in tg: tg[p] = target(p)
    return tg[p]
expr = {k: sum(v * tgt(X + f) for f, v in d.items()) for k, d in EXPR.items()}
# The head's own island of the texture: every face of the body whose corners all sit in it
par = list(range(len(UV)))
def fd(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
bf = [f for g, f in F if g == 'body']
for f in bf:
    for c in f[1:]: par[fd(c[1])] = fd(f[0][1])
G = {}
for f in bf: G.setdefault(fd(f[0][1]), []).append(f)
main = max(G, key=lambda k: UV[[c[1] for f in G[k] for c in f]][:, 0].min() if len(G[k]) > 3000 else -1)
inside = [k for k in G if k != main and V[[c[0] for f in G[k] for c in f]][:, 1].min() > 6.1]      # the mouth and the sockets behind the eyes
# nothing moves where the head joins the neck, so the two always meet
rim = {c[0] for f in G[main] for c in f} & {c[0] for k in G if k != main and k not in inside for f in G[k] for c in f}; nb = {}
for f in G[main]:
    for a in range(len(f)): i, j = f[a][0], f[a - 1][0]; nb.setdefault(i, set()).add(j); nb.setdefault(j, set()).add(i)
ring, step = {i: 0 for i in rim}, list(rim)
for i in step:
    for j in nb[i]:
        if j not in ring: ring[j] = ring[i] + 1; step.append(j)
print('rim', len(rim), 'head weight there', hw[list(rim)].min(), hw[list(rim)].max())
for i, r in ring.items(): t = min(r / 7, 1); Mh[i] *= t * t * (3 - 2 * t)
expr = {k: d * Mh[:, None] for k, d in expr.items()}
HF = [f for k in [main] + inside for f in G[k]]; innerT = {c[1] for k in inside for f in G[k] for c in f}
key = {}; tri = []
def vid(c): return key.setdefault((c[0], c[1]), len(key))
for f in HF:
    q = [vid(c) for c in f]; tri += [[q[0], q[1], q[2]]] + ([[q[0], q[2], q[3]]] if len(q) == 4 else [])
tri = np.array(tri); hv = np.array([k[0] for k in key]); ht = UV[[k[1] for k in key]]; inner = np.array([k[1] in innerT for k in key]); body_ids = sorted(used); mp = {i: j for j, i in enumerate(body_ids)}
print('head verts', len(hv), 'tris', len(tri), 'uv', inner.sum(), 'y', V[hv][:, 1].min())
U0, U1 = np.floor(ht[~inner].min(0) * 2048 - 6) / 2048, np.minimum(np.ceil(ht[~inner].max(0) * 2048 + 6) / 2048, 1)
hset = {id(f) for f in HF}; keep = np.array([id(f) not in hset for f in bf]); nf = len(bf); drop = np.concatenate([np.where(~keep)[0], np.where(~keep)[0] + nf])      # triangles of body.js that the new head replaces... body.py lays the two halves of its quads out interleaved
half = np.array([[[mp[f[a][0]] for a in t] for t in ((0, 1, 2), (0, 2, 3))] for f in bf]); order = np.concatenate([half[:, 0], half[:, 1]]).reshape(-1, 6).reshape(-1, 3); gone = np.concatenate([~keep, ~keep])
def clo(path):
    refs, mode, sc = [], 0, {}
    for l in open(path):
        a = l.split()
        if not a or a[0].startswith('#'): continue
        if a[0] in ('x_scale', 'y_scale', 'z_scale'): sc[a[0][0]] = (int(a[1]), int(a[2]), float(a[3]))
        elif a[0] == 'verts': mode = 1
        elif mode and a[0].lstrip('-').isdigit(): refs.append([int(a[0])] * 3 + [1, 0, 0, 0, 0, 0] if len(a) == 1 else [int(x) for x in a[:3]] + [float(x) for x in a[3:9]])
        elif a[0] == 'delete_verts': mode = 0
    R = np.array(refs, float); I = R[:, :3].astype(int)
    def fit(P):
        s = np.array([abs(P[sc[c][0]][k] - P[sc[c][1]][k]) / sc[c][2] if c in sc else 1 for k, c in enumerate('xyz')])
        return (P[I] * R[:, 3:6, None]).sum(1) + R[:, 6:9] * s
    return fit
def mesh(npz):
    z = np.load(npz); fv, ft, uv, nfc = z['fvert'], z['fuvs'], z['texco'], None; key, tr = {}, []
    for a, b in zip(fv, ft):
        q = [key.setdefault((int(i), int(t)), len(key)) for i, t in zip(a, b)]; tr.append(q[:3]); 
        if a[3] != a[0]: tr.append([q[0], q[2], q[3]])
    return np.array([k[0] for k in key]), uv[[k[1] for k in key]], np.array(tr)
def normals(p, tr, same):      # same: index of the first vertex at the same place, so seams stay smooth
    fn = np.cross(p[tr[:, 1]] - p[tr[:, 0]], p[tr[:, 2]] - p[tr[:, 0]]); N = np.zeros_like(p)
    for c in range(3): np.add.at(N, same[tr[:, c]], fn)
    N = N[same]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
first = {}; hsame = np.array([first.setdefault(i, j) for j, i in enumerate(hv)])
# Light falls on a simpler head than the one that is there: broad smooth planes, with the nose and ears kept
He = np.unique(np.concatenate([hsame[tri[:, [0, 1]]], hsame[tri[:, [1, 2]]], hsame[tri[:, [2, 0]]]]), axis=0); He = He[He[:, 0] != He[:, 1]]; He = np.concatenate([He, He[:, ::-1]]); Hd = np.maximum(np.bincount(He[:, 0], minlength=len(hv)), 1)[:, None]
def calm(N, p, eL, lipy):
    M = N.copy(); ax, ay, az = abs(p[:, 0]), p[:, 1] - eL[1], p[:, 2] - eL[2]
    for _ in range(60):
        o = np.zeros_like(M); np.add.at(o, He[:, 0], M[He[:, 1]]); M = (M + o / Hd)[hsame]; M /= np.linalg.norm(M, axis=1, keepdims=True) + 1e-9
    nose = np.exp(-((ax / .013) ** 2 + ((ay + .032) / .020) ** 2)) * (az > -.01); ear = np.clip((ax - .070) / .008, 0, 1) * (az < -.03); k = (1 - .55 * nose) * (1 - .75 * ear) * .93
    N = N * (1 - k[:, None]) + M * k[:, None]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
q16 = lambda p: np.round(p / 2 * 32767).astype('<i2'); q8 = lambda x: np.round(x * 127).astype('i1'); quv = lambda u: np.round(np.clip(u, 0, 1) * 65535).astype('<u2')
hexrgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
os.makedirs(OUT + 'img/skin', exist_ok=True); people, shared = {}, {'tri': b64(tri.astype('<u2')), 'uv': b64(quv(np.where(inner[:, None], 1, np.minimum((ht - U0) / (U1 - U0), .999)))), 'ref': b64(np.array([mp[i] for i in hv]).astype('<u2')), 'rim': b64(np.array([min(ring.get(i, 7), 7) * 36 for i in hv]).astype('u1')), 'gone': b64(np.packbits(gone, bitorder='little'))}
wearF = {}
FRONT = -.066      # where the ear begins
def beard(kind, ax, ay, az, lipy):      # where it grows, 0 to 1. Measured from between the eyes
    S = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
    tash = np.exp(-(((ay - lipy - .0125 + .16 * ax) / .0062) ** 2) ** 2) * S(.036, .026, ax)
    if kind == 'tash': m = np.maximum(tash, np.exp(-(((ax - .031) / .006) ** 2 + ((ay - lipy + .002) / .013) ** 2) ** 2) * .9)      # its ends hang past the corners of the mouth
    else:
        edge = lipy + .004 + .022 * S(.028, .056, ax) + .050 * S(FRONT + .036, FRONT + .014, az); lip = np.exp(-(((ay - lipy + .001) / .0095) ** 2 + (ax / .027) ** 2) ** 2)
        m = np.maximum(S(edge + .004, edge - .006, ay) * (1 - lip), tash)
    return m * (az < .5) * (S(FRONT - .004, FRONT + .003, az) if kind == 'full' else S(-.09, -.07, az))
pick = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else list(WHO)
for name in pick:
    who = WHO[name]; sex = who['sex']; full = {'f': 'female', 'm': 'male'}[sex]
    base = V + sum(k * tgt(B + f) for f, k in MIX[sex]); jt = lambda b, e='head': base[sk['joints'][sk['bones'][b][e]]].mean(0); H = jt('head')
    own = sum(v * tgt(T + 'targets/' + f) for f, v in who['face'].items() if v); olds = dict(MIX[sex])
    for r, k in zip(('caucasian', 'african', 'asian'), who['roots']): f = f'{r}-{full}-young'; own = own + (k - olds[f]) * tgt(B + f)
    P = base + own * Mh[:, None]
    # bigger eyes: everything round each eyeball grows with it, fading out over the cheek and brow
    A_ = np.tile(np.eye(3), (n, 1, 1)); B_ = np.zeros((n, 3)); GROW = who['grow']
    for gr in ('helper-l-eye', 'helper-r-eye'):
        e = P[sorted({i for g, f in F if g == gr for i, _ in f})]; c = (e.max(0) + e.min(0)) / 2; r = (e[:, 1].max() - e[:, 1].min()) / 2; q = np.linalg.norm((P - c) * [1, 1, .8], axis=1) / r; k_ = GROW * (lambda t: 1 - t * t * (3 - 2 * t))(np.clip((q - 1.25) / 1.7, 0, 1)); k_[(P[:, 1] < 6)] = 0
        A_ += k_[:, None, None] * np.eye(3); B_ += -k_[:, None] * c + k_[:, None] * [0, 0, -.55 * r]
    warp = lambda Q: np.einsum('nij,nj->ni', A_, Q) + B_; P0_ = P; P = warp(P)
    bp = base[body_ids]; foot = bp[:, 1].min(); top = H[1] + (bp[:, 1].max() - H[1]) * 1.07; ka = 1.07
    hw_b = w[body_ids][:, BONES.index('head')]; tp = H + (bp - H) * (1 + (ka - 1) * hw_b[:, None]); foot = tp[:, 1].min(); s = (1.80 if sex == 'm' else 1.68) / (tp[:, 1].max() - foot)
    big = lambda p, h, r=1.: ((H + (p - H) * (1 + (ka - 1) * h[:, None]) * (1 + (HEAD - 1) * (r[:, None] if hasattr(r, 'shape') else r))) - [0, foot, 0]) * s; one = lambda p: big(p, np.ones(len(p)))
    rr = np.array([(lambda t: t * t * (3 - 2 * t))(min(ring.get(i, 14), 14) / 14) for i in hv]); hp = big(P[hv], hw[hv], rr); o = {'tone': who['tone']}; puff = np.zeros_like(hp)
    # eyes: middle and radius of each eyeball
    for sd, gr in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')):
        e = one(P[sorted({i for g, f in F if g == gr for i, _ in f})]); c = (e.max(0) + e.min(0)) / 2; o['eye' + sd] = [round(float(x), 5) for x in [*c, (e[:, 1].max() - e[:, 1].min()) / 2]]
    tt = one(P[sorted({i for g, f in F if g in ('helper-upper-teeth',) for i, _ in f})]); o['mouthY'] = round(float(tt[:, 1].min()), 5)
    if who.get('beard'):      # a beard has a body of its own: the skin under it is pushed out and, at the chin, down
        r_ = hp - np.array(o['eyeL'][:3]) * [0, 1, 1]; bm = beard(who['beard'], abs(r_[:, 0]), r_[:, 1], r_[:, 2], o['mouthY'] - o['eyeL'][1]) * np.clip(rr * 2, 0, 1); bn = normals(hp, tri, hsame); puff += bm[:, None] * bn * (.0095 if who['beard'] == 'full' else .0055); puff[inner] = 0;
    low = inner & (hp[:, 1] < o['mouthY'] + .02); back = hp[low]; puff[low] = np.c_[back[:, 0] * 0, np.maximum(back[:, 1], o['mouthY'] - .022) - back[:, 1], np.maximum(back[:, 2], o['eyeL'][2] - .040) - back[:, 2]]; hp = hp + puff      # the throat stays inside the neck
    hn = lambda p: calm(normals(p, tri, hsame), p, o['eyeL'], 0); o['p'] = b64(q16(hp)); o['n'] = b64(q8(hn(hp)))
    states = {k: warp(P0_ + d) for k, d in expr.items()}
    for k, Q in states.items():
        d = big(Q[hv], hw[hv], rr) + puff - hp; nn = hn(hp + d); o['x_' + k] = b64(np.clip(np.round(d * 4000), -127, 127).astype('i1')); o['n_' + k] = b64(q8(nn))
        if abs(d).max() * 4000 > 127: print('clip', name, k, abs(d).max())
    for part, d in (('lash', 'eyelashes/' + who['lash']), ('brow', 'eyebrows/' + who['brow']), ('teeth', 'teeth/plain'), ('hair', 'hair/' + who['hair'])):
        nm = d.split('/')[1]
        if part == 'teeth':      # the base mesh's own plain teeth
            tk, tr = {}, []
            for gr, f in F:
                if gr in ('helper-upper-teeth', 'helper-lower-teeth'): c = [tk.setdefault((i, gr), len(tk)) for i, _ in f]; tr += [c[:3]] + ([[c[0], c[2], c[3]]] if len(c) == 4 else [])
            vi = np.array([x[0] for x in tk]); uv = np.array([[.5, 1. if x[1] == 'helper-upper-teeth' else 0.] for x in tk]); tr = np.array(tr); fit = lambda Q: Q
        else: fit = clo(A + d + f'/{nm}.mhclo'); vi, uv, tr = mesh(A + d + f'/{nm}.npz')
        fs = {}; same = np.array([fs.setdefault(i, j) for j, i in enumerate(vi)]); pp = one(fit(P)[vi])
        q = {'p': b64(q16(pp)), 'n': b64(q8(normals(pp, tr, same)))}
        if part != 'hair':
            for k, Q in states.items():
                dd = one(fit(Q)[vi]) - pp
                if abs(dd).max() > 1e-4: q['x_' + k] = b64(np.clip(np.round(dd * 4000), -127, 127).astype('i1'))
        o[part] = q; o[part]['m'] = nm
        if nm not in wearF: wearF[nm] = {'uv': b64(quv(uv)), 'tri': b64(tr.astype('<u2'))}; print(name, nm, len(vi), len(tr))
    people[name] = o
    # The skin: two photographed skins mixed, cropped to the head, brought to this surfer's own tone
    a, b, k = who['skin']; box = [int(round(U0[0] * 2048)), int(round((1 - U1[1]) * 2048)), int(round(U1[0] * 2048)), int(round((1 - U0[1]) * 2048))]
    im = [np.asarray(Image.open(A + f'skins/textures/{f}.png').convert('RGB').crop(box), float) for f in (a, b)]; h_, w_ = im[0].shape[:2]
    pu = (ht - U0) / (U1 - U0) * [w_, h_]; gy, gx = np.mgrid[0:h_:4, 0:w_:4]; pos = griddata(np.c_[pu[~inner, 0], h_ - pu[~inner, 1]], (hp - np.array(o['eyeL'][:3]) * [0, 1, 1])[~inner], (gx, gy), 'linear', fill_value=9).astype(float)
    pos = np.stack([np.asarray(Image.fromarray(pos[..., c].astype('f')).resize((w_, h_), Image.BILINEAR)) for c in range(3)], -1); ax, ay, az = abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    cheek = (ax > .025) & (ax < .055) & (ay < -.02) & (ay > -.05) & (az > -.04); mean = [i[cheek].mean(0) for i in im]; tone = hexrgb(who['tone'])
    t = np.exp((1 - k) * np.log(np.maximum(im[0] / mean[0], .02)) + k * np.log(np.maximum(im[1] / mean[1], .02))); t = t * tone
    S = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1)); rng = np.random.default_rng(len(name) * 7 + ord(name[0]))
    # painted, not photographed: even skin, only broad warm and cool left in it; the lips and lids keep their shape
    blur = lambda x, r: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(r)), float); S1 = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1)); lipy = o['mouthY'] - o['eyeL'][1]
    fine, broad = blur(t, 4), blur(t, 26); nk = .8 * np.exp(-(((ay + .043) / .009) ** 2 + (ax / .017) ** 2) ** 2) * (az < .5); keep = .85 * np.exp(-(((ay - lipy) / .015) ** 2 + (ax / .030) ** 2) ** 2) * (az < .5); p_ = tone * (1 + .10 * (broad / tone - 1)); t = p_ * (1 - keep[..., None]) + (tone * .35 + fine * .65) * keep[..., None]; t = t * (1 - nk[..., None]) + np.minimum(fine, tone * 1.02) * nk[..., None]
    lm = np.clip(keep / .85, 0, 1) * np.clip((fine[..., 0] / fine[..., 1] - broad[..., 0] / broad[..., 1]) * 5, 0, 1); lipc = hexrgb(who['lip']); t = t * (1 - .8 * lm[..., None]) + .8 * lm[..., None] * lipc * (fine.mean(-1) / 255 * .7 + .62)[..., None]
    blush = np.exp(-(((ay + .030) / .013) ** 2 + ((ax - .040) / .017) ** 2)) * (az < .5) * .30; t = t * (1 - blush[..., None]) + blush[..., None] * (tone * [1.06, .72, .66])
    if who.get('stubble'):      # a day's beard: fine dark points over the jaw, chin and upper lip
        lipy = np.array(o['mouthY']) - o['eyeL'][1]; edge = lipy + .001 + .034 * S(.034, .072, ax); m = S(edge + .006, edge - .012, ay) * S(.082, .072, ax); lipz = np.exp(-(((ay - lipy) / .0085) ** 2 + (ax / .025) ** 2) ** 2); tash = np.exp(-((ay - lipy - .0125) / .0055) ** 2) * S(.030, .014, ax); m = np.maximum(m * (1 - lipz), tash * .8 * (1 - lipz)) * S(-.13, -.10, ay) * (az < .5) * S(-.095, -.075, az); grain = rng.random((h_, w_)); m = m * who['stubble']
        t = t * (1 - m * .24)[..., None] + (m * 5)[..., None] * [.2, .5, 1]
    if who.get('beard'):      # hair, combed down, with an uneven edge
        m = beard(who['beard'], ax, ay + (blur(rng.random((h_, w_)) * 255, 3) / 255 - .5) * .008, az, o['mouthY'] - o['eyeL'][1]); st = np.asarray(Image.fromarray((rng.random((h_ // 14, w_)) * 255).astype('u1')).resize((w_, h_), Image.BICUBIC), float); st = blur(st, 1.1) / 255 - .5; m = np.clip(m * 1.35 - .12 + st * .35 * (m > .02), 0, 1)
        t = t * (1 - m[..., None]) + m[..., None] * hexrgb(who['hairy']) * (1.12 + st * 1.1)[..., None]
    if who.get('freckles'):      # sun freckles over the nose and cheeks
        want = np.exp(-((ay + .026) / .014) ** 2) * S(.056, .034, ax) * (az > -.045) * (az < .5) * who['freckles']; ys, xs = np.nonzero(rng.random((h_, w_)) < want * .0022); f = np.zeros((h_, w_))
        for y, x in zip(ys, xs):
            r = rng.uniform(1.8, 2.8); y0, x0 = max(0, y - 4), max(0, x - 4); yy, xx = np.mgrid[y0:min(h_, y + 5), x0:min(w_, x + 5)]; f[yy, xx] = np.maximum(f[yy, xx], np.exp(-((yy - y) ** 2 + (xx - x) ** 2) / r ** 2) * rng.uniform(.25, .75))
        t = t * (1 - f[..., None] * np.array([.22, .36, .42])) + f[..., None] * [2, 0, 0]
    out = Image.fromarray(np.clip(t, 0, 255).astype('u1')); out.save(OUT + f'img/skin/{name}.webp', quality=86, method=6)
    print(name, out.size, os.path.getsize(OUT + f'img/skin/{name}.webp'))
js = '// Four real heads built by tools/heads.py from the MakeHuman base mesh and its bundled skins, eyes, lashes, brows, teeth and hair (assets released CC0).\nexport const HEADS = ' + json.dumps({'shared': shared, 'mesh': wearF, 'people': people}, separators=(',', ':')) + ';\n'
open(OUT + 'js/heads.js', 'w').write(js); print('heads.js', len(js))
for nm in wearF:
    if nm == 'plain' or os.path.exists(OUT + f'img/skin/{nm}.webp'): continue      # delete a picture to have it made again
    d = next(f'{k}/{nm}/{x[:-4]}' for k in ('hair', 'eyebrows', 'eyelashes') if os.path.isdir(A + f'{k}/{nm}') for x in os.listdir(A + f'{k}/{nm}') if x.endswith('.png') and 'normal' not in x)
    im = Image.open(A + d + '.png'); print(nm, im.size, im.mode); im = im.convert('RGBA'); m = 768 if im.size[0] > 1024 else 384
    x = np.asarray(im, float); al = x[..., 3:] / 255; lum = x[..., :3] @ [.3, .55, .15]; mean = (lum * al[..., 0]).sum() / al.sum() if al.sum() else 1; lum = np.clip(np.nan_to_num(lum) / mean * 128, 0, 255); im = Image.fromarray(np.dstack([lum] * 3 + [x[..., 3]]).astype('u1'))
    # spread the hair colour under the transparent parts so edges do not go dark
    f = Image.fromarray(np.dstack([lum * al[..., 0]] * 3).astype('u1')).filter(ImageFilter.GaussianBlur(12)); aa = Image.fromarray((al[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(12)); r = np.asarray(f, float)[..., 0] / np.maximum(np.asarray(aa, float) / 255, .02); r = np.where(np.asarray(aa) > 4, np.clip(r, 0, 255), 128); l2 = lum * al[..., 0] + r * (1 - al[..., 0])
    Image.fromarray(np.dstack([l2] * 3 + [x[..., 3]]).astype('u1')).resize((m, m), Image.LANCZOS).save(OUT + f'img/skin/{nm}.webp', quality=72, method=6, exact=True); print(nm, os.path.getsize(OUT + f'img/skin/{nm}.webp'))
