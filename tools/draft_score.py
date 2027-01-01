"""Draft sources/tune.abc (melody with words) for a public domain hymn from its tune.mid and lyrics.

  python tools/draft_score.py                 # report on every hymn with a MIDI and no score
  python tools/draft_score.py --write         # write tune.abc + manifest row where every check passes
  python tools/draft_score.py <folder> ...    # only these packages
  python tools/draft_score.py --out <dir>     # write the .abc files somewhere else, touch nothing here

A MIDI file has the notes. It does not say which syllable goes on which note, and it does not
mark a pickup, so the bar lines can be shifted. We write a draft only when nothing is left to guess:

  words      the song is public domain, and its text was not posted "with permission" (a living translator)
  count      verse 1 (plus the chorus) has exactly one syllable per melody note
  verse2     another verse has the same syllables line by line
  lineend    every line ends on a note at least as long as its line's average and the tune's median
  meter/key  the MIDI states one time signature, and the last bass note is the tonic of its key
  barlines   the bar-line model is at least 80% sure of the pickup
  rhythm     every note sits on a sixteenth-note grid
  ending     the last note falls on a strong beat

When only count, verse2 or lineend fails, the draft is the melody alone with the verses printed below it, as long
as the tune has .95 to 1.5 notes per syllable ("length"; more means the MIDI repeats, fewer means it lacks a part).

tools/draft_score_eval.py measures both guesses against the hymns that already have a written score.
Do not loosen a check to get more hymns through: run the eval first.

The draft says so under its title, and its manifest row is obtainedVia "generated", which makes
build-catalog.mjs list it as "generated-from-midi" ("Unchecked score" on the site). When a musician has
checked one, drop the subtitle and set obtainedVia to "transcription".

Languages: English, German, French, Hungarian, Portuguese, Russian, Albanian, Spanish, Swedish.
Deps: pip install mido pyphen cmudict
"""
import argparse, collections, hashlib, itertools, json, math, pathlib, re, statistics, sys

import cmudict, mido, pyphen

ROOT = pathlib.Path(__file__).resolve().parent.parent
SUBTITLE = "Software draft from a MIDI file, not yet checked by a musician"

# Passed the checks, but a person looked at the draft and was not convinced.
HELD = {
    "ei7J7ohyB8-": "German word stress fits bar lines without the pickup the model chose",
    "P-ZOLvCPy-W": "the long notes tie across every other bar line",
}

# ---------------------------------------------------------------- syllables

CMU = cmudict.dict()
VOWELS = {
    "hu": "aáeéiíoóöőuúüű", "ru": "аеёиоуыэюя", "sq": "aeëiouy", "es": "aeiouáéíóúü", "pt": "aeiouáéíóúâêôãõàü",
    "de": "aeiouäöüy", "sv": "aeiouyåäö", "fr": "aeiouyàâäéèêëîïôöùûüœæ", "en": "aeiouy",
}
HYPHEN = {k: pyphen.Pyphen(lang=v, left=1, right=1) for k, v in dict(
    en="en_US", de="de_DE", fr="fr_FR", es="es", hu="hu_HU", pt="pt_PT", ru="ru_RU", sq="sq_AL", sv="sv_SE").items()}
ENDING = re.compile(r"'(s|ll|d|re|ve|t|m)$")
# English words hymns sing two ways. The other verses and the note count have to settle which.
FLEX = {w: {1, 2} for w in """heaven heavens power powers flower flowers shower showers tower towers hour hours our fire
    even given prayer prayers cruel higher nigher tired trial trials royal loyal lion being dying blessed learned cursed
    winged toward ruin poem quiet riot bower bowers riven driven risen seven eleven""".split()}
FLEX.update({w: {2, 3} for w in """every evening glorious wandering suffering offering memory conqueror interest different
    reverence temperance general several natural lovelier marvelous favorite heavenly victory tempered various
    israel""".split()})
FLEX.update(diadem={3}, victorious={3, 4}, mysterious={3, 4})
# breaks the hyphenation dictionaries miss or get wrong for singing
BREAKS = {k.replace("|", ""): k.split("|") for k in
          ["vo|yez", "l'o|rage", "puis|sance", "lov|sångs|ljud", "un|er|gründ'|ter", "tri|om|phants", "tri|om|phe|rons"]}


def clean(w):
    return re.sub(r"[^\w'’-]", "", w.lower()).replace("’", "'").strip("-_")


