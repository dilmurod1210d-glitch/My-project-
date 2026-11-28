"""Original score for "XASSP: rejada nima xato?" — clockwork minimalism at 100 BPM, G major / E minor.
Each error lands on a low pizzicato "ding-dong" in E minor; each fix on a rising glockenspiel figure;
the eraser plays the music backwards (mix.py); a full stop before the third error; the theme returns on the summary.
Reads events.json, writes music/score.wav and music/rev.wav (the bars before the rewind)."""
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
# 0–8: title and the plan — glockenspiel pickup, marimba alone
for i, p in enumerate(['D5', 'G5', 'B5', 'D6']): n(.05 + i * .12, 'glockenspiel', p, .3, .4 + .07 * i, .25, .7)
theme(4, .8)
b = until(0, 15.6, ['G', 'D', 'Em', 'C'], lv=.7)
# errors: E minor, pizzicato joins
for t in C['bad']:
    n(t, 'cellos_pizz', 'E3', .6, .8, -.1, 1.1); n(t + .3, 'cellos_pizz', 'B2', .7, .75, -.1, 1.1); n(t, 'contrabass_pizz', 'E2', .6, .7, 0, 1.0)
b = until(np.ceil((15.8 - T0) / B), C['er0'] - .2, ['Em', 'C', 'Am', 'B' if 'B' in CH else 'Bm'], lv=.62, pizz=True)
rev0 = bt(b - 8)
# after the rewind: back to G, the fixes
b = until(np.ceil((C['er0'] + C['erDur'] - T0) / B), C['sil'][0], ['G', 'D', 'C', 'G'], lv=.7, pizz=True, shaker=True)
# full stop (sil[0] → sil[1]); third error then lighter bars to the summary
b = until(np.ceil((C['sil'][1] - T0) / B) + 4, 69.6, ['Em', 'C', 'G', 'D'], lv=.6, pizz=False)
for e in E_('fix'):
    for i, p in enumerate(['G5', 'B5', 'D6', 'G6']): n(e['t'] + i * .08, 'glockenspiel', p, .5, .45 + .05 * i, .3, .7)
# summary: theme and full groove, landing chord at the end of the last line
bs = np.ceil((70.0 - T0) / B)
until(bs, C['end10'], ['C', 'D', 'Em', 'D'], lv=.85, pizz=True, shaker=True)
theme(bs, .9)
Lf = C['end10'] + .2
n(Lf, 'timpani', 'G2', 3, .6, 0, .8)
for p in ['G2', 'D3', 'G3', 'B3', 'D4', 'G4', 'B4', 'D5']: n(Lf, 'harp', p, 4, .55, 0, .6)
for p, pan in [('G4', -.3), ('D5', .3), ('B5', 0)]: n(Lf, 'violins', p, 3.5, .35, pan, .5, attack=.1)
n(Lf, 'glockenspiel', 'G6', 2, .45, .3, .6)
N.sort(key=lambda e: e['t'])
mix = S.render(N, dur=DUR + 1, master=False); mix = S.room(mix, size=.4, mix=.15)
os.makedirs(os.path.join(HERE, 'music'), exist_ok=True)
sf.write(os.path.join(HERE, 'music/score.wav'), mix.astype(np.float32), SR)
json.dump({'rev0': float(rev0)}, open(os.path.join(HERE, 'music/rev.json'), 'w'))
print('notes', len(N), 'peak', float(np.abs(mix).max()))
open(os.path.join(HERE, 'music/credits.txt'), 'w').write('\n'.join(S.credits(sorted({e['inst'] for e in N}))))
