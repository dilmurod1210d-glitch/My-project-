"""Aktiveron — score (data sonification + soft synth bed) + foley (graphite, paper, wood) + room tone + narration → out/mix.wav.
Everything is synthesized with numpy from events.json (the picture's own events). 90 BPM, D major. Run: $LIB/.venv/bin/python mix.py
"""
import os, sys, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.environ['LIB']; sys.path.insert(0, LIB)
from core.audio.sfx import SR, bp, lp, hp, compress, whoosh
from core.audio.sampler import room
import soxr

EVJ = json.load(open(os.path.join(HERE, 'events.json'))); EV, DUR = sorted(EVJ['ev'], key=lambda e: e['t']), EVJ['dur']
N = int(round(DUR * SR)); B = 60 / 90; T = lambda k: k * B
first = lambda ty: next(e for e in EV if e['type'] == ty)
HUSH = (first('hush')['t'], first('hush')['t'] + first('hush')['d'])
HUSH2 = (first('hush2')['t'], first('hush2')['t'] + first('hush2')['d'])
FIN = first('end')['t']
rng = np.random.default_rng(12)
tt = lambda d: np.arange(int(round(d * SR))) / SR
nz = lambda d: rng.standard_normal(int(round(d * SR)))
db = lambda x: 10 ** (x / 20)
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
def buf(): return np.zeros((N, 2), np.float32)
def put(dst, x, t, g=1.0, pan=0.0):
    i = int(round(t * SR)); x = np.asarray(x, np.float32)
    if i < 0: x = x[-i:]; i = 0
    if i >= N: return
    n = min(len(x), N - i); l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    if x.ndim == 1: dst[i:i + n, 0] += x[:n] * g * l * 1.414; dst[i:i + n, 1] += x[:n] * g * r * 1.414
    else: dst[i:i + n] += x[:n] * g

# ================= score =================
def plonk(f, tau, vel=1.0, index=.4, dur=None):                     # low-pass-gate "plonk": sine + FM, brightness falls faster
    dur = dur or min(4.5, tau * 7 + .05); t = tt(dur)
    env = np.exp(-t / tau); a = int(.003 * SR); env[:a] *= np.linspace(0, 1, a); benv = np.exp(-t / (tau * .55))
    mod = np.sin(2 * np.pi * f * 2 * t) * index * benv
    x = (np.sin(2 * np.pi * f * t + mod) + .22 * np.sin(4 * np.pi * f * t + mod * .5) * benv) * env
    return (x + np.sin(2 * np.pi * 110 * t) * np.exp(-t / .012) * .15) * vel
PENTA = [2, 4, 6, 9, 11]                                            # D major pentatonic
def penta(i, base=62):
    o, k = divmod(i, 5); return base - 2 + o * 12 + PENTA[k]
data, pad, pulse = buf(), buf(), buf()
for e in EV:
    if e['type'] != 'mark': continue
    if e['kind'] == 'dot':  m, tau, vel, ix = 62 + [0, 2, 4, 7, 9, 12][e['idx']], .35, .5, .3     # six components: a soft rising figure
    elif e['kind'] == 'bar': m, tau, vel, ix = (69 if e['v'] == 25 else 76), .7, .85, (.5 if e['v'] == 25 else 1.1)   # value → pitch: 25 mg A4, 50 mg E5
    else: m, tau, vel, ix = penta(5 + e['idx']), .3, .6, .7          # the box fills: a climbing pentatonic run
    put(data, plonk(hz(m), tau, vel, ix), e['t'], .5, -.4 + .8 * (e['idx'] / 11 if e['kind'] == 'copy' else e['idx'] / 5))
for e in EV:                                                        # morph: each bar's pitch again, short and light, as it flies home
    if e['type'] == 'morph': put(data, plonk(hz((69 if e['v'] == 25 else 76) + 12), .16, .35, .5, .9), e['t'] + .6, .5, -.3 + .12 * e['idx'])
put(data, plonk(hz(74), 2.6, .8, .35, 4.6), FIN, .5, 0)              # final note: D5, alone after the near-silence
put(data, plonk(hz(62), 2.6, .5, .3, 4.6), FIN, .5, 0)
data = room(data, size=.4, mix=.18)

def saw(f, d, cents=(-7, 0, 7)):
    t = tt(d); out = np.zeros_like(t)
    for c in cents: ph = (t * f * 2 ** (c / 1200) + rng.random()) % 1.0; out += 2 * ph - 1
    return out / len(cents)
def chord(ns, t0, t1, cut, g=.1, att=.6, rel=.8):
    d = t1 - t0 + rel; x = sum(saw(hz(m), d) for m in ns); x = lp(x, cut, 2); t = tt(d)[:len(x)]
    env = np.minimum(1, t / att) * np.clip((t1 - t0 + rel - t) / rel, 0, 1) ** 1.5
    put(pad, x * env * (1 + .05 * np.sin(2 * np.pi * .23 * t)) * g, t0)
