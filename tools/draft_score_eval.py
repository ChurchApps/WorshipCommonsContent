"""Measure tools/draft_score.py against the public domain hymns that already have a written score.

  python tools/draft_score_eval.py          # words: verse 1 and later verses; bar lines: 10-fold cross-validation
  python tools/draft_score_eval.py --no-words   # bar lines without knowing where the lyric lines end
  python tools/draft_score_eval.py --fit    # also print WEIGHTS fitted on all of them

Takes the melody from each tune.abc, hides its words and bar lines, lets the drafting code place them again, and
compares. The scored hymns are nearly all English, so this says little about the other languages.
Deps: pip install music21 numpy scipy, plus those of draft_score.py
"""
import collections, concurrent.futures, difflib, itertools, json, math, pathlib, re, subprocess, sys, tempfile, warnings

import numpy as np
from scipy.optimize import minimize

import draft_score as ds

warnings.filterwarnings("ignore")
norm = lambda s: re.sub(r"[\W\d_]", "", s.lower())


def read_score(d):
    from music21 import converter
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, str(ds.ROOT / "tools/vendor/abc2xml.py"), "-o", tmp, str(d / "sources/tune.abc")], capture_output=True, check=True)
        score = converter.parse(next(pathlib.Path(tmp).glob("*.xml")))
    parts = []
    for p in score.parts:
        notes = []
        for n in p.stripTies().flatten().notes:
            if "Harmony" not in n.classes:
                lyric = {l.number: (l.syllabic, l.text) for l in n.lyrics if l.text}
                notes += [[float(n.offset), float(n.quarterLength), q.midi, lyric] for q in n.pitches]
        parts.append(notes)
    first = score.parts[0]
    bars = [float(m.offset) for m in first.getElementsByClass("Measure")][1:]
    meters = {(t.numerator, t.denominator) for t in first.flatten().getElementsByClass("TimeSignature")}
    return d, parts, bars, meters


def melody(notes):
    """Top line, with the words kept on whichever voice carries them."""
    words = {}
    for s, _, _, lyric in notes:
        words.setdefault(s, {}).update(lyric)
    return [[*x, words.get(min(words, key=lambda s: abs(s - x[0])), {})] for x in ds.top_line([n[:3] for n in notes])]


def true_words(mel, verse):
    out, joined = [], False
    for i, x in enumerate(mel):
        if verse in x[3]:
            syllabic, text = x[3][verse]
            text = re.sub(r"^\d+\.\W*", "", text)
            if joined:
                out[-1][0] += text
            else:
                out.append([text, i])
            joined = syllabic in ("begin", "middle")
    return [(norm(p), i) for t, i in out for p in re.split(r"[~ \xa0]+", t) if norm(p)]


def compare(lines, truth):
    """(words on the right note, words compared), or None when the score carries another text."""
    mine, i = [], 0
    for ws, cs in lines:
        for w, n in zip(ws, cs):
            mine.append((norm(w), i))
            i += n
    sm = difflib.SequenceMatcher(None, [a for a, _ in mine], [a for a, _ in truth], autojunk=False)
    if sm.ratio() < .8:
        return None
    pairs = [(mine[a + k][1], truth[b + k][1]) for a, b, n in sm.get_matching_blocks() for k in range(n)]
    return sum(a == b for a, b in pairs), len(pairs)


def fit(data, ridge=.02):
    def loss(w):
        v, g = ridge * len(data) * w @ w / 2, ridge * len(data) * w
        for x, t in data:
            s = x @ w
            p = np.exp(s - s.max())
            p /= p.sum()
            v -= math.log(p[t] + 1e-300)
            g = g + x.T @ p - x[t]
        return v, g
    return minimize(loss, np.zeros(data[0][0].shape[1]), jac=True, method="L-BFGS-B").x


def main():
    dirs = [p.parent.parent for p in sorted(ds.ROOT.glob("songs/*/*/sources/tune.abc"))]
    dirs = [d for d in dirs if ds.load_song(d)["license"] == "PD" and not ds.is_draft(d)]
    with concurrent.futures.ProcessPoolExecutor() as pool:
        scores = list(pool.map(read_score, dirs, chunksize=4))
    first, later, data = [], [], []
    for d, parts, bars, meters in scores:
        lang, mel = d.parent.name, melody(parts[0])
        ends = None
        if lang in ds.VOWELS:
            verses, choruses = ds.read_sections(d)
            failed, placed = ds.place_words(verses, choruses, mel, lang)
            if placed and "count" not in failed:
                ends = placed["ends"]
            if not failed:
                r = compare(placed["sung"], true_words(mel, 1))
                if r:
                    first.append(r)
                    if r[0] < r[1]:
                        print(f"  wrong words: {d.name} {r[0]}/{r[1]}")
                for k, v in enumerate(verses[1:], 2):
                    if v in placed["same"]:
                        later.append(compare([placed["count"](x) for x in v[1]], true_words(mel, k)))
        if len(meters) != 1 or not bars:
            continue
        (num, den), = meters
        bar = 4 * num / den
        (pickup, n), = collections.Counter(round(b % bar * 48) / 48 for b in bars).most_common(1)
        rows = ds.bar_features([x[:3] for x in mel], [[x[:3] for x in p] for p in parts if p], bar, num, None if "--no-words" in sys.argv else ends)
        if n >= .9 * len(bars) and pickup in [p for p, _ in rows]:
            data.append((np.array([f for _, f in rows]), [p for p, _ in rows].index(pickup), d.name))
    later = [r for r in later if r]
    for label, rs in (("verse 1", first), ("later verses", later)):
        print(f"{label}: {sum(r[0] for r in rs)} of {sum(r[1] for r in rs)} words on the right note, in {len(rs)} verses")
    fold, out = np.random.RandomState(0).randint(0, 10, len(data)), []
    for k in range(10):
        w = fit([x[:2] for x, f in zip(data, fold) if f != k])
        for x, t, name in itertools.compress(data, fold == k):
            p = np.exp(x @ w - (x @ w).max())
            out.append((p.max() / p.sum(), int(p.argmax()) == t))
    for level in (0, .5, ds.SURE, .9):
        hits = [ok for sure, ok in out if sure >= level]
        print(f"bar lines, at least {level:.0%} sure: {sum(hits)} of {len(hits)} hymns right")
    if "--fit" in sys.argv:
        print("WEIGHTS =", [round(float(x), 3) for x in fit([x[:2] for x in data])])


if __name__ == "__main__":
    main()
