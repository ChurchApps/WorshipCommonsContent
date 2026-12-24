"""python tools/harvest/test_section_names.py — section_names.py agrees with section-names.examples.json."""
import json
from pathlib import Path

from section_names import is_section_name, section_kind

EXAMPLES = json.loads((Path(__file__).resolve().parents[2] / "section-names.examples.json").read_text(encoding="utf-8"))
for language, headings in EXAMPLES["headings"].items():
    for line, kind in headings.items():
        assert is_section_name(line) and section_kind(line) == kind, (language, line, section_kind(line))
for language, lines in EXAMPLES["lyrics"].items():
    for line in lines:
        assert not is_section_name(line), (language, line)
print("ok")