def english(w):
    """Syllables in one English word, as a hymnal would sing it by default."""
    c = clean(w)
    phones = CMU.get(c) or (CMU.get(c.replace("'", "")) if "'" not in c or ENDING.search(c) else None)
    if not phones and c.endswith("'s"):
        phones = CMU.get(c[:-2])
    if phones:
        return sum(p[-1].isdigit() for p in phones[0])
    if "'" in c and not ENDING.search(c):  # o'er, heav'n, heav'nly, ev'ry
        b = c.strip("'")
        if re.search(r"[a-z]'n(s|ly|ward|'s)?$", b):
            return english_vowels(b.split("'")[0]) + bool(re.search("ly$|ward$", b))
        if b in ("o'er", "e'er", "ne'er"):
            return 1
        if b in ("whate'er", "howe'er", "where'er"):
            return 2
        return english_vowels(b)
    return english_vowels(c)


def english_vowels(w):
    w = ENDING.sub(lambda m: "" if m[1] != "s" else "", w).replace("'", "")
    n = len(re.findall(r"[aeiouy]+", w))
    for pat in (r"[^aeiouyl]e$", r"[^aeiouydt]ed$", r"[^aeiouyscxz]es$"):
        if re.search(pat, w) and n > 1 and not re.search(r"(sh|ch)es$", w):
            n -= 1
    return max(1, n)


def by_vowels(c, lang):
    c = c.replace("'", "")
    if lang in ("es", "pt"):
        c = re.sub(r"y$", "i", re.sub(r"gu(?=[eiéí])", "g", re.sub(r"qu(?=[eiéí])", "q", c)))
        if lang == "pt":
            c = re.sub(r"ão|ãe|õe|ães|ões", "ã", c)
        n, prev = 0, ""
        for ch in c:
            if ch not in VOWELS[lang]:
                prev = ""
                continue
            glide = prev and (prev in "iuü" or ch in "iuü") and not (prev in "iuü" and ch in "íú")
            n += not glide
            prev = ch
        return n
    if lang in ("de", "sv"):
        c = c.replace("qu", "q")
        if lang == "de":
            c = re.sub(r"äu|au|eu|ei|ai|ie|aa|ee|oo|ay|ey|ui", "a", c)
    return sum(ch in VOWELS[lang] for ch in c)


def french(words, elided=None):
    """Sung French: a final mute e counts, unless the next word starts with a vowel. Adds the elided word indexes."""
    out = []
    for i, w in enumerate(words):
        x = re.sub(r"ge(?=[aoâô])", "g", re.sub(r"gu(?=[eiéèê])", "g", clean(w).replace("'", "").replace("qu", "q")))
        x = re.sub(r"(?<=[aeiouéèàâêôu])y(?=[aeiouéèàâêô])", "j", re.sub(r"^y(?=[aeiou])", "j", x))
        x = re.sub(r"eau|aie(?=nt$|s$|$)|ai|au|ei|eu|œu|ou|oi|oui|oe|ae", "A", x)
        if len(x) > 3:
            x = re.sub(r"(?:i|u|y|A)e(?=s$|nt$|$)", "A", x)
        x = re.sub(r"(?<![bcdfgptv][lr])[iuyA](?=[aeiouyéèàâêîôûA])", "j", x)
        n = len(re.findall(r"[aeiouyàâäéèêëîïôöùûüœæA]", x))
        if x.endswith("e") and n > 1 and i + 1 < len(words) and re.match(r"[aeiouyhàâéèêëîïôœ]", clean(words[i + 1])):
            n -= 1
            if elided is not None:
                elided.add(i)
        out.append(max(n, 1))
    return out


def words_of(line):
    return [w for part in line.split() for w in re.findall(r"[^\s—–]+(?:[—–]+)?", part) if re.search(r"\w", w)]


def counts(line, lang):
    """(words, syllables per word)"""
    ws = words_of(line)
    if lang == "fr":
        return ws, french(ws)
    one = english if lang == "en" else lambda p: by_vowels(p, lang)
    return ws, [sum(one(p) for p in clean(w).split("-") if p) for w in ws]


def options(line):
    ws, ns = counts(line, "en")
    return ws, [FLEX.get(clean(w)) or {n} | {sum(p[-1].isdigit() for p in q) for q in CMU.get(clean(w), [])} for w, n in zip(ws, ns)]


