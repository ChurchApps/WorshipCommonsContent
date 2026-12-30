"""Reads section-names.json for the Python tools: tools/section-names.mjs in Python, same list and same rule."""
import json
import re
import sys
import unicodedata
from pathlib import Path

NAMES = json.loads((Path(__file__).resolve().parents[2] / "section-names.json").read_text(encoding="utf-8"))

KINDS = list(dict.fromkeys([*NAMES["kinds"], *NAMES["numbered"]]))
KIND_OF: dict[str, str] = {}
NUMBERED_KIND_OF: dict[str, str] = {}
for _kind, _names in NAMES["kinds"].items():
    for _n in _names:
        KIND_OF.setdefault(_n, _kind)
for _kind, _names in NAMES["numbered"].items():
    for _n in _names:
        NUMBERED_KIND_OF.setdefault(_n, _kind)

# re has no \p{L}\p{M}: a letter is [^\W\d_], and the combining marks are listed
_MARKS = "".join(chr(c) for c in range(sys.maxunicode + 1) if unicodedata.category(chr(c))[0] == "M")
_HAN = "\u3400-\u9fff"
_END = rf"(?![^\W\d_]|[{_MARKS}])"
_START = rf"(?:^|(?<=[{_HAN}])|(?<![^\W\d_])(?<![{_MARKS}]))"


def _one_of(words) -> str:
    # longest first; Chinese runs its words together, every other script needs a word end
    return "(?:" + "|".join(re.escape(w) + ("" if re.search(f"[{_HAN}]$", w) else _END) for w in sorted(words, key=len, reverse=True)) + ")"


_NAME = _one_of([*KIND_OF, *NUMBERED_KIND_OF])
_NUMBER = rf"(?:[0-9]+(?![0-9])(?:(?:st|nd|rd|th|er|re|e|a|o|ª|º){_END})?|[ivx]+{_END}|{_one_of(NAMES['numbers'])})"
_MARK = rf"(?:第|{_one_of(NAMES['repeats'])})"
_GAP = r"[\s.,:;/&+()×–—-]*"
_HEADING = re.compile(rf"{_GAP}(?:(?:{_NAME}|{_NUMBER}|{_MARK}){_GAP})+")
_ANY_NAME = re.compile(rf"{_START}({_NAME})")
_HAS_NUMBER = re.compile(rf"{_START}{_NUMBER}|[0-9]")


def _fold(text: str | None) -> str:
    return unicodedata.normalize("NFC", text or "").lower().strip()


def section_kind(label: str | None) -> str | None:
    text = _fold(label)
    found = [KIND_OF.get(n) or (NUMBERED_KIND_OF[n] if _HAS_NUMBER.search(text) else None) for n in _ANY_NAME.findall(text)]
    return next((k for k in KINDS if k in found), None)


def is_section_name(line: str) -> bool:
    text = _fold(line)
    return len(text) <= 60 and _HEADING.fullmatch(text) is not None and section_kind(text) is not None