# section harmony (beats): question → bars → morph → box → end
for k0, k1, ns, cut in [(1, 9, [50, 57, 64], 650), (9, 14, [50, 57, 64, 66], 800), (14, 22, [50, 57, 61, 66], 900), (22, 26, [47, 54, 59, 62], 900),
                        (26, 31, [43, 50, 59, 62], 950), (32, 42, [43, 55, 59, 62, 66], 1100), (42, 50, [42, 54, 57, 62], 1000),
                        (50, 57, [45, 52, 57, 61], 1000), (57, 66.5, [50, 57, 62, 64, 66], 1200)]:
    chord(ns, T(k0), T(k1), cut, g=.09 if k0 < 32 else .1)
chord([38, 50, 57, 64], FIN, DUR - .6, 800, g=.09, att=1.0, rel=.6)
def kick(v=1.0):
    t = tt(.35); ph = np.cumsum(48 + 70 * np.exp(-t / .03)) / SR; return np.sin(2 * np.pi * ph) * np.exp(-t / .16) * v
def shaker(v=1.0): t = tt(.09); return bp(rng.standard_normal(len(t)), 3500, 8000) * np.exp(-t / .02) * v
def hat(v=1.0): t = tt(.05); return lp(hp(rng.standard_normal(len(t)), 6000), 9500) * np.exp(-t / .012) * v
for k in np.arange(14, 31, 2): put(pulse, kick(.55), T(k), .5)       # soft kick through the bars
for k in np.arange(42, 57, 1): put(pulse, kick(.6), T(k), .5)        # steadier as the box fills
for k in np.arange(16, 31, .5): put(pulse, shaker(.12 if (k * 2) % 2 else .08), T(k), 1, .25)
for k in np.arange(43, 57, .25): put(pulse, hat(.06 + .03 * ((k * 4) % 2 == 0)), T(k), 1, -.2)
for k0, k1, m in [(14, 22, 38), (22, 26, 35), (26, 31, 31), (42, 50, 30), (50, 57, 33), (57, 66, 38)]:    # sub bass roots
    for k in np.arange(k0, k1, 1):
        d = B * .95; t = tt(d); put(pulse, (np.sin(2 * np.pi * hz(m) * t) + .3 * np.sin(4 * np.pi * hz(m) * t)) * np.minimum(1, t / .01) * np.exp(-t / (d * .8)) * .2, T(k))
pulse *= db(-4)

# ================= foley =================
def tap(v=1.0, bright=1.0):
    d = .07; t = tt(d)
    return (bp(nz(d), 1800 * bright, 6500) * np.exp(-t / .0022) + bp(nz(d), 180, 900) * np.exp(-t / .009) * .7 + np.sin(2 * np.pi * 150 * t) * np.exp(-t / .01) * .35) * v
def scratch(d, rate=10, v=1.0, lo=1800, hi=6500):
    t = tt(d); n = bp(nz(d), lo, hi) + .35 * bp(nz(d), 500, 1500)
    ph = np.cumsum(rate * (1 + .35 * np.sin(2 * np.pi * .9 * t + rng.random() * 6)) / SR)
    st = np.abs(np.sin(np.pi * ph)) ** 1.6 * (.6 + .4 * np.sin(2 * np.pi * 2.3 * t) ** 2)
    return n * st * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .05) * v
def ruler(d, v=1.0):
    t = tt(d); n = nz(d); out = np.zeros_like(n)
    for i in range(0, len(n), 2400):
        f = 1200 + 2200 * i / len(n); seg = bp(n[max(0, i - 4800):i + 2400], f * .6, f * 1.6); out[i:i + 2400] = seg[-len(n[i:i + 2400]):]
    return out * np.minimum(1, t / .04) * np.minimum(1, (d - t) / .08) * v
def wood(v=1.0, f=1.0):
    d = .08; t = tt(d)
    return (sum(a * np.sin(2 * np.pi * fr * f * t) * np.exp(-t / tau) for fr, a, tau in [(820, .6, .018), (1650, .4, .01), (2900, .25, .006)]) + hp(nz(d), 2000) * np.exp(-t / .002) * .5) * v