def picks(sets, total):
    """Ways to take one number from each set and reach total; stops at 2, because only a single way is an answer."""
    combos = itertools.islice(itertools.product(*[sorted(s) for s in sets]), 5000)
    return list(itertools.islice((c for c in combos if sum(c) == total), 2))


def split_word(w, n, lang):
    """Cut a word into n sung syllables, or None."""
    if n == 1:
        return [w]
    c = clean(w)
    if len(BREAKS.get(c, [])) == n:
        out, rest = [], w
        lead = max(0, w.lower().replace("’", "'").find(c))
        for k, piece in enumerate(BREAKS[c]):
            size = len(rest) if k == n - 1 else len(piece) + (lead if k == 0 else 0)
            out.append(rest[:size])
            rest = rest[size:]
        return out
    vowels, low = VOWELS[lang], w.lower()
    has = lambda s: any(ch in vowels for ch in s.lower())
    out = []
    for s in HYPHEN[lang].inserted(w, "\u00ad").replace("-", "-\u00ad").split("\u00ad"):
        if not s:
            continue
        if out and not (has(s) and has(out[-1])):
            out[-1] += s
        else:
            out.append(s)
    if len(out) == n:
        return out
    # break between vowel groups instead, keeping consonant pairs that start a syllable together
    nuclei = [m.span() for m in re.finditer(f"[{vowels}]+", low)]
    if lang == "en" and len(nuclei) == n + 1 and re.search(r"e[ds]?\W*$", low):
        nuclei.pop()
    if len(nuclei) < n:
        nuclei = [(i, i + 1) for i, ch in enumerate(low) if ch in vowels]
    if len(nuclei) != n:
        return None
    cuts = [0]
    for (_, end), (nxt, _) in zip(nuclei, nuclei[1:]):
        pair = re.search(r"(?:[bcdfgptv][lr]|ch|ph|th|gn|qu|sch)$", low[end:nxt]) if lang in ("fr", "es", "pt", "de") else None
        cuts.append(end + pair.start() if pair else max(end, nxt - 1))
    return [w[a:b] for a, b in zip(cuts, cuts[1:] + [len(w)])]


# ---------------------------------------------------------------- lyrics and MIDI

def read_sections(song_dir):
    """(verses, choruses); each is a list of (label, lines) without chords."""
    verses, choruses = [], []
    for st in re.split(r"\n\s*\n", (song_dir / "sources/lyrics.chordpro").read_text(encoding="utf8")):
        lines = [re.sub(r"\[[^\]]*\]", "", x).strip() for x in st.split("\n") if x.strip() and not x.strip().startswith("{")]
        if len(lines) < 2:
            continue
        chorus = re.search(r"ref|chor|kar|estribillo|coro|припев|кор", lines[0].lower())
        (choruses if chorus else verses).append((lines[0], [x for x in lines[1:] if x]))
    return verses, choruses


def read_midi(path):
    """Notes per track as [start, length, pitch] in quarter notes, and the stated meters and keys."""
    m = mido.MidiFile(path, clip=True)
    parts, meters, keys = [], set(), set()
    for track in m.tracks:
        now, sounding, notes = 0, collections.defaultdict(list), []
        for x in track:
            now += x.time
            if x.type == "note_on" and x.velocity > 0:
                sounding[x.channel, x.note].append(now)
            elif x.type in ("note_on", "note_off") and sounding[x.channel, x.note]:
                start = sounding[x.channel, x.note].pop(0)
                notes.append([start / m.ticks_per_beat, (now - start) / m.ticks_per_beat, x.note])
            elif x.type == "time_signature":
                if x.numerator:
                    meters.add((x.numerator, x.denominator))
            elif x.type == "key_signature":
                keys.add(x.key)
        if notes:
            parts.append(sorted(notes))
    return parts, meters, keys


def top_line(notes):
    """The melody: the top note at each moment, without a lower voice moving under a held note."""
    top = {}
    for s, d, p in notes:
        k = round(s * 48) / 48
        if k not in top or p > top[k][2]:
            top[k] = [k, d, p]
    out = []
    for k in sorted(top):
        x = top[k]
        if out and x[0] < out[-1][0] + out[-1][1] - .03:
            if x[2] < out[-1][2]:
                continue
            out[-1][1] = x[0] - out[-1][0]
        out.append(x)
    return out


def mean_pitch(notes):
    return sum(x[2] for x in notes) / len(notes)


