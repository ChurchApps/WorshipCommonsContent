// Walks the song and writer folders and emits catalog.json — the one-file form of
// the whole library that the WorshipCommons API vendors (config/catalog.json).
// The content bucket mirrors this repo from songs/ and writers/ down, so url
// columns are repo-relative paths; the API reader prefixes its contentRoot.
// Usage: node tools/build-catalog.mjs
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import {
  idFor, splitChordpro, songDirs, readJson, writeJson,
  readSong, readHarvested, lyricsPath, resolveShared, readManifest, parentOf, UPLOADED_SCORES
} from "./lib.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const rows = [];
const writerSlugs = new Set();
let translations = 0;

for (const { langDir, folder, dir } of songDirs(ROOT)) {
  const song = readSong(dir);
  if (!song.id) throw new Error(`${dir}: song.json has no id — stamp one with idFor(title) = ${idFor(song.title)}`);
  const parent = parentOf(ROOT, song);
  if (song.parent?.id && !parent) throw new Error(`${dir}: parent ${song.parent.id} is not in songs/`);
  if (parent) translations++;
  const { body } = splitChordpro(fs.readFileSync(lyricsPath(dir), "utf8"));
  const rootRel = ["songs", langDir, folder].join("/");
  const harvested = readHarvested(dir);
  // own file first, then the parent's for a translation (song.json noInherit opts out per path)
  const shared = (rel, opts) => resolveShared(rootRel, dir, parent, rel, { noInherit: song.noInherit ?? [], ...opts });
  // sources/tune.abc, else the one generate.mjs drew from an uploaded MusicXML score
  const writtenAbc = shared("sources/tune.abc");
  const abc = writtenAbc.path ? writtenAbc : shared("output/composition/tune.abc");
  // tools/draft_score.py drafted it from the MIDI and no musician has checked it yet
  const abcDraft = !!writtenAbc.path && readManifest(path.dirname(path.dirname(writtenAbc.path))).some(r => r.file === "tune.abc" && r.obtainedVia === "generated");
  // Stem sketch is the recording-timed MIDI. ABC hymns keep the harvested tune.mid.
  const sketchMidi = shared("output/composition/score.mid");
  const midi = (!abc.path && sketchMidi.path) ? sketchMidi : shared("sources/tune.mid");
  const art = shared("sources/cover.webp");
  const timing = shared("sources/timing.json", { inherit: false });
  const scoreSource = UPLOADED_SCORES.map(f => shared(`sources/${f}`)).find(f => f.path);
  const scoreBuilt = shared("output/composition/score.musicxml");
  // a MusicXML file uploaded as sheet music is a score, not a PDF the page can show
  const sheetName = /\.pdf$/i.test(song.uploads?.sheetPdf ?? "") ? song.uploads.sheetPdf : "sheetPdf.pdf";
  const sheet = shared(`sources/${sheetName}`, { inherit: false });
  // the recording and everything built from it belong to whoever holds the master (the parent, for a translation)
  const audio = shared("output/audio");
  const video = harvested.video ?? song.video;

  const row = {
    id: song.id,
    title: song.title,
    writer: song.writer,
    year: song.year,
    themes: song.themes,
    songKey: song.key,
    bpm: song.bpm,
    timeSignature: song.timeSignature,
    meter: song.meter ?? null,
    language: song.language,
    scripture: song.scripture,
    scriptureText: song.scriptureText ?? null,
    license: song.license,
    licenseVersion: song.licenseVersion ?? null,
    licenseUrl: song.licenseUrl ?? null,
    ccli: song.ccli ?? harvested.ccli ?? null,
    attribution: song.attribution?.text ?? null,
    // Confidence is computed, never stored. A parent's tune.abc or score.musicxml
    // counts for the translation. The translation's words stay in its own chart.
    // ABC is typeset SATB (Open Hymnal) — same tier as an uploaded MusicXML master.
    // Key off sources/tune.abc, not gitignored output/composition/score.musicxml.
    // MIDI transcription, or a tune.abc drafted from the MIDI, is the sketch that still needs a check.
    confidence: scoreSource || (abc.path && !abcDraft) ? "score"
      : abcDraft || scoreBuilt.path ? "generated-from-midi"
      : /\[[A-G][#b]?/.test(body) ? "chart-only"
      : "lyrics-only",
    churchCount: harvested.churchCount ?? song.churchCount ?? 0,
    hymnalCount: harvested.hymnalCount ?? song.hymnalCount ?? 0,
    chordPro: body,
    parentSongId: parent ? parent.id : null,
    relationLabel: song.relationLabel ?? null,
    status: song.status ?? "approved",
    submittedBy: song.submittedBy ?? null,
    proAnswer: song.proAnswer ?? null,
    certified: song.certified ?? true,
    midiUrl: midi.url,
    midiBytes: midi.bytes,
    lyricsUrl: timing.url,
    abcUrl: abc.url,
    videoUrl: video?.youtube ? `https://www.youtube.com/watch?v=${video.youtube}` : null,
    artUrl: art.url,
    writerPortraitUrl: null,
    writerBio: null
  };

  for (const [field, urlCol, bytesCol] of [
    ["demoAudio", "demoAudioUrl", "demoAudioBytes"],
    ["sheetPdf", "sheetPdfUrl", "sheetPdfBytes"],
    ["stemsZip", "stemsZipUrl", "stemsZipBytes"]
  ]) {
    const name = song.uploads?.[field];
    if (field === "sheetPdf") {
      row[urlCol] = sheet.url;
      row[bytesCol] = sheet.bytes;
      continue;
    }
    // the stems pack is built, not uploaded: whatever pack/build.py left behind (in the parent, for a translation)
    if (field === "stemsZip") {
      const zip = audio.path ? fs.readdirSync(audio.path).find(f => f.endsWith(".zip")) : null;
      row[urlCol] = zip ? `${audio.url}/${zip}` : null;
      row[bytesCol] = zip ? fs.statSync(path.join(audio.path, zip)).size : null;
      // built beside the zip by pack/build.py: 30 s site preview, vocal-free karaoke bed
      const sidecar = suffix => { const f = audio.path ? fs.readdirSync(audio.path).find(x => x.endsWith(suffix)) : null; return f ? `${audio.url}/${f}` : null; };
      row.previewUrl = sidecar("preview.m4a");
      row.instrumentalUrl = sidecar("instrumental.m4a");
      continue;
    }
    const rel = name && fs.existsSync(path.join(dir, "sources", "master", name)) ? `sources/master/${name}`
      : name && fs.existsSync(path.join(dir, "sources", name)) ? `sources/${name}`
      : null;
    row[urlCol] = rel ? `${rootRel}/${rel}` : null;
    row[bytesCol] = rel ? fs.statSync(path.join(dir, rel)).size : null;
  }

  // prebuilt download packs: output/composition.zip (generate.mjs) and output/audio.zip (pack/build.py)
  for (const [col, rel, opts] of [["compositionZip", "output/composition.zip", { inherit: false }], ["audioZip", "output/audio.zip"]]) {
    const f = shared(rel, opts);
    row[`${col}Url`] = f.url;
    row[`${col}Bytes`] = f.bytes;
  }

  // granted-as-is extras (sources/extra/*): every manifest row that still exists on disk
  row.extraUrls = readManifest(dir).filter(r => r.file.startsWith("extra/") && fs.existsSync(path.join(dir, "sources", r.file))).map(r => `${rootRel}/sources/${r.file}`);

  if (song.writerRef) {
    const wdir = path.join(ROOT, "writers", song.writerRef);
    const writer = readJson(path.join(wdir, "writer.json"));
    if (fs.existsSync(path.join(wdir, "portrait.jpg"))) row.writerPortraitUrl = `writers/${writer.slug}/portrait.jpg`;
    row.writerBio = writer.bio;
    writerSlugs.add(writer.slug);
  }
  rows.push(row);
}

const dupes = rows.map(r => r.id).filter((id, i, a) => a.indexOf(id) !== i);
if (dupes.length) throw new Error(`Duplicate song ids: ${[...new Set(dupes)].join(", ")}`);

writeJson(path.join(ROOT, "catalog.json"), { rows });
console.log(`catalog.json: ${rows.length} songs (${translations} translations), ${writerSlugs.size} writer portraits`);
