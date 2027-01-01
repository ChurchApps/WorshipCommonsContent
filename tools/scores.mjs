// Doctrine and singability scores for the library. The site does not show them yet.
//
//   node tools/scores.mjs export <songs.jsonl>                  the words of every song that needs a (new) doctrine reading
//   node tools/scores.mjs import <songs.jsonl> <results.jsonl>  writes sources/doctrine.json from doctrinal-fidelity results
//   node tools/scores.mjs show <song folder>                    one song's scores, with the reason for each
//   node tools/scores.mjs key                                   rebuilds doctrine-key.json after a change in tools/doctrine/
//   node tools/scores.mjs push [--dry]                          loads every score into the API's database
//
// sources/doctrine.json    what a model found in the words, with quotes. It knows no denomination. Costs money to redo.
// sources/singability.json how easy the written melody is to sing. Only songs with a melody in tune.abc or score.musicxml.
// tools/doctrine/          each denomination's position on every claim. Agreement is arithmetic on a reading and these
//                          tables, so changing a position needs `key` and `push`, never a new reading.
//
// A song whose words or melody changed since it was scored is left out of `push` until it is scored again.
// Env for push: COMMONS_TOKEN (server-admin JWT), COMMONS_API (default https://api.churchapps.org/commons).
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { addSourceRow, idFromFolder, lyricsPath, parentOf, readJson, readSongRaw, sectionLabelOf, sha256File, songDirs, splitChordpro, stripChords, writeJson } from "./lib.mjs";
import { scoreChurch, substance, verify } from "./doctrine/engine.mjs";
import { TOPIC, TOPICS } from "./doctrine/topics.mjs";
import { baseStance, basisFor, CHURCHES, DEFAULT_CHURCHES } from "./doctrine/churches.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const KEY_FILE = path.join(ROOT, "doctrine-key.json");
const SONGS_PER_CALL = 50; // the API takes 500 rows a call and replaces whole songs, so a song's rows stay together

const readLines = file => fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
const readIf = file => (fs.existsSync(file) ? readJson(file) : null);