def unclip(mel):
    """The MIDI program releases notes early. Give each its written length back; a longer gap is a rest."""
    for a, b in zip(mel, mel[1:]):
        gap = b[0] - a[0]
        if gap - a[1] <= .25:
            a[1] = gap
        else:
            a[1] = min(gap, math.ceil(a[1] * 2 - 1e-6) / 2)
    return mel


# ---------------------------------------------------------------- check 1: words

def place_words(verses, choruses, mel, lang):
    """Returns (failed checks, placement). placement: sung lines of (words, counts), verse 1's pattern, line ends."""
    if not verses:
        return ["no verse"], None
    first = verses[0][1]
    lines = first + (choruses[0][1] if choruses else [])
    settled = settle_english(first, lines, verses, len(mel)) if lang == "en" else {}
    count = lambda x: settled.get(x) or counts(x, lang)
    sung = [count(x) for x in lines]
    pattern = [sum(c) for _, c in sung[:len(first)]]
    same = [v for v in verses[1:] if [sum(count(x)[1]) for x in v[1]] == pattern]
    failed = []
    if sum(sum(c) for _, c in sung) != len(mel):
        failed.append("count")
    if not same:
        failed.append("verse2")
    ends, i = [], 0
    if "count" not in failed:
        median, ok = statistics.median(x[1] for x in mel), True
        for _, c in sung:
            line = mel[i:i + sum(c)]
            i += len(line)
            ends.append(i - 1)
            held = max(line[-1][1], mel[i][0] - line[-1][0]) if i < len(mel) else line[-1][1]
            ok &= held >= median and held >= statistics.mean(x[1] for x in line) - 1e-6
        if not ok:
            failed.append("lineend")
    return failed, dict(sung=sung, pattern=pattern, ends=ends, count=count, same=same)


def settle_english(first, lines, verses, n_notes):
    """Words like "heaven" are sung as one or two syllables. Keep a reading only if it is the only one that
    agrees with the other verses and the note count."""
    sums = lambda line: {sum(c) for c in itertools.islice(itertools.product(*options(line)[1]), 5000)}
    sets = [sums(x) for x in lines]
    others = [[sums(x) for x in v[1]] for v in verses[1:] if len(v[1]) == len(first)]
    for i in range(len(first) if others else 0):
        every = sets[i].intersection(*[o[i] for o in others])
        sets[i] = every or sets[i] & others[0][i] or sets[i]
    totals = picks(sets, n_notes)
    if len(totals) != 1:
        return {}
    settled = {}
    for line, total in zip(lines, totals[0]):
        ws, opts = options(line)
        found = picks(opts, total)
        if len(found) != 1:
            return {}
        settled[line] = (ws, list(found[0]))
    for v in verses[1:]:
        for line, total in zip(v[1], totals[0]):
            ws, opts = options(line)
            found = picks(opts, total)
            if len(found) == 1:
                settled.setdefault(line, (ws, list(found[0])))
    return settled


# ---------------------------------------------------------------- check 2: bar lines

# Fitted by draft_score_eval.py on the scored hymns; same order as bar_features.
WEIGHTS = [0.969, 1.868, 1.324, 0.899, 1.391, 1.381, 0.389, 0.251, 0.472, -0.001, -1.693, 0.401]
SURE = .8


def bar_features(mel, parts, bar, num, ends):
    """Every possible pickup length (eighth-note steps) with what its bar lines would land on."""
    beat = bar / num if num in (2, 3, 4) or num % 3 else bar / (num / 3)
    compound = num in (4, 6, 12)
    total = max(s + d for s, d, _ in mel)
    tick = lambda x: round(x * 48)
    length = {tick(s): max(d, 1 / 16) for s, d, _ in mel}
    onsets = {tick(s) for p in parts for s, _, _ in p}
    low = {}
    for s, _, p in min(parts, key=mean_pitch):
        low[tick(s)] = min(p, low.get(tick(s), 999))
    beats = sorted(low)
    moves = {b for a, b in zip(beats, beats[1:]) if (low[a] - low[b]) % 12}
    mean = statistics.mean(d for _, d, _ in mel)
    last, line_ends = tick(mel[-1][0]), {tick(mel[i][0]) for i in ends or []}
    avg = lambda xs: statistics.mean(list(xs)) if xs else 0
    out = []
    for k in range(math.ceil(bar / .5 - 1e-6)):
        p = k * .5
        downs = [tick(p + i * bar) for i in range(int((total - p) / bar) + 1) if p + i * bar < total - 1e-6]
        downs = [b for b in downs if b > 0] or downs
        if not downs:
            continue
        where = lambda t: ((t / 48 - p) / bar) % 1
        at = lambda t, f: float(abs(where(t) - f) < .01)
        out.append((p, [
            avg([float(b in length) for b in downs]),
            avg([math.log(length.get(b, mean / 2) / mean) for b in downs]),
            avg([float(b in moves) for b in downs]),
            avg([float(b in onsets) for b in downs]),
            at(last, 0), at(last, .5) if compound else 0,
            avg([at(e, 0) for e in line_ends]), avg([at(e, .5) for e in line_ends]) if compound else 0,
            float(p == 0), float(abs(p / beat - round(p / beat)) > .01), p / bar,
            avg([math.log(d / mean) * at(t, 0) for t, d in length.items()]),
        ]))
    return out