fol = buf()
for e in EV:
    ty, t0 = e['type'], e['t']
    if ty == 'mark': put(fol, tap(.35 if e['kind'] != 'copy' else .26, 1 + .2 * rng.random()), t0 - .004, 1, .2)
    elif ty == 'write': put(fol, scratch(e['d'], 11, .12), t0, 1, .1)
    elif ty == 'outline': put(fol, scratch(e['d'], 4, .1), t0, 1, -.2)
    elif ty == 'ruler': put(fol, ruler(e['d'], .06), t0, 1, .1)
    elif ty == 'ratchet': put(fol, wood(.22, 1.3 + .15 * e['i']), t0, 1, -.2)
    elif ty == 'flip': put(fol, whoosh(.36, .12), t0, 1, .1)
    elif ty == 'flipland': put(fol, wood(.28, .9), t0, 1, .1)
    elif ty == 'type':
        for i in range(15): put(fol, tap(.08, 1.6), t0 + i * .06, 1, .3)
    elif ty == 'enter': put(fol, wood(.12, .8), t0, 1, .3)
mo = [e for e in EV if e['type'] == 'morph']                         # the morph: one paper sweep travelling right → left into the suppository
sw = whoosh(1.4, .22); d = len(sw) / SR; t = tt(d); put(fol, np.stack([sw * np.sin(t / d * np.pi / 2), sw * np.cos(t / d * np.pi / 2)], 1), mo[0]['t'])
fd = first('fold'); sw = whoosh(fd['d'], .16); d = len(sw) / SR; t = tt(d); put(fol, np.stack([sw * np.cos(t / d * np.pi / 2), sw * np.sin(t / d * np.pi / 2)], 1), fd['t'])
fol *= db(-2)

# ================= ambience: a quiet room =================
amb = buf()
rt = lp(np.cumsum(nz(DUR)) * .01, 300); rt -= lp(rt, 20); rt /= np.abs(rt).max()
put(amb, np.stack([rt, np.roll(rt, 9000)], 1) * db(-50), 0)
air = lp(hp(nz(DUR), 2500), 7000); air /= np.abs(air).max(); put(amb, air * db(-60), 0, 1, .3)

# ================= narration =================
lines = json.load(open(os.path.join(HERE, 'lines.json'))); vox = buf(); vmask = np.zeros(N)
for Lh in lines:
    y, sr = sf.read(os.path.join(HERE, 'voices', Lh['id'] + '.wav'), dtype='float32')
    y = soxr.resample(y, sr, SR); y = compress(y / np.abs(y).max() * .8, thr=.2, ratio=3.0); y = y / np.abs(y).max() * .9
    put(vox, y, Lh['t']); a = int(Lh['t'] * SR); vmask[a:a + len(y)] = 1
def smooth(m, att=.06, rel=.25, blk=48):
    a, r = np.exp(-1 / (att * SR)), np.exp(-1 / (rel * SR)); v = 0.0; o = np.zeros(len(m) // blk + 1)
    for i in range(len(o)):
        x = m[i * blk:(i + 1) * blk].max() if i * blk < len(m) else 0; c = a ** blk if x > v else r ** blk; v = x + (v - x) * c; o[i] = v
    return np.repeat(o, blk)[:len(m)]
de = smooth(vmask)
music = data + pad + pulse
music *= (1 - de * (1 - db(-11)))[:, None] * db(-4)

mix = music + amb + fol + vox * db(1)
def gate(x, a, b, fade=.012):
    ia, ib, nf = int(a * SR), int(b * SR), int(fade * SR); x[ia - nf:ia] *= np.linspace(1, 0, nf)[:, None]; x[ia:ib] = 0
gate(mix, *HUSH)                                                    # true digital silence before the morph
h0, h1 = int(HUSH2[0] * SR), int(FIN * SR) - 100; nf = int(.25 * SR)
mix[h0 - nf:h0] *= np.linspace(1, .03, nf)[:, None]; mix[h0:h1] *= .03   # near-silence before the final note
pk = np.abs(mix).max(); mix = mix / pk * db(-1)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
r = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
print('peak %.2f dBFS · hush %.1f · hush2 %.1f' % (20 * np.log10(np.abs(mix).max()), 20 * np.log10(np.abs(mix[int(HUSH[0] * SR):int(HUSH[1] * SR)]).max() + 1e-12), 20 * np.log10(np.abs(mix[h0:h1]).max() + 1e-12)))
bg = (music + amb + fol) / pk * db(-1); vv = vox * db(1) / pk * db(-1)
for Lh in lines:
    a = int(Lh['t'] * SR); b = a + int(1.5 * SR)
    print(Lh['id'], 'voice/bg %.1f dB' % (r(bp(vv[a:b].mean(1), 300, 4000)) - r(bp(bg[a:b].mean(1), 300, 4000))))
X = np.abs(np.fft.rfft(mix.mean(1))) ** 2; f = np.fft.rfftfreq(N, 1 / SR)
print('low 20–120 Hz vs 120–4k: %.1f dB' % (10 * np.log10(X[(f > 20) & (f < 120)].sum() / X[(f > 120) & (f < 4000)].sum())))
