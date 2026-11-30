"""Original score for "XASSP: tuzatilgan reja" — clockwork minimalism at 100 BPM, G major / E minor.
One instrument joins per fix (marimba → pizzicato → shaker → strings); every fix lands on a rising
glockenspiel figure; the checklist gets a woodblock tick per line; the open questions sit on a suspended chord.
Reads events.json, writes music/score.wav."""
import sys, os, json, numpy as np, soundfile as sf
LIB = os.environ['LIB']; sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio.sfx import SR
HERE = os.path.dirname(os.path.abspath(__file__))
ev = json.load(open(os.path.join(HERE, 'events.json'))); E = ev['ev']; DUR = ev['dur']
C = next(e for e in E if e['type'] == 'cues'); T0, B = C['T0'], C['BEAT']
S.seed(5)
N = []
def n(t, inst, p, d, v=.7, pan=0., g=1., **kw): N.append(dict(t=t, inst=inst, pitch=p, dur=d, vel=v, pan=pan, gain=g, **kw))
bt = lambda b: T0 + b * B
CH = {'G': ['G', 'B', 'D'], 'D': ['D', 'F#', 'A'], 'Em': ['E', 'G', 'B'], 'C': ['C', 'E', 'G'], 'Am': ['A', 'C', 'E'], 'Bm': ['B', 'D', 'F#'], 'Eb': ['D#', 'G', 'A#'], 'Cm': ['C', 'D#', 'G']}
ROOT = {'G': 'G1', 'D': 'D2', 'Em': 'E2', 'C': 'C2', 'Am': 'A1', 'Bm': 'B1', 'Eb': 'D#2', 'Cm': 'C2'}
def up(p, k): return S.name(S.midi(p) + k)
def arp(ch, o=4):
    r, t3, f5 = (S.midi(x + str(o)) for x in CH[ch])
    if t3 < r: t3 += 12
    if f5 < r: f5 += 12
    return [r, f5, r + 12, f5, t3 + 12, f5, r + 12, f5]
def bar(b, ch, lv=1., pizz=False, tick=True, shaker=False, mar=True):
    if mar:
        for i, m in enumerate(arp(ch)): n(bt(b + i * .5), 'marimba', m, .3, (.6 if i % 2 == 0 else .48) * lv, -.15, .9)
    if pizz:
        n(bt(b), 'cellos_pizz', up(ROOT[ch], 12), .5, .72 * lv, .05, 1.0); n(bt(b), 'contrabass_pizz', ROOT[ch], .5, .65 * lv, 0, .9)
        n(bt(b + 2), 'cellos_pizz', up(ROOT[ch], 19), .4, .55 * lv, .1, .9)
    for i in range(4):
        if tick: n(bt(b + i), 'woodblock', 'a' if i % 2 == 0 else 'b', None, .32 * lv, .35, .5)
        if shaker: n(bt(b + i + .5), 'shaker', 'up', None, .25 * lv, -.3, .3)
def until(b0, t_end, prog, **kw):                 # bars from beat b0 while the bar starts before t_end
    b, k = b0, 0
    while bt(b) < t_end - .05: bar(b, prog[k % len(prog)], **kw); b += 4; k += 1
    return b
THEME = [(0, 'B5', .5), (.5, 'D6', .5), (1, 'G6', 1), (2, 'F#6', .5), (2.5, 'E6', .5), (3, 'D6', 1), (4, 'E6', 1), (5, 'D6', .5), (5.5, 'B5', .5), (6, 'A5', 1), (7, 'G5', 1)]
def theme(b0, lv=1., inst='glockenspiel'):
    for o, p, d in THEME: n(bt(b0 + o), inst, p, d * B, .55 * lv, .2, .8)



E_ = lambda typ: [e for e in E if e['type'] == typ]
F = C['fixes']
for i, p in enumerate(['D5', 'G5', 'B5', 'D6']): n(.05 + i * .12, 'glockenspiel', p, .3, .4 + .07 * i, .25, .7)
theme(4, .8)
b = until(0, F[0] - .3, ['G', 'D', 'Em', 'C'], lv=.65)
# fixes 1–7: the groove thickens step by step
lv = [dict(lv=.62), dict(lv=.64, pizz=True), dict(lv=.66, pizz=True), dict(lv=.68, pizz=True, shaker=True), dict(lv=.7, pizz=True, shaker=True), dict(lv=.72, pizz=True, shaker=True), dict(lv=.74, pizz=True, shaker=True)]
for k, t in enumerate(F):
    for i, p in enumerate(['G5', 'B5', 'D6', 'G6']): n(t + .05 + i * .08, 'glockenspiel', p, .5, .42 + .05 * i, .3, .7)
    nxt = F[k + 1] if k + 1 < len(F) else C['list0']
    b = until(max(b, np.ceil((t - T0) / B)), nxt - .3, [['C', 'D'], ['Em', 'C'], ['G', 'D'], ['Am', 'D'], ['C', 'G'], ['Em', 'D'], ['C', 'D']][k], **lv[k])
for k, t in enumerate(F[3:]):
    for p, pan in [('G3', -.3), ('D4', .3)]: n(t, 'violins' if k > 1 else 'violas', p, 3.2, .22 + .04 * k, pan, .4, attack=.4)
# checklist: woodblock per line, full groove and theme
L0 = C['list0']
for i in range(10): n(L0 + .75 + i * .45, 'woodblock', 'a' if i % 2 == 0 else 'b', None, .5, .4, .6)
bl = np.ceil((L0 - T0) / B)
until(bl, C['end09'] + 1.6, ['G', 'D', 'Em', 'C'], lv=.85, pizz=True, shaker=True)
theme(bl, .95)
# open questions: suspended, thin
t = C['v10']
for p in ['C3', 'G3', 'D4', 'A4']: n(t, 'vibraphone_bowed', p, 5.2, .3, 0, .5, attack=.5)
n(t, 'contrabass', 'C2', 5.4, .35, 0, .55, attack=.3)
for i in range(3): n(t + .5 + i * 1.6, 'glockenspiel', ['D6', 'A5', 'D6'][i], .8, .3, .3, .5)
Lf = C['end10'] + .5
n(Lf, 'timpani', 'G2', 3, .55, 0, .8)
for p in ['G2', 'D3', 'G3', 'B3', 'D4', 'G4', 'B4', 'D5']: n(Lf, 'harp', p, 4, .5, 0, .6)
for p, pan in [('G4', -.3), ('D5', .3), ('B5', 0)]: n(Lf, 'violins', p, 3.5, .32, pan, .5, attack=.1)
for i, p in enumerate(['G5', 'B5', 'D6', 'G6', 'B6']): n(80.4 + i * .14, 'glockenspiel', p, .8, .4 + .04 * i, .25, .65)
n(80.4, 'vibraphone', 'G4', 2.5, .35, -.2, .6); n(80.4, 'vibraphone', 'D5', 2.5, .32, .2, .6)
N.sort(key=lambda e: e['t'])
mix = S.render(N, dur=DUR + 1, master=False); mix = S.room(mix, size=.4, mix=.15)
os.makedirs(os.path.join(HERE, 'music'), exist_ok=True)
sf.write(os.path.join(HERE, 'music/score.wav'), mix.astype(np.float32), SR)
print('notes', len(N), 'peak', float(np.abs(mix).max()))
open(os.path.join(HERE, 'music/credits.txt'), 'w').write('\n'.join(S.credits(sorted({e['inst'] for e in N}))))