def find_pickup(mel, parts, bar, num, ends, weights=None):
    """(pickup length in quarter notes, how sure)"""
    rows = bar_features(mel, parts, bar, num, ends)
    scores = [sum(a * b for a, b in zip(weights or WEIGHTS, f)) for _, f in rows]
    odds = [math.exp(s - max(scores)) for s in scores]
    best = odds.index(max(odds))
    return rows[best][0], odds[best] / sum(odds)


# ---------------------------------------------------------------- notation

MAJOR = "Cb Gb Db Ab Eb Bb F C G D A E B F# C#".split()
MINOR = "Abm Ebm Bbm Fm Cm Gm Dm Am Em Bm F#m C#m G#m D#m A#m".split()
NATURAL = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
ACCIDENTAL = {2: "^^", 1: "^", 0: "=", -1: "_", -2: "__"}
LENGTHS = (16, 14, 12, 8, 7, 6, 4, 3, 2, 1)  # sixteenths one note head can show


class Speller:
    def __init__(self, fifths, tonic, minor):
        order = "FCGDAEB"
        self.key = dict.fromkeys("CDEFGAB", 0)
        for letter in order[:fifths] if fifths > 0 else order[::-1][:-fifths]:
            self.key[letter] = 1 if fifths > 0 else -1
        self.flats, self.leading = fifths < 0, (tonic - 1) % 12 if minor else None

    def plain(self, pc):
        for L, n in NATURAL.items():
            if (n + self.key[L]) % 12 == pc:
                return L, self.key[L]
        for L, n in NATURAL.items():
            if n == pc:
                return L, 0
        step = -1 if self.flats else 1
        return next((L, step) for L, n in NATURAL.items() if (n + step) % 12 == pc)

    def spell(self, pitch, following):
        """A chromatic note a half step under the next note, or the leading tone of a minor key, leans upward."""
        pc = pitch % 12
        L, acc = self.plain(pc)
        if acc != self.key[L] or (L, acc) not in self.key.items():
            up = pitch + 1 if following == pitch + 1 or pc == self.leading else None
            if up is not None:
                above = self.plain(up % 12)[0]
                L = "CDEFGAB"["CDEFGAB".index(above) - 1]
                acc = (pitch - NATURAL[L] + 6) % 12 - 6
        return L, acc


def syllables(lines, lang):
    """One w: token per note for a list of (words, counts), or None when a word cannot be split."""
    out, carry = [], ""
    for ws, cs in lines:
        elided = set()
        if lang == "fr":
            french(ws, elided)
        for i, (w, n) in enumerate(zip(ws, cs)):
            if n == 0:  # Russian в, с, к are sung with the next word
                carry += w + "~"
                continue
            pieces = split_word(w, n + (i in elided), lang)
            if not pieces:
                return None
            pieces[0] = carry + pieces[0]
            carry = ""
            tokens = [p.rstrip("-") + "-" for p in pieces[:-1]] + pieces[-1:]
            if i in elided:
                carry = tokens.pop() + "~"
            out += tokens
    return out


