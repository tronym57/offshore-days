# Turns the MakeHuman base body (assets released CC0) into docs/js/body.js: two athletic adults, 26 bones.
# usage: python3 tools/body.py <folder with base.obj, default.mhskel, default_weights.mhw, *.target> docs/js/body.js
import numpy as np, json, sys, base64
D = sys.argv[1] + '/'
V, F, g = [], [], ''
for l in open(D + 'base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f ') : F.append((g, [int(x.split('/')[0]) - 1 for x in l.split()[1:]]))
V = np.array(V); n = len(V); sk = json.load(open(D + 'default.mhskel')); W = json.load(open(D + 'default_weights.mhw'))['weights']
def target(f):
    o = np.zeros((n, 3))
    for l in open(D + f + '.target'):
        a = l.split()
        if a and a[0] != '#' and not l.startswith('#'): o[int(a[0])] = [float(x) for x in a[1:4]]
    return o
side = ['clav', 'ua1', 'ua2', 'la1', 'la2', 'hand', 'ul1', 'ul2', 'shin', 'foot']
BONES = ['pelvis', 'lo', 'mid', 'hi', 'neck', 'head'] + [b + s for s in 'RL' for b in side]
def group(b):
    s = b[-1] if b[-2:] in ('.L', '.R') else ''; k = b[:-2] if s else b
    if k in ('root', 'pelvis', 'spine05'): return 'pelvis'
    if k == 'spine04': return 'lo'
    if k == 'spine03': return 'mid'
    if k in ('spine02', 'spine01', 'breast'): return 'hi'
    if k.startswith('neck'): return 'neck'
    for a, o in (('clavicle', 'clav'), ('shoulder', 'clav'), ('upperarm01', 'ua1'), ('upperarm02', 'ua2'), ('lowerarm01', 'la1'), ('lowerarm02', 'la2'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger', 'hand'), ('upperleg01', 'ul1'), ('upperleg02', 'ul2'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
        if k.startswith(a): return o + s
    return 'head'
w = np.zeros((n, len(BONES)))
for b, l in W.items():
    j = BONES.index(group(b))
    for i, x in l: w[int(i), j] += x
body = [f for g, f in F if g == 'body']; ids = np.array(sorted({i for f in body for i in f})); mp = -np.ones(n, int); mp[ids] = np.arange(len(ids)); Q = mp[np.array(body)]
tri = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]).reshape(-1, 6)[:, :].reshape(-1, 3); w = w[ids]
top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1, keepdims=True); wq = np.round(tw * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
E = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]); E = np.concatenate([E, E[:, ::-1]]); deg = np.bincount(E[:, 0], minlength=len(ids))[:, None]
def avg(x): o = np.zeros_like(x); np.add.at(o, E[:, 0], x[E[:, 1]]); return o / deg
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
out, meta = {}, {'bones': BONES, 'n': len(ids), 'tris': len(tri)}
MIX = {'m': [('universal-male-young-averagemuscle-averageweight', .35), ('universal-male-young-maxmuscle-averageweight', .25), ('universal-male-young-maxmuscle-minweight', .30), ('caucasian-male-young', .55), ('african-male-young', .25), ('asian-male-young', .2)],
       'f': [('universal-female-young-averagemuscle-averageweight', .55), ('universal-female-young-maxmuscle-averageweight', .45), ('caucasian-female-young', .5), ('african-female-young', .25), ('asian-female-young', .25)]}
