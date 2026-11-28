"""Original score for "Nega osmon moviy?" — clockwork minimalism at 100 BPM, G major.
One instrument joins per step of the explanation (marimba → pizzicato → glockenspiel pings on every scattered ray);
a full stop into silence before the sky sprays blue; a falling harp for the sunset road; the theme returns on the answer.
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

# 0–2.4: the question in near silence; a glockenspiel pickup into bar 1
for i, p in enumerate(['D5', 'G5', 'B5', 'D6']): n(bt(-1 + i * .25), 'glockenspiel', p, .3, .4 + .07 * i, .25, .7)
# bars from T0 until the ray enters the air: marimba alone, then theme over the title
n(bt(0), 'timpani', 'G2', 1.2, .45, 0, .7)
theme(0, .9)
b = until(0, 16.6, ['G', 'D', 'Em', 'C'], lv=.75)
# the air: pizzicato joins
n(C['hit'], 'timpani', 'D3', 1, .5, 0, .7)
b = until(b, 26.0, ['Em', 'C', 'G', 'D'], lv=.72, pizz=True)
# pings on each scattered ray
for e in [e for e in E if e['type'] == 'ping']:
    k = e['k']; soft = e.get('soft', 0)
    n(e['t'], 'glockenspiel', ['B5', 'D6', 'E6', 'G6', 'A6', 'B6', 'D7', 'E7'][k % 8], .5, (.38 if soft else .5), .4 - .1 * (k % 4), .7)
# ×5 bar, thinner, then a full stop before the spray
b = until(b, C['SP0'] - .3, ['Am', 'D'], lv=.6, pizz=True)
# spray: only the pings (above) and a rising harp; the pull-back lands on a full G chord
for i, p in enumerate(['G3', 'B3', 'D4', 'G4', 'B4', 'D5', 'G5', 'B5', 'D6', 'G6']): n(C['SP0'] + i * (C['SP1'] - C['SP0']) / 10, 'harp', p, 1.2, .5, -.2 + .04 * i, .7)
L = C['SP1'] + .1
n(L, 'timpani', 'G2', 2, .7, 0, .9); n(L, 'crash', None, None, .35, 0, .3)
for p, pan in [('G4', -.3), ('B4', .3), ('D5', 0)]: n(L, 'violins', p, 2.2, .4, pan, .5, attack=.05)
n(L, 'contrabass', 'G1', 2.4, .45, 0, .6, attack=.1)
bs = (L - T0) / B; bs = np.ceil(bs)
b = until(bs, 37.6, ['G', 'Em', 'C', 'D'], lv=.85, pizz=True, shaker=True)
# violet: lighter, a question
b = until(b, 44.6, ['Am', 'Bm', 'C', 'D'], lv=.55, pizz=False, tick=True)
# sunset: down a third to E-flat, slower pulse (half the marimba), harp falls as blue peels away
for i, ch in enumerate(['Eb', 'Cm', 'Eb', 'Cm', 'Eb']):
    t = C['sunset'] + i * 4 * B * 1.0
    if t > 54.4: break
    for k, m in enumerate(arp(ch)[::2]): n(t + k * B, 'marimba', m, .4, .45, -.2, .8)
    n(t, 'vibraphone_bowed', CH[ch][0] + '4', 4 * B, .3, 0, .5, attack=.4); n(t, 'contrabass', ROOT[ch], 4 * B, .35, 0, .55, attack=.3)
peel = [e['t'] for e in E if e['type'] == 'ping' and 47 < e['t'] < 54]
for j, t in enumerate(peel):
    for i, p in enumerate(['D6', 'A#5', 'G5', 'D#5']): n(t + i * .07, 'harp', up(p, -2 * j), .6, .45, .3, .6)
# the answer: back to G, the theme once more, landing chord on the circle
ans = C['ans']; ba = np.ceil((55.0 - T0) / B)
until(ba, ans + 1.2, ['C', 'D'], lv=.7, pizz=True)
theme(ba, .8)
Lf = ans + 1.25
n(Lf, 'timpani', 'G2', 3, .6, 0, .8)
for p in ['G2', 'D3', 'G3', 'B3', 'D4', 'G4', 'B4', 'D5']: n(Lf, 'harp', p, 4, .55, 0, .6)
for p, pan in [('G4', -.3), ('D5', .3), ('B5', 0)]: n(Lf, 'violins', p, 3.5, .35, pan, .5, attack=.1)
n(Lf, 'glockenspiel', 'G6', 2, .45, .3, .6); n(Lf, 'vibraphone', 'B5', 3, .35, -.2, .6)
N.sort(key=lambda e: e['t'])
mix = S.render(N, dur=DUR + 1, master=False); mix = S.room(mix, size=.4, mix=.15)
os.makedirs(os.path.join(HERE, 'music'), exist_ok=True)
sf.write(os.path.join(HERE, 'music/score.wav'), mix.astype(np.float32), SR)
print('notes', len(N), 'peak', float(np.abs(mix).max()))
open(os.path.join(HERE, 'music/credits.txt'), 'w').write('\n'.join(S.credits(sorted({e['inst'] for e in N}))))
