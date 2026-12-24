// Repairs the songs whose section headings used to be read as lyrics (issues #38 and #46). Lists by default.
//
//   node tools/relabel-sections.mjs           what would change, nothing written
//   node tools/relabel-sections.mjs --apply   write song.json, sources/ and catalog.json in this checkout
//   node tools/relabel-sections.mjs --sql     the matching UPDATEs for the live commons database, printed only; they
//                                             are kept in relabel-sections.sql, since a repaired checkout prints none
//
// - A heading in another language, or "Part 1", joins the form and stops being the first line. The chart is untouched.
// - A speaker or instrument cue (CUES) becomes a {c: …} comment, which every reader already shows as a heading. These
//   charts repeat a cue over different words, so their form goes: with none, slides follow the chart as written.
// - A harvested chorus whose only words are the word "chorus" ("Chorus" / "Chor") loses that line. Its real words were
//   never harvested; the listing names these songs so someone can add them.
// - A heading timed as if it were sung (sources/timing.json) becomes its stanza's label.
import * as fs from "node:fs";
import * as path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { lyricsPath, readJson, sectionLabelOf, sha256File, songDirs, splitChordpro, writeJson } from "./lib.mjs";
import { isSectionName } from "./section-names.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply"), SQL = process.argv.includes("--sql");

// lines that read as words on their own, so no rule can tell them from lyrics: checked by hand, per song
const CUES = {
  "w1ubZitsjAH": ["Mary", "God"],
  "SWr884Xnlt1": ["Mary sings verse 1", "Elizabeth sings verse 2", "Mary and Elizabeth sing verse 3 together"],
  "ZtntlU_UV6c": ["Bells"]
};
// "Introduction" was already in the shared rule, but these two were published before it was
const STALE = ["kQeiw2b3X5O", "9SfHSBbc2ib"];
const ENGLISH = /^(?:repeat\s+)?(?:verse|chorus|refrain|bridge|coda|tag|intro(?:duction)?|outro|ending|pre-?chorus|interlude|instrumental|turnaround)\b/i;

const plain = line => line.replace(/\[[^\]]*\]/g, "").trim();
const log = (...a) => (SQL ? console.error : console.log)(...a);
const quote = s => s === null ? "NULL" : `'${s.replace(/\\/g, "\\\\").replace(/'/g, "''").replace(/\n/g, "\\n")}'`;

// as the Api drafts them (SongPackageHelper.draftForm, firstLine): one section per labelled stanza
function draft(body) {
  const labels = body.split(/\n\s*\n/).map(st => st.split("\n").find(l => l.trim() && (!l.startsWith("{") || sectionLabelOf(l)))).map(l => l && sectionLabelOf(l)).filter(Boolean).map(l => l.slice(0, 40));
  return { status: "draft", sections: labels.map((label, i) => ({ label, lyric: i + 1 })), defaultOrder: labels };
}
const firstLine = body => body.split("\n").filter(l => !l.trim().startsWith("{") && !sectionLabelOf(l)).map(l => plain(l).replace(/\s+/g, " ")).find(Boolean);

function relabelTiming(timing, isHeading) {
  let changed = false;
  const stanzas = [];
  for (const s of timing.stanzas) {
    const text = line => line.map(w => w.text).join(" ").trim();
    const heading = s.lines.length && isHeading(text(s.lines[0])) ? text(s.lines[0]) : null;
    const lines = s.lines.filter(l => !isHeading(text(l)));
    if (lines.length === s.lines.length) { stanzas.push(s); continue; }
    changed = true;
    if (lines.length) stanzas.push({ ...s, label: heading ?? s.label, lines });
  }
  return changed ? { ...timing, stanzas } : null;
}

const catalogFile = path.join(ROOT, "catalog.json");
const catalog = readJson(catalogFile);
let count = 0;
for (const { langDir, folder, dir } of songDirs(ROOT)) {
  const song = readJson(path.join(dir, "song.json"));
  const file = lyricsPath(dir);
  const text = fs.readFileSync(file, "utf8");
  const { body } = splitChordpro(text);
  const cues = CUES[song.id] ?? [];
  const placeholders = [];
  const fixed = [];
  let missed = STALE.includes(song.id);
  for (const line of body.split("\n")) {
    const words = plain(line), prev = fixed.at(-1);
    const next = body.split("\n")[fixed.length + placeholders.length + 1];
    if (cues.includes(words)) { fixed.push(`{c: ${words}}`); continue; }
    if (!song.submittedBy && prev === "Chorus" && isSectionName(words) && !next?.trim()) { placeholders.push(words); continue; }
    if (isSectionName(words) && !ENGLISH.test(words) && !line.trim().startsWith("(")) missed = true;
    fixed.push(line);
  }
  if (!cues.length && !placeholders.length && !missed) continue;
  const newBody = fixed.join("\n");
  const form = cues.length ? null : draft(newBody);
  const formChanged = !placeholders.length && song.form?.status !== "approved" && JSON.stringify(form) !== JSON.stringify(song.form ?? null);
  const timingFile = path.join(dir, "sources", "timing.json");
  const timing = !placeholders.length && fs.existsSync(timingFile) ? relabelTiming(readJson(timingFile), t => cues.includes(t) || isSectionName(t)) : null;
  if (newBody === body && !formChanged && !timing) continue;
  count++;

  log(`\nsongs/${langDir}/${folder}  (${song.title})`);
  if (cues.length) log(`  cues to {c: …}: ${cues.join(" / ")}`);
  if (placeholders.length) log(`  chorus words missing, "${placeholders.join('", "')}" removed`);
  if (!placeholders.length) log(`  first line: ${firstLine(newBody)}`);
  if (formChanged) log(`  form: ${(song.form?.defaultOrder ?? []).join(", ") || "none"}\n     →  ${form?.defaultOrder.join(", ") ?? "none, as written"}`);
  if (timing) log("  timing.json: headings no longer timed as sung lines");

  if (SQL) {
    const set = [];
    if (newBody !== body) set.push(`chordPro = ${quote(newBody)}`);
    if (!placeholders.length) set.push(`firstLine = ${quote(firstLine(newBody).slice(0, 255))}`, `form = ${quote(form && JSON.stringify(form))}`);
    // touches a row only while its chart is still the one this checkout holds
    console.log(`UPDATE songs SET ${set.join(", ")} WHERE assetId = ${quote(song.id)} AND MD5(chordPro) = '${createHash("md5").update(body).digest("hex")}';`);
  }
  if (!APPLY) continue;
  if (formChanged) writeJson(path.join(dir, "song.json"), { ...song, form: form ?? undefined });
  if (timing) fs.writeFileSync(timingFile, JSON.stringify(timing) + "\n"); // one line, as align-vocal-timings.py writes it
  if (newBody !== body) {
    fs.writeFileSync(file, text.replace(body, () => newBody));
    const row = catalog.rows.find(r => r.id === song.id);
    if (row) row.chordPro = newBody;
  }
  const manifestFile = path.join(dir, "sources", "manifest.json");
  const manifest = readJson(manifestFile);
  for (const row of manifest.files) if (["lyrics.chordpro", "timing.json"].includes(row.file)) row.sha256 = sha256File(path.join(dir, "sources", row.file));
  writeJson(manifestFile, manifest);
}
if (APPLY) writeJson(catalogFile, catalog);
log(`\n${count} songs ${APPLY ? "repaired" : "to repair"}`);
