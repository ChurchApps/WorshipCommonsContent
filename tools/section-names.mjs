// Reads section-names.json: is a line a section heading, and which kind of section does a label name?
// WorshipCommons src/sectionNames.ts and Api commons/helpers/SectionNames.ts carry the same code and the same list;
// harvest/section_names.py is this file for the Python tools.
import * as fs from "node:fs";

const NAMES = JSON.parse(fs.readFileSync(new URL("../section-names.json", import.meta.url), "utf8"));

const KINDS = [...new Set([...Object.keys(NAMES.kinds), ...Object.keys(NAMES.numbered)])];
const kindOf = {};
const numberedKindOf = {};
for (const [kind, names] of Object.entries(NAMES.kinds)) for (const n of names) kindOf[n] ??= kind;
for (const [kind, names] of Object.entries(NAMES.numbered)) for (const n of names) numberedKindOf[n] ??= kind;

const END = "(?![\\p{L}\\p{M}])";
const HAN = /\p{Script=Han}$/u;
// longest first, so "introduction" is not read as "intro"; Chinese runs its words together, every other script needs a word end
const oneOf = words => "(?:" + [...words].sort((a, b) => b.length - a.length).map(w => w + (HAN.test(w) ? "" : END)).join("|") + ")";
const NAME = oneOf([...Object.keys(kindOf), ...Object.keys(numberedKindOf)]);
// each part matches one way only, or a long line of digits would take forever to turn down; [ivx]+ also reads the x of "2x"
const NUMBER = `(?:\\d+(?!\\d)(?:(?:st|nd|rd|th|er|re|e|a|o|ª|º)${END})?|[ivx]+${END}|${oneOf(NAMES.numbers)})`;
const MARK = `(?:第|${oneOf(NAMES.repeats)})`;
const GAP = "[\\s.,:;/&+()×–—-]*";
const HEADING = new RegExp(`^${GAP}(?:(?:${NAME}|${NUMBER}|${MARK})${GAP})+$`, "u");
const ANY_NAME = new RegExp(`(?:^|[^\\p{L}\\p{M}]|\\p{Script=Han})(${NAME})`, "gu");
const HAS_NUMBER = new RegExp(`(?:^|[^\\p{L}\\p{M}]|\\p{Script=Han})${NUMBER}|\\d`, "u");
const fold = text => (text ?? "").normalize("NFC").toLowerCase().trim();

/**
 * The kind of section a label names ("Strophe 2" → "verse", "Pre-Coro" → "pre_chorus"), or null. A label that names
 * two ("Chorus/Verse 2") is the kind section-names.json lists first.
 */
export function sectionKind(label) {
  const text = fold(label);
  const names = [...text.matchAll(ANY_NAME)].map(m => m[1]);
  const found = names.map(n => kindOf[n] ?? (HAS_NUMBER.test(text) ? numberedKindOf[n] : undefined)).filter(Boolean);
  return KINDS.find(k => found.includes(k)) ?? null;
}

/** True when the whole line is a heading: section names, numbers and repeat marks, and nothing else. */
export const isSectionName = line => {
  const text = fold(line);
  return text.length <= 60 && HEADING.test(text) && sectionKind(text) !== null;
};
