// node --test tools/scores.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { addSourceRow, readJson, writeJson } from "./lib.mjs";
import { agreement, doctrineKey, doctrineRows, loadSong, singabilityRow, songText, textHash } from "./scores.mjs";

const AMAZING = "songs/en/amazing-grace-YxPfAFYWOaG";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("the hash follows the words, not the chords, headings or line endings", () => {
  const a = songText("{title: X}\n\nVerse 1\n[G]Grace re[D]lieved\nmy fears\n"), b = songText("{title: X}\r\n\r\nChorus\r\nGrace re[A]lieved\r\nmy fears\r\n");
  assert.equal(a, "Grace relieved\nmy fears");
  assert.equal(textHash(a), textHash(b));
  assert.notEqual(textHash(a), textHash("Grace relieved\nmy tears"));
});

test("agreement is blank without substance, and a conflict holds it down", () => {
  const r = (fidelity, cap, percent = 80) => agreement({ fidelity, cap, substance: { percent } });
  assert.deepEqual([r(95, null), r(95, 70), r(50, 70), r(95, 40), r(60, 40), r(95, null, 0), r(null, null)], [95, 70, 50, 40, 30, null, null]);
});

test("a stored song gives one row per denomination, every score a whole percent", () => {
  const song = loadSong(root, path.join(root, AMAZING)), rows = doctrineRows(song);
  assert.ok(song.doctrineFresh && song.singabilityFresh);
  assert.deepEqual(rows.map(r => r.denominationKey), Object.keys(doctrineKey().denominations));
  for (const r of rows) assert.ok(r.songId === "YxPfAFYWOaG" && [r.agreement, r.substance].every(n => Number.isInteger(n) && n >= 0 && n <= 100));
  assert.deepEqual(singabilityRow(song), { songId: "YxPfAFYWOaG", score: 77.4, lowReliability: false });
});

test("a changed word makes the reading stale, a changed tune the singability", t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "scores-")), dir = path.join(tmp, AMAZING);
  t.after(() => fs.rmSync(tmp, { recursive: true }));
  fs.cpSync(path.join(root, AMAZING), dir, { recursive: true });
  fs.appendFileSync(path.join(dir, "sources", "lyrics.chordpro"), "\nOne more line\n");
  let s = loadSong(tmp, dir);
  assert.deepEqual([s.doctrineFresh, s.singabilityFresh], [false, true]);
  fs.appendFileSync(path.join(dir, "sources", "tune.abc"), "\n% edited\n");
  s = loadSong(tmp, dir);
  assert.equal(s.singabilityFresh, false);
});

test("a score file gets one manifest row, in name order, and no other row changes", t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "scores-")), src = path.join(tmp, "sources"), rows = ["cover.webp", "tune.mid"].map(file => ({ file, original: true, custom: 1 }));
  t.after(() => fs.rmSync(tmp, { recursive: true }));
  fs.mkdirSync(src);
  writeJson(path.join(src, "manifest.json"), { files: rows });
  fs.writeFileSync(path.join(src, "doctrine.json"), "{}");
  addSourceRow(tmp, "doctrine.json");
  addSourceRow(tmp, "doctrine.json");
  const { files } = readJson(path.join(src, "manifest.json"));
  assert.deepEqual(files.map(r => r.file), ["cover.webp", "doctrine.json", "tune.mid"]);
  assert.deepEqual([files[0], files[2]], rows);
});

test("doctrine-key.json matches tools/doctrine/", () => {
  assert.deepEqual(readJson(path.join(root, "doctrine-key.json")), JSON.parse(JSON.stringify(doctrineKey())));
});
