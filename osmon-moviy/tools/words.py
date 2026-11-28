"""Word timings without an ASR model: find the voiced spans of each voices/<id>.wav (ffmpeg silencedetect), then map each
word's character position in the script onto voiced time, skipping the pauses. Writes voices/words.json = {id: [[word, t0, t1]]}."""
import os, json, re, subprocess
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
lines = json.load(open(os.path.join(HERE, 'lines.json'))); dur = json.load(open(os.path.join(HERE, 'voices/dur.json')))
out = {}
for L in lines:
    f = os.path.join(HERE, 'voices', L['id'] + '.wav'); D = dur[L['id']]
    log = subprocess.run(['ffmpeg', '-i', f, '-af', 'silencedetect=n=-38dB:d=0.13', '-f', 'null', '-'], capture_output=True, text=True).stderr
    ss = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]; se = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
    sil = list(zip(ss, se + [D] * (len(ss) - len(se))))
    voiced, t = [], 0.
    for a, b in sil: (voiced.append((t, a)) if a > t + .02 else None); t = b
    if t < D - .02: voiced.append((t, D))
    words = L['text'].split(); text = ' '.join(words); n = len(text)
    # pauses in the audio go where the punctuation is: give each voiced span the clauses in order
    total = sum(b - a for a, b in voiced)
    def time_at(frac):
        x = frac * total
        for a, b in voiced:
            if x <= b - a: return a + x
            x -= b - a
        return voiced[-1][1]
    res, c = [], 0
    for w in words:
        res.append([w, round(time_at(c / n), 3), round(time_at((c + len(w)) / n), 3)]); c += len(w) + 1
    out[L['id']] = res
    print(L['id'], 'spans', [(round(a, 2), round(b, 2)) for a, b in voiced])
json.dump(out, open(os.path.join(HERE, 'voices/words.json'), 'w'), ensure_ascii=False)