def write_abc(song, mel, pickup, num, den, key, speller, verses, choruses, placed, lang):
    """ABC text, or None. Verse 1 and every verse with its pattern go under the notes; the rest print below.
    Without a placement, all the words print below."""
    under, below = [], [] if placed else verses[:1] + choruses[:1] + verses[1:]
    for i, v in enumerate(verses if placed else []):
        if i == 0:
            toks = syllables(placed["sung"], lang)
            if toks is None:
                return None
        else:
            toks = syllables([placed["count"](x) for x in v[1]], lang) if v in placed["same"] else None
        if toks is None:
            below.append(v)
        else:
            toks[0] = f"{i + 1}.~{toks[0]}"
            under.append(toks)
    assert not placed or len(under[0]) == len(mel)

    bar, lead = round(num * 16 / den), round(pickup * 4)
    beam = 3 * 16 // den if num in (6, 9, 12) else 16 // den
    out, row, sung, altered, now, bars = [], "", [[] for _ in under], {}, 0, 0

    def flush():
        nonlocal row, bars
        if row.strip():
            out.append(row.strip())
        for w in sung:
            while w and w[-1] == "*":
                w.pop()
            if w:
                out.append("w: " + " ".join(w))
            w.clear()
        row, bars = "", 0

    def put(size, pitch=None, following=None, words=()):
        nonlocal row, now, bars
        first = True
        while size:
            room = bar - (now - lead) % bar
            n = next(x for x in LENGTHS if x <= min(size, room))
            size -= n
            if pitch is None:
                row += "z"
            else:
                L, acc = speller.spell(pitch, following)
                octave = (pitch - acc - NATURAL[L]) // 12 - 1
                if altered.get((L, octave), speller.key[L]) != acc:
                    row += ACCIDENTAL[acc]
                    altered[L, octave] = acc
                row += L.lower() + "'" * (octave - 5) if octave >= 5 else L + "," * (4 - octave)
                for w, token in zip(sung, words):
                    w.append(token if first and token else "*")
            row += (str(n) if n > 1 else "") + ("-" if size and pitch is not None else "")
            first = False
            now += n
            into = (now - lead) % bar
            if into == 0:
                altered.clear()
                bars += 1
                row += " | "
                if bars == 4:
                    flush()
            elif n >= 4 or size or into % beam == 0:
                row += " "

    for i, (start, size, pitch) in enumerate(mel):
        start, size = round(start * 4), round(size * 4)
        if start > now:
            put(start - now)
        following = next((x[2] for x in mel[i + 1:] if x[2] != pitch), None)
        put(size, pitch, following, [t[i] if i < len(t) else None for t in under])
    flush()
    end = max(i for i, x in enumerate(out) if not x.startswith("w:"))
    out[end] = out[end].rstrip(" |") + " |]"

    head = ["X: 1", f"T: {song['title']}", f"T: {SUBTITLE}", f"C: {song['writer']}", "S: tune.mid, The Cyber Hymnal (hymntime.com)",
            "% Melody from the MIDI file. " + ("Word placement and bar" if placed else "Bar") + " lines worked out by tools/draft_score.py.",
            f"M: {num}/{den}", "L: 1/16"]
    if song.get("bpm"):
        head.append(f"Q: 1/4={song['bpm']}")
    head.append(f"K: {key}")
    tail = [f"W: {x}".rstrip() for label, lines in below for x in [label + ":", *lines, ""]]
    while tail and tail[-1] == "W:":
        tail.pop()
    return "\n".join(head + out + tail) + "\n"


# ---------------------------------------------------------------- one song

def load_song(song_dir):
    return json.loads((song_dir / "song.json").read_text(encoding="utf8"))


def parent_dir(song):
    pid = (song.get("parent") or {}).get("id")
    return next(iter(ROOT.glob(f"songs/*/*{pid}")), None) if pid else None


def find_midi(song_dir):
    """The song's own MIDI, else the one a translation inherits."""
    parent = parent_dir(load_song(song_dir))
    return next((p for d in (song_dir, parent) if d and (p := d / "sources/tune.mid").exists()), None)


