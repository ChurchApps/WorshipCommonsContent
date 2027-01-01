// node --test tools/generate/score.test.mjs   (needs python 3 on PATH, or PYTHON=)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { scoreFor, sheetFor } from "./score.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LEAD = fs.readFileSync(path.join(HERE, "fixtures", "lead-sheet.musicxml"), "utf8");
const PYTHON = process.env.PYTHON || "python";

function pkg(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wc-score-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "sources"));
  fs.writeFileSync(path.join(dir, "song.json"), JSON.stringify({ title: "My Song" }));
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, "sources", name), body);
  const out = name => path.join(dir, "output", "composition", name);
  return { dir, has: name => fs.existsSync(out(name)), read: name => fs.readFileSync(out(name), "utf8") };
}

function mxl(xml) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "wc-mxl-")), "a.mxl");
  const code = "import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],'w')\nz.writestr('META-INF/container.xml','<container><rootfiles><rootfile full-path=\"s.xml\"/></rootfiles></container>')\nz.writestr('s.xml',sys.stdin.read())\nz.close()";
  assert.equal(spawnSync(PYTHON, ["-c", code, file], { input: xml }).status, 0);
  return fs.readFileSync(file);
}

test("a MusicXML upload becomes sheet music with its own chords, words and repeats", t => {
  const p = pkg(t, { "score.musicxml": LEAD });
  assert.equal(scoreFor(p.dir), "source");
  assert.equal(sheetFor(p.dir), "written");
  assert.equal(sheetFor(p.dir), "unchanged");
  const abc = p.read("tune.abc");
  assert.match(abc, /^T:My Song$/m);
  assert.match(abc, /\[V:1\] D2 \|:"G" G4"Cmaj7" B2"Dsus4\/F" F2 \|1"Em7" \(3E G A B6 :\|2"Csus2\/G" G8-/);
  assert.match(abc, /^w: A-\|maz- ing grace,\|/m);
  assert.match(abc, /^w: Un-\|told ones here\|/m);
  assert.ok(!p.has("score.musicxml"), "sources/score.musicxml is already the plain copy");
});

test("an .mxl, or a score sent through the Sheet music box, is unpacked too", t => {
  for (const files of [{ "score.mxl": mxl(LEAD) }, { "sheetPdf.musicxml": LEAD }]) {
    const p = pkg(t, files);
    scoreFor(p.dir);
    assert.equal(sheetFor(p.dir), "written");
    assert.equal(p.read("score.musicxml"), LEAD);
    assert.ok(p.has("tune.abc"));
  }
});

test("no sheet music when the conversion does not match the upload, and the old one goes", t => {
  const p = pkg(t, { "score.xml": LEAD });
  sheetFor(p.dir);
  assert.ok(p.has("tune.abc"));
  // a quarter tone: the ABC would quietly print the plain note
  fs.writeFileSync(path.join(p.dir, "sources", "score.xml"), LEAD.replace("<step>B</step>", "<step>B</step><alter>-0.5</alter>"));
  assert.equal(sheetFor(p.dir), "differs");
  assert.ok(!p.has("tune.abc"));
  assert.ok(p.has("score.musicxml"), "the upload itself is still served");
});

test("a file that is not MusicXML writes nothing", t => {
  const p = pkg(t, { "score.xml": "<html>not a score" });
  assert.equal(sheetFor(p.dir), "failed");
  assert.ok(!p.has("tune.abc") && !p.has("score.musicxml"));
});

test("a person's tune.abc is the sheet music; the upload does not replace it", t => {
  const p = pkg(t, { "score.musicxml": LEAD, "tune.abc": "X:1\nT:My Song\nK:G\nG4|]\n" });
  assert.equal(sheetFor(p.dir), "none");
  assert.ok(!p.has("tune.abc"));
});
