// The written score, both ways round:
//   sources/tune.abc -> output/composition/score.musicxml, via the vendored abc2xml
//     (tools/vendor/abc2xml.py, Wim Vree, LGPL) — the only converter that keeps Open
//     Hymnal's four voices on a grand staff and every verse under the melody. music21
//     flattens the voices and drops the words, so it is not used.
//   an uploaded MusicXML score -> output/composition/tune.abc, the notation the site
//     engraves, via tools/generate/xml2abc.py. It is written only when it matches the
//     upload note for note.
//
// Conversions are outputs: they rebuild from sources/ on any machine.
// A score we were given or that a person proofread lives in sources/ and wins.
import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readJson, songJsonPath, uploadedScore } from "../lib.mjs";

const ABC2XML = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "vendor", "abc2xml.py");
const XML2ABC = path.join(path.dirname(fileURLToPath(import.meta.url)), "xml2abc.py");
const PYTHON = process.env.PYTHON || "python";

let pythonOk;
export function pythonAvailable() {
  if (pythonOk === undefined) {
    const r = spawnSync(PYTHON, ["--version"], { encoding: "utf8" });
    pythonOk = r.status === 0;
  }
  return pythonOk;
}

// An uploaded MusicXML score, made drawable: output/composition/tune.abc, plus output/composition/score.musicxml
// when the upload is not already a plain sources/score.musicxml (a zipped .mxl, or a file under another name).
// returns "written" | "unchanged" | "none" | "skipped" | "differs" | "failed"
export function sheetFor(dir) {
  const comp = path.join(dir, "output", "composition");
  const abcOut = path.join(comp, "tune.abc");
  const upload = uploadedScore(dir);
  // a tune.abc in sources/ is already the sheet music, and a person's: never draw a second one beside it
  const drawn = upload && !fs.existsSync(path.join(dir, "sources", "tune.abc"));
  if (!drawn) fs.rmSync(abcOut, { force: true });
  if (!upload) return "none";
  if (!pythonAvailable()) return "skipped";

  const isPlain = path.basename(upload) === "score.musicxml";
  const xmlOut = path.join(comp, "score.musicxml");
  if (!drawn && isPlain) return "none";
  fs.mkdirSync(comp, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(comp, ".xml2abc-"));
  try {
    const abcTmp = path.join(tmp, "tune.abc"), xmlTmp = path.join(tmp, "score.musicxml");
    const r = spawnSync(PYTHON, [XML2ABC, upload, readJson(songJsonPath(dir)).title || "", abcTmp, xmlTmp], { encoding: "utf8" });
    let wrote = false;
    // byte-compare before replacing, as below; a conversion that no longer matches takes its old copy with it
    const put = (from, to) => {
      if (!fs.existsSync(from)) { fs.rmSync(to, { force: true }); return; }
      const built = fs.readFileSync(from);
      if (fs.existsSync(to) && fs.readFileSync(to).equals(built)) return;
      fs.writeFileSync(to, built);
      wrote = true;
    };
    if (!isPlain) put(xmlTmp, xmlOut);
    if (drawn) put(abcTmp, abcOut);
    if (r.status === 3) {
      console.warn(`${path.basename(dir)}: no sheet music drawn from ${path.basename(upload)}, the conversion ${(r.stdout || "").trim()}`);
      return "differs";
    }
    if (r.status !== 0) {
      console.error(`xml2abc failed for ${upload}
${(r.stderr || r.stdout || "").trim().slice(-400)}`);
      return "failed";
    }
    return wrote ? "written" : "unchanged";
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// returns "written" | "unchanged" | "source" | "no-abc" | "skipped" | "failed"
export function scoreFor(dir) {
  const source = path.join(dir, "sources", "score.musicxml");
  const out = path.join(dir, "output", "composition", "score.musicxml");
  const abc = path.join(dir, "sources", "tune.abc");

  // Someone gave us (or proofread) the notes: that is the owner, nothing to build.
  if (fs.existsSync(source)) {
    if (fs.existsSync(out)) fs.unlinkSync(out);
    return "source";
  }
  // the same under another name or zipped: sheetFor unpacks it into output/composition/score.musicxml
  if (uploadedScore(dir)) return "source";
  if (!fs.existsSync(abc)) return "no-abc";
  if (!pythonAvailable()) return "skipped";

  const outDir = path.join(dir, "output", "composition");
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(outDir, ".abc2xml-"));
  try {
    const r = spawnSync(PYTHON, [ABC2XML, "-o", tmp, abc], { encoding: "utf8" });
    const xml = fs.readdirSync(tmp).find(f => f.endsWith(".xml"));
    if (r.status !== 0 || !xml) {
      console.error(`abc2xml failed for ${abc}
${(r.stderr || r.stdout || "").trim().slice(-400)}`);
      return "failed";
    }
    // byte-compare before replacing: a churned mtime would rebuild the stems pack
    const built = fs.readFileSync(path.join(tmp, xml));
    if (fs.existsSync(out) && fs.readFileSync(out).equals(built)) return "unchanged";
    fs.writeFileSync(out, built);
    return "written";
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const XML2MIDI = path.join(path.dirname(fileURLToPath(import.meta.url)), "xml2midi.py");

// score.mid: sources/tune.mid when the writer gave us one, else generated from
// whichever score.musicxml owns the notes. Playable in a DAW.
// returns "written" | "unchanged" | "no-score" | "skipped" | "failed"
export function midiFor(dir) {
  const source = path.join(dir, "sources", "score.musicxml");
  const built = path.join(dir, "output", "composition", "score.musicxml");
  const abc = path.join(dir, "sources", "tune.abc");
  const xml = fs.existsSync(source) ? source : fs.existsSync(built) ? built : null;
  const dest = path.join(dir, "output", "composition", "score.mid");
  // Policy: a writer-supplied sources/tune.mid is the MIDI we ship, verbatim.
  // Generated MIDI (score or stem sketch) only fills in when there is none.
  const tune = path.join(dir, "sources", "tune.mid");
  if (fs.existsSync(tune)) {
    if (fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= fs.statSync(tune).mtimeMs
        && fs.readFileSync(dest).equals(fs.readFileSync(tune))) return "unchanged";
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(tune, dest);
    return "written";
  }
  // Stem sketch MIDI is timed to the recording (multi-instrument, intro intact).
  // Flattening it through MusicXML would drop the band and the intro. ABC hymns
  // and a score someone uploaded still go through xml2midi.
  if (!uploadedScore(dir) && !fs.existsSync(abc)) {
    return fs.existsSync(dest) ? "unchanged" : "no-score";
  }
  if (!xml) {
    if (fs.existsSync(dest)) fs.unlinkSync(dest);
    return "no-score";
  }
  if (!pythonAvailable()) return "skipped";
  if (fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= fs.statSync(xml).mtimeMs) return "unchanged";
  const r = spawnSync(PYTHON, [XML2MIDI, xml, dest], { encoding: "utf8" });
  if (r.status !== 0) {
    console.error(`xml2midi failed for ${xml}
${(r.stderr || r.stdout || "").trim().slice(-400)}`);
    return "failed";
  }
  return (r.stdout || "").trim() === "unchanged" ? "unchanged" : "written";
}