/** The sung words only. Chords sit inside words ("re[D]lieved"), so a reader given the raw chart could not quote it. */
export function songText(chordpro) {
  return splitChordpro(chordpro.replace(/\r\n/g, "\n")).body.split("\n")
    .filter(l => !sectionLabelOf(l) && !/^\s*[{#]/.test(l)).map(stripChords).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** A chord or heading fix does not ask for a new reading; a changed word does. */
export const textHash = text => crypto.createHash("sha256").update(text.normalize("NFC")).digest("hex").slice(0, 32);

/** The file the melody was scored from: a translation sings its parent's tune. */
export function melodyFile(root, dir) {
  const parent = parentOf(root, readSongRaw(dir));
  return [path.join(dir, "sources", "tune.abc"), parent && path.join(parent.dir, "sources", "tune.abc"), path.join(dir, "sources", "score.musicxml")]
    .find(f => f && fs.existsSync(f)) ?? null;
}

/** One song as the commands see it: what is stored, and whether it still describes the song. */
export function loadSong(root, dir) {
  const text = songText(fs.readFileSync(lyricsPath(dir), "utf8")), hash = textHash(text);
  const doctrine = readIf(path.join(dir, "sources", "doctrine.json")), singability = readIf(path.join(dir, "sources", "singability.json"));
  const melody = singability && melodyFile(root, dir);
  return {
    dir, id: idFromFolder(path.basename(dir)), text, hash, doctrine, singability,
    doctrineFresh: !!doctrine && doctrine.textHash === hash,
    singabilityFresh: !!melody && sha256File(melody) === singability.melodySha256
  };
}
const loadAll = () => [...songDirs(ROOT)].map(({ dir }) => loadSong(ROOT, dir));

/** A doctrinal-fidelity record, cut down to what the model found. */
export function toStored(rec, hash) {
  return {
    version: 1, textHash: hash, model: rec.model, runs: rec.runs, readAt: rec.read_at, summary: rec.summary, warnings: rec.warnings,
    claims: rec.evidence.map(e => ({ claim: `${e.doctrine}/${e.position}`, stance: e.stance, voice: e.voice, directness: e.directness, confidence: e.confidence, quotes: e.quotes.map(q => q.text), why: e.why, otherReading: e.other_reading })),
    gaps: rec.gaps, unlisted: rec.unlisted
  };
}

/** How well the song fits this denomination, whatever its substance. Null when there is nothing to compare. */
export function agreement({ fidelity, cap, substance: sub }) {
  if (fidelity === null || sub.percent === 0) return null;
  if (cap === 40) return Math.min(40, Math.round(fidelity / 2)); // breaks with what every denomination shares
  return cap === null ? fidelity : Math.min(cap, fidelity);
}

export function scoreDoctrine(song) {
  const reading = verify(song.text, { ...song.doctrine, claims: song.doctrine.claims.map(({ otherReading, ...c }) => ({ ...c, other_reading: otherReading })) });
  const results = Object.fromEntries(DEFAULT_CHURCHES.map(k => [k, scoreChurch(reading, k, "song")]));
  return { substance: substance(reading, "song").percent, results };
}

export function doctrineRows(song) {
  const { substance: sub, results } = scoreDoctrine(song);
  return Object.entries(results).map(([denominationKey, r]) => ({ songId: song.id, denominationKey, agreement: agreement(r), substance: sub }));
}

export const singabilityRow = song => ({ songId: song.id, score: song.singability.score, lowReliability: song.singability.reliability === "low" });

const claimLabel = c => TOPIC[c.topic].positions.find(x => x.id === c.position).label;
function explain(r, key) {
  const list = pick => r.topics.flatMap(t => t.claims.filter(pick).map(c => `${t.name} (${c.stance === "denies" ? "denies: " : ""}${claimLabel(c)})`)).join(", ");
  const against = c => c.value !== null && c.value < 0, unsure = c => c.confidence === "low" || c.directness === "hinted";
  const no = list(c => against(c) && !unsure(c)), maybe = list(c => against(c) && unsure(c)), open = list(c => c.value !== null && c.value >= 0 && c.value < 1);
  return [
    r.cap === 40 && "Halved and held to 40 or less for contradicting what every church shares.",
    r.cap === 70 && "Held to 70 or less for contradicting a major doctrine.",
    no && `Conflicts on ${no}.`,
    maybe && `May conflict on ${maybe}.`,
    open && `${key === "core" ? "Historic churches differ on" : "Allows but does not officially teach"} ${open}.`
  ].filter(Boolean).join(" ") || "Agrees with everything the song teaches.";
}

/** Names, meanings and every denomination's position: the same for every song, so published once. */
export function doctrineKey() {
  const keys = DEFAULT_CHURCHES;
  return {
    version: 1,
    denominations: Object.fromEntries(keys.map(k => [k, CHURCHES.find(c => c.id === k).name])),
    doctrines: Object.fromEntries(TOPICS.map(t => [t.id, {
      name: t.name, group: t.group, tier: t.tier,
      claims: Object.fromEntries(t.positions.map(x => {
        const by = v => keys.filter(k => baseStance(k, t.id, x.id) === v);
        return [x.id, { label: x.label, meaning: x.meaning, holds: by("holds"), allows: by("allows"), rejects: by("rejects"), inferred: keys.filter(k => basisFor(k, t.id, x.id) === "inferred") }];
      }))
    }]))
  };
}

const commands = {
  export(out) {
    const songs = loadAll(), todo = songs.filter(s => s.text && !s.doctrineFresh);
    fs.writeFileSync(out, todo.map(s => JSON.stringify({ id: s.id, title: readSongRaw(s.dir).title, type: "song", text: s.text, hash: s.hash }) + "\n").join(""));
    console.log(`${todo.length} of ${songs.length} songs need a reading`);
  },

  import(sentFile, resultsFile) {
    const sent = new Map(readLines(sentFile).map(s => [s.id, s.hash])), songs = new Map(loadAll().map(s => [s.id, s]));
    let wrote = 0, skipped = 0;
    for (const rec of readLines(resultsFile)) {
      const s = songs.get(rec.id);
      // the words may have changed while the reading ran: keep only a reading of the words that are there now
      if (!s || sent.get(rec.id) !== s.hash) { skipped++; continue; }
      writeJson(path.join(s.dir, "sources", "doctrine.json"), toStored(rec, s.hash));
      addSourceRow(s.dir, "doctrine.json");
      wrote++;
    }
    console.log(`${wrote} readings written, ${skipped} skipped (song gone or words changed)`);
  },

  show(folder) {
    const s = loadSong(ROOT, path.resolve(folder));
    if (s.doctrine && s.doctrineFresh) {
      const { substance: sub, results } = scoreDoctrine(s);
      console.log(`${s.doctrine.summary}\nsubstance ${sub}`);
      for (const [k, r] of Object.entries(results)) console.log(`${k.padEnd(5)}${String(agreement(r) ?? "-").padStart(4)}  ${explain(r, k)}`);
    } else console.log(s.doctrine ? "doctrine: the words changed since this was read" : "doctrine: not read");
    if (!s.singability) console.log("singability: not scored (no written melody the scorer could use)");
    else if (!s.singabilityFresh) console.log("singability: the melody changed since this was scored");
    else console.log(`singability ${s.singability.score} ${s.singability.label}${s.singability.hardestPart ? `, hardest part: ${s.singability.hardestPart}` : ""}${s.singability.reliability === "low" ? ` (low reliability: ${s.singability.reliabilityNote})` : ""}`);
  },

  key() { writeJson(KEY_FILE, doctrineKey()); console.log("doctrine-key.json written"); },

  async push(flag) {
    const songs = loadAll(), read = songs.filter(s => s.doctrineFresh), sung = songs.filter(s => s.singabilityFresh);
    const stale = songs.filter(s => (s.doctrine && !s.doctrineFresh) || (s.singability && !s.singabilityFresh));
    console.log(`${read.length} songs with doctrine scores, ${sung.length} with singability; ${stale.length} changed since they were scored`);
    if (flag === "--dry") return;
    const api = (process.env.COMMONS_API || "https://api.churchapps.org/commons").replace(/\/$/, ""), token = process.env.COMMONS_TOKEN;
    if (!token) throw new Error("set COMMONS_TOKEN to a server-admin token");
    const batches = [];
    for (let i = 0; i < read.length; i += SONGS_PER_CALL) batches.push({ doctrine: read.slice(i, i + SONGS_PER_CALL).flatMap(doctrineRows) });
    for (let i = 0; i < sung.length; i += 500) batches.push({ singability: sung.slice(i, i + 500).map(singabilityRow) });
    const skipped = new Set();
    for (const body of batches) {
      const res = await fetch(`${api}/admin/song-scores`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(`song-scores ${res.status}: ${await res.text()}`);
      for (const id of (await res.json()).skipped) skipped.add(id);
    }
    console.log(`loaded${skipped.size ? `; not in the database: ${[...skipped].join(", ")}` : ""}`);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [name, ...args] = process.argv.slice(2), needs = { export: 1, import: 2, show: 1, key: 0, push: 0 }[name];
  if (needs === undefined || args.length < needs) { console.error("Usage: node tools/scores.mjs export <out> | import <sent> <results> | show <folder> | key | push [--dry]"); process.exit(1); }
  try { await commands[name](...args); } catch (e) { console.error(e.message); process.exit(1); }
}
