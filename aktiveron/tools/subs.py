# Subtitle cues (same formula as setCaptions in film.js) → out/subs.json; checks hold ≥ max(1.8, speech + 0.6) and no overlaps
import json, os
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L = json.load(open(os.path.join(D, 'lines.json'))); dur = json.load(open(os.path.join(D, 'voices/dur.json'))); DUR = json.load(open(os.path.join(D, 'events.json')))['dur']
out = []
for i, l in enumerate(L):
    d = dur[l['id']]; nx = L[i + 1]['t'] - .05 if i + 1 < len(L) else DUR
    t1 = min(nx - .02, max(l['t'] + 1.8, l['t'] + d + .6) + .5)
    assert t1 - l['t'] >= max(1.8, d + .6) - 1e-6, (l['id'], t1 - l['t'], d)
    out.append({'t0': round(l['t'] - .05, 3), 't1': round(t1, 3), 'text': l['text']})
for a, b in zip(out, out[1:]): assert a['t1'] <= b['t0'], (a, b)
os.makedirs(os.path.join(D, 'out'), exist_ok=True); json.dump(out, open(os.path.join(D, 'out/subs.json'), 'w'), ensure_ascii=False, indent=1)
print(len(out), 'cues ok')