for sex, mix in MIX.items():
    P = V + sum(k * target(f) for f, k in mix); jt = lambda b, e='head': P[sk['joints'][sk['bones'][b][e]]].mean(0)
    J = {'hip': (jt('upperleg01.L') + jt('upperleg01.R')) / 2, 'pelvis': (jt('upperleg01.L') + jt('upperleg01.R')) / 2, 'lo': jt('spine04'), 'mid': jt('spine03'), 'hi': jt('spine02'), 'neck': jt('neck01'), 'head': jt('head')}
    for s in 'RL':
        for k, b in (('clav', 'clavicle'), ('sh', 'upperarm01'), ('el', 'lowerarm01'), ('wr', 'wrist'), ('th', 'upperleg01'), ('kn', 'lowerleg01'), ('an', 'foot'), ('eye', 'eye')): J[k + s] = jt(b + '.' + s)
        J['mid' + s] = jt('finger3-1.' + s); J['ix' + s] = jt('finger2-1.' + s); J['pk' + s] = jt('finger5-1.' + s)
    eye = P[sorted({i for g, f in F if g == 'helper-l-eye' for i in f})]; J['eyeC'] = (eye.max(0) + eye.min(0)) / 2; J['eyeRad'] = (eye.max(0) - eye.min(0)) / 2
    up = P[sorted({i for g, f in F if g == 'helper-upper-teeth' for i in f})]; lo = P[sorted({i for g, f in F if g == 'helper-lower-teeth' for i in f})]
    J['mouth'] = np.array([0, (up[:, 1].min() + lo[:, 1].max()) / 2, up[:, 2].max()])
    p = P[ids].copy(); H = J['head']; hw = w[:, BONES.index('head')]
    # a smooth chest under the rash vest
    m = ((p[:, 2] > J['hi'][2] + .5) & (p[:, 1] > J['lo'][1] + .6) & (p[:, 1] < J['neck'][1] - .6) & (abs(p[:, 0]) < 1.9) & (w[:, [i for i, b in enumerate(BONES) if b[:2] in ('ua', 'la', 'ha')]].sum(1) < .3))[:, None].astype(float)
    m = avg(avg(m)) * m
    for _ in range(14): p += (avg(p) - p) * .6 * m
    # head a touch larger so the face reads from the camera
    k = 1.07; p = H + (p - H) * (1 + (k - 1) * hw[:, None])
    for e in ('eyeL', 'eyeR', 'eyeC', 'mouth'): J[e] = H + (J[e] - H) * k
    J['eyeRad'] = J['eyeRad'] * k
    fn = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]); N = np.zeros_like(p)
    for c in range(3): np.add.at(N, tri[:, c], fn)
    nz = lambda x: x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-9); N = nz(N); hand = w[:, BONES.index('handL')] + w[:, BONES.index('handR')]
    for i in range(10): N = nz(N + (avg(N) * 1.5) * (1 if i < 3 else hw[:, None]) * (1 - .8 * hand[:, None]))
    foot = p[:, 1].min(); s = (1.80 if sex == 'm' else 1.68) / (p[:, 1].max() - foot); T = lambda x: (np.asarray(x) - [0, foot, 0]) * s
    p = T(p); out[sex] = (np.round(p / 2 * 32767).astype('<i2').tobytes(), np.round(N * 127).astype('i1').tobytes())
    meta[sex] = {k: [round(float(c), 4) for c in (v * s if k == 'eyeRad' else T(v))] for k, v in J.items()}; print(sex, meta[sex])
b64 = lambda b: base64.b64encode(b).decode()
js = f"""// Two athletic adult bodies built by tools/body.py from the MakeHuman base mesh and skeleton (assets released CC0).
const un = s => {{ const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }};
export const RIG = {json.dumps(meta)};
export const tris = new Uint16Array(un("{b64(tri.astype('<u2').tobytes())}"));
export const boneOf = new Uint8Array(un("{b64(top.astype('u1').tobytes())}"));
export const weightOf = new Uint8Array(un("{b64(wq.astype('u1').tobytes())}"));
export const bodies = {{ {', '.join(f'{k}: {{ p: new Int16Array(un("{b64(a)}")), n: new Int8Array(un("{b64(b)}")) }}' for k, (a, b) in out.items())} }};
"""
open(sys.argv[2], 'w').write(js); print(len(js), len(tri), w.shape)