def draft(song_dir):
    """(abc or None, [failed checks])"""
    song = load_song(song_dir)
    lang, parent = song_dir.parent.name, parent_dir(song)
    rights = dict(song.get("rights") or {})
    if parent and not rights.get("tune"):
        rights["tune"] = load_song(parent)["rights"].get("tune")
    if song["license"] != "PD" or any((rights.get(k) or {}).get("license") != "PD" for k in ("text", "tune")):
        return None, ["not public domain"]
    if "permission" in (rights["text"].get("basis") or ""):
        return None, ["modern translation"]
    if lang not in VOWELS:
        return None, ["language"]
    if song["id"] in HELD:
        return None, ["held back by hand"]
    parts, meters, keys = read_midi(find_midi(song_dir))
    mel = unclip(top_line(max(parts, key=mean_pitch)))
    verses, choruses = read_sections(song_dir)
    failed, placed = place_words(verses, choruses, mel, lang)
    if failed:
        # The words cannot be placed, but the tune may still be safe to print with the verses below it.
        if not verses:
            return None, failed
        sung = sum(sum(counts(x, lang)[1]) for x in verses[0][1] + (choruses[0][1] if choruses else []))
        if not .95 <= len(mel) / sung <= 1.5:
            return None, ["length"]
        placed = None
    if len(meters) != 1:
        return None, ["meter"]
    (num, den), = meters
    bar = 4 * num / den
    pickup, sure = find_pickup(mel, parts, bar, num, placed and placed["ends"])
    if sure < SURE:
        return None, ["barlines"]

    stated = keys.pop() if keys else "C"  # the MIDI program writes no key event for C
    fifths = (MAJOR if stated in MAJOR else MINOR).index(stated) - 7
    bass = min(parts, key=mean_pitch)
    end = max(x[0] for x in bass)
    root, tonic = min(x[2] for x in bass if x[0] == end) % 12, fifths * 7 % 12
    minor = root == (tonic + 9) % 12
    if keys or not (minor or root == tonic):
        return None, ["key"]

    # the MIDI program lets the last note ring on: write it to the end of the last bar, less the pickup
    at = (mel[-1][0] - pickup) % bar
    if at > .01 and not (num in (4, 6, 12) and abs(at - bar / 2) < .01):
        return None, ["ending"]
    left = bar - at - pickup
    mel[-1][1] = left if left > 0 else left + bar
    if any(abs(x * 4 - round(x * 4)) > .01 for s, d, _ in mel for x in (s, d)):
        return None, ["rhythm"]
    abc = write_abc(song, mel, pickup, num, den, (MINOR if minor else MAJOR)[fifths + 7],
                    Speller(fifths, root, minor), verses, choruses, placed, lang)
    return (abc, []) if abc else (None, ["hyphenation"])


def save(song_dir, abc):
    path = song_dir / "sources/tune.abc"
    path.write_text(abc, encoding="utf8", newline="\n")
    mp = song_dir / "sources/manifest.json"
    manifest = json.loads(mp.read_text(encoding="utf8"))
    row = {
        "file": "tune.abc", "url": None, "acquired": None, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "licenseBasis": "worshipcommons", "original": False, "submittedBy": None,
        "note": "Software draft from tune.mid and the lyrics (tools/draft_score.py); not yet checked by a musician",
        "layer": "tune", "obtainedVia": "generated",
    }
    manifest["files"] = sorted([r for r in manifest["files"] if r["file"] != "tune.abc"] + [row], key=lambda r: r["file"])
    mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")


def is_draft(song_dir):
    rows = json.loads((song_dir / "sources/manifest.json").read_text(encoding="utf8"))["files"]
    return any(r["file"] == "tune.abc" and r.get("obtainedVia") == "generated" for r in rows)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folders", nargs="*")
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--out")
    a = ap.parse_args()
    dirs = [pathlib.Path(f) for f in a.folders] or sorted(p.parent for p in ROOT.glob("songs/*/*/song.json"))
    tally = collections.Counter()
    for d in map(pathlib.Path.resolve, dirs):
        src = d / "sources"
        if (src / "score.musicxml").exists() or not find_midi(d):
            continue
        if (src / "tune.abc").exists() and not is_draft(d):
            continue
        parent = parent_dir(load_song(d))
        if parent and (parent / "sources/tune.abc").exists() and not (src / "tune.abc").exists():
            continue  # already shows its parent's score
        if load_song(d)["license"] != "PD":
            continue
        abc, failed = draft(d)
        tally[" + ".join(failed) or "drafted"] += 1
        if abc or a.folders:
            print(f"{d.parent.name}/{d.name}: {'drafted' if abc else 'no draft: ' + ', '.join(failed)}")
        if abc and a.out:
            pathlib.Path(a.out).mkdir(parents=True, exist_ok=True)
            (pathlib.Path(a.out) / f"{d.name}.abc").write_text(abc, encoding="utf8")
        if abc and a.write:
            save(d, abc)
    for k, n in tally.most_common():
        print(f"{n:5}  {k}")


if __name__ == "__main__":
    main()
