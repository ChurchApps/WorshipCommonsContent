#!/usr/bin/env python3
"""An uploaded MusicXML score -> score.musicxml + tune.abc, the notation the site engraves.

  python tools/generate/xml2abc.py <upload.musicxml|.xml|.mxl> <title> <out.abc> [<out.musicxml>]

Nothing is arranged, filled in or guessed: the ABC is the writer's score in another notation. To prove it, the
ABC is converted back (tools/vendor/abc2xml.py) and every note, syllable and chord symbol is compared with the
upload, bar by bar. One difference and no ABC is written: no sheet music is better than wrong sheet music under a
writer's name. The plain MusicXML copy is still written, because that is the upload itself, unpacked.

Prints "written", or "differs: ..." (exit 3) when the ABC did not match the upload.
"""
import importlib.util
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as E
import zipfile
from collections import Counter
from fractions import Fraction
from pathlib import Path

VENDOR = Path(__file__).resolve().parent.parent / "vendor"
MAX_XML = 64 * 1024 * 1024  # an .mxl is a zip: refuse one that unpacks to something absurd
STEPS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
# page geometry of the writer's paper, not notation; the browser page lays itself out
PAGE = re.compile(r"^(%%(scale|pageheight|pagewidth|leftmargin|rightmargin|topmargin|botmargin)\b|I:linebreak\b)")


def read_upload(path: Path) -> bytes:
    if not zipfile.is_zipfile(path):
        return path.read_bytes()
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        root = None
        if "META-INF/container.xml" in names and z.getinfo("META-INF/container.xml").file_size < MAX_XML:
            el = next((e for e in E.fromstring(z.read("META-INF/container.xml")).iter() if e.tag.endswith("rootfile")), None)
            root = el.get("full-path") if el is not None else None
        if root not in names:
            root = next((n for n in names if not n.startswith("META-INF") and n.lower().endswith((".xml", ".musicxml"))), None)
        if not root:
            raise ValueError("the .mxl holds no score")
        if z.getinfo(root).file_size > MAX_XML:
            raise ValueError("the .mxl unpacks to more than 64 MB")
        return z.read(root)


def grid(beats: Fraction) -> Fraction:
    """Sibelius writes a triplet eighth as 85/256 of a beat: snap to the nearest 1/48, where 1/3, 1/4 and 1/16 all land."""
    return Fraction(round(beats * 48), 48)


def num(el, tag, default="0"):
    return Fraction((el.findtext(tag) or default).strip() or default)


def fold(text: str) -> str:
    return re.sub(r"[\W_]+", "", text or "").lower()


def contents(data: bytes):
    """What a reader plays and sings, counted by the bar (and beat) it falls on: notes, syllables with their verse,
    chord symbols, and the roadmap of repeats, endings, key and time signatures."""
    root = E.fromstring(data)
    if root.tag != "score-partwise":
        raise ValueError(f"not a partwise MusicXML score (<{root.tag}>)")
    notes, words, chords, road = Counter(), Counter(), Counter(), set()
    for part in root.findall("part"):
        divisions, transposing, sung = Fraction(1), False, []
        for bar, measure in enumerate(part.findall("measure")):
            at = start = Fraction(0)
            for el in measure:
                if el.tag == "attributes":
                    if el.find("divisions") is not None:
                        divisions = num(el, "divisions", "1")
                    if el.find("time/beats") is not None:
                        road.add((bar, "time", el.findtext("time/beats"), el.findtext("time/beat-type")))
                    if el.find("key/fifths") is not None and el.find("transpose") is None and not transposing:
                        road.add((bar, "key", el.findtext("key/fifths")))
                    transposing = transposing or el.find("transpose") is not None
                elif el.tag == "barline":
                    if el.find("repeat") is not None:
                        road.add((bar, "repeat", el.find("repeat").get("direction")))
                    if el.find("ending") is not None and el.find("ending").get("type") == "start":
                        road.add((bar, "ending", re.sub(r"\s", "", el.find("ending").get("number") or "")))
                elif el.tag == "backup":
                    at -= num(el, "duration") / divisions
                elif el.tag == "forward":
                    at += num(el, "duration") / divisions
                elif el.tag == "harmony":
                    name = lambda t: (el.findtext(f"{t}/{t}-step") or "") + str(int(num(el, f"{t}/{t}-alter")))
                    chords[(bar, name("root"), (el.findtext("kind") or "").strip(), name("bass"))] += 1
                elif el.tag == "note":
                    if el.find("grace") is not None or el.find("cue") is not None:
                        continue
                    length = num(el, "duration") / divisions
                    if el.find("chord") is None:
                        start, at = at, at + length
                    pitch = el.find("pitch")
                    if pitch is not None:
                        midi = 12 * (int(num(pitch, "octave")) + 1) + STEPS[pitch.findtext("step").strip()] + num(pitch, "alter")
                        notes[(bar, grid(start), grid(length), midi)] += 1
                    for lyric in el.findall("lyric"):
                        text = fold("".join(t.text or "" for t in lyric.findall("text")))
                        if text:
                            sung.append((bar, grid(start), lyric.get("number") or "1", text))
        # verse 1 may be numbered 1, 2 or "chorus" by the program that exported it; only the order of the lines counts
        verses = sorted({s[2] for s in sung}, key=lambda n: (not n.isdigit(), int(n) if n.isdigit() else 0, n))
        for bar, beat, number, text in sung:
            words[(bar, beat, verses.index(number), text)] += 1
    return notes, words, chords, Counter(road)


