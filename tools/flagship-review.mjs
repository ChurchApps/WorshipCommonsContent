// Read-only inventory. Pipe to a TSV and keep editorial decisions in the review system.
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
const local = new Map(JSON.parse(readFileSync(join(root, "catalog.json"))).rows.map(row => [row.id, row]));
const rows = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) :
  await fetch("https://api.churchapps.org/commons/songs").then(r => {
    if (!r.ok) throw Error(r.statusText);
    return r.json();
  });
const fields = ["hasChords", "hasScore", "hasSlides", "hasDemo", "hasAccompaniment"];
const coverage = s => fields.filter(k => s[k]).length;
const candidates = rows.filter(s => !s.demoted && s.hasChords && s.hasScore && s.hasSlides)
  .sort((a,b) => coverage(b) - coverage(a) || (b.rank || 0) - (a.rank || 0) || a.id.localeCompare(b.id));
const chosen = new Set(candidates.filter(s => s.language === "Spanish").slice(0, 20));
for (const s of candidates) {
  if (chosen.size === 100) break;
  chosen.add(s);
}
if (chosen.size !== 100) throw Error("Too few eligible titles");
function probe(path) {
  if (!path || !existsSync(join(root, path))) return "";
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", join(root, path)], { encoding: "utf8" });
  return Number(result.stdout) > 0 ? Math.round(Number(result.stdout)) : "check";
}
const emit = values => console.log(values.map(v => String(v).replace(/[\r\n\t]/g, " ").replace(/^[=+@-]/, "'$&")).join("\t"));
emit(["Song", "Language", "Writer", "Key", "License", "Chart, score and slides listed", "Demo listed", "Accompaniment listed", "Local audio seconds", "Keys to review", "Listening review", "Song page"]);
for (const s of chosen) {
  const row = local.get(s.id);
  const detail = process.argv[3] ? JSON.parse(readFileSync(join(process.argv[3], s.id + ".json"))) :
    await fetch("https://api.churchapps.org/commons/songs/" + encodeURIComponent(s.id)).then(r => r.json());
  if (detail.id !== s.id || !detail.fileUrls) throw Error("Missing song " + s.id);
  const files = detail.fileUrls;
  const chart = files.chart && files.chartPdf && (files.score || files.abc) && files.slides && /\[[A-G]/.test(detail.chordPro);
  const demo = files.demoAudio || files.master || /\.(mp3|m4a|ogg|wav|flac)$/i.test(files.song);
  const backing = files.accompaniment || files.instrumental;
  const keys = (detail.publishedKeys || []).filter(k => !(detail.listenedKeys || []).includes(k));
  emit([s.title, s.language, s.writer, s.songKey || "", s.license, chart ? "yes" : "check",
    demo ? "yes" : "check", backing ? "yes" : "check", probe(row?.demoAudioUrl), keys.join(", "),
    detail.sundayReady ? "passed" : "pending", "https://worshipcommons.org/songs/" + s.id]);
}
