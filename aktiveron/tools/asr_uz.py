# Uzbek voice check: faster-whisper (language uz) per line, compared with the line's Latin "say" text by character similarity
# (Cyrillic output is transliterated first). Writes voices/words.json = {id: [[word, t0, t1], ...]} for the captions.
import os, sys, json, re, difflib, numpy as np, soundfile as sf
from faster_whisper import WhisperModel
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
lines = json.load(open(os.path.join(D, 'lines.json')))
TR = dict(zip('абвгдеёжзийклмнопрстуфхцчшщъыьэюяўқғҳ', ['a','b','v','g','d','e','yo','j','z','i','y','k','l','m','n','o','p','r','s','t','u','f','x','ts','ch','sh','sh',"'",'i','','e','yu','ya',"o'",'q',"g'",'h']))
def lat(s): return ''.join(TR.get(c, c) for c in s.lower())
def norm(s): return re.sub(r"[^a-z0-9]", '', lat(s).replace('ʻ', "'").replace('ʼ', "'").replace('’', "'"))
m = WhisperModel(os.environ.get('WHISPER_MODEL', 'small'), device='cpu', compute_type='int8')
bad, words = 0, {}
for L in lines:
    y, sr = sf.read(os.path.join(D, 'voices', L['id'] + '.wav'), dtype='float32')
    if sr != 16000:
        import soxr; y = soxr.resample(y, sr, 16000)
    pad = np.zeros(8000, np.float32)
    segs, _ = m.transcribe(np.concatenate([pad, y, pad]), language='uz', beam_size=5, word_timestamps=True)
    ws = [[w.word.strip(), round(w.start - .5, 3), round(w.end - .5, 3)] for s in segs for w in s.words]
    got = ' '.join(w[0] for w in ws); want = L.get('asr', L.get('say', L['text']))
    r = difflib.SequenceMatcher(None, norm(want), norm(got)).ratio(); ok = r >= float(os.environ.get('THR', .8))
    bad += not ok; words[L['id']] = ws
    print(('ok ' if ok else 'BAD'), L['id'], f'{r:.2f}', '|', got)
json.dump(words, open(os.path.join(D, 'voices', 'words.json'), 'w'), ensure_ascii=False, indent=0)
print('mismatches:', bad); sys.exit(1 if bad else 0)