def convert(data: bytes) -> str:
    spec = importlib.util.spec_from_file_location("vendor_xml2abc", VENDOR / "xml2abc.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    # d: one unit length for every voice, so a part can be shown alone; b: four bars to a line
    abc, log = mod.vertaal(data, d=8, b=4)
    if "** " in log or "K:" not in abc:
        raise ValueError(f"xml2abc: {log.strip()[-300:]}")
    return abc


def tidy(abc: str, title: str) -> str:
    """The layout the site's ABC reader expects: the song's title, staves, and every music line tagged [V: n]."""
    out, voice, body, titled = [], "", False, False
    for line in abc.splitlines():
        if PAGE.match(line) or not line.strip():
            continue
        if line.startswith("T:"):
            # the song page knows a score by its title; the file's own may be blank, "Untitled" or a credit line
            if not titled:
                out.append(f"T:{' '.join(title.split())}")
            titled = True
            continue
        if line.startswith("X:") and "\nT:" not in abc:
            out += [line, f"T:{' '.join(title.split())}"]
            continue
        line = re.sub(r"^%%score\b", "%%staves", line)
        decl = re.match(r"^V:\s*(\S+)\s*$", line)
        if decl and body:
            voice = decl[1]
            continue
        # the first bare V: after the key starts the music
        if decl and any(re.match(rf"^V:{re.escape(decl[1])}\s+\S", l) for l in out):
            body, voice = True, decl[1]
            continue
        if body and not re.match(r"^(w:|%)", line):
            line = f"[V:{voice}] {line.replace('$', '').strip()}"
        out.append(line)
    return "\n".join(out) + "\n"


def back_to_xml(abc: str) -> bytes:
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "tune.abc"
        src.write_text(abc, encoding="utf-8")
        r = subprocess.run([sys.executable, str(VENDOR / "abc2xml.py"), "-o", tmp, str(src)], capture_output=True, text=True, encoding="utf-8", errors="replace")
        made = next(Path(tmp).glob("*.xml"), None)
        if made is None:
            raise ValueError(f"abc2xml: {(r.stderr or r.stdout).strip()[-300:]}")
        return made.read_bytes()


def differences(a: bytes, b: bytes):
    out = []
    for kind, x, y in zip(("note", "syllable", "chord symbol", "repeat or signature"), contents(a), contents(b)):
        lost, added = x - y, y - x
        if lost or added:
            bars = sorted({k[0] + 1 for k in (*lost, *added)})
            out.append(f"{sum(lost.values())} {kind}(s) lost, {sum(added.values())} added, bars {', '.join(map(str, bars[:8]))}")
    return out


def main() -> int:
    src, title, abc_out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
    data = read_upload(src)
    E.fromstring(data)  # not XML at all: fail before anything is written
    abc_out.parent.mkdir(parents=True, exist_ok=True)
    if len(sys.argv) > 4:
        Path(sys.argv[4]).write_bytes(data)
    abc = tidy(convert(data), title)
    diff = differences(data, back_to_xml(abc))
    if diff:
        print("differs: " + "; ".join(diff))
        return 3
    abc_out.write_text(abc, encoding="utf-8", newline="\n")
    print("written")
    return 0


if __name__ == "__main__":
    sys.exit(main())
