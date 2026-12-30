// Finish what reviewers approved and rebuild the site's static pages, unattended. For the machine that already runs
// publish-approved.mjs by hand: give this to its scheduler (once a day is plenty).
//
//   node tools/scheduled-publish.mjs [--dry]
//
//   Windows   schtasks /create /tn "WorshipCommons publish" /sc daily /st 03:00 /tr "cmd /c cd /d C:\path\to\WorshipCommonsContent && node tools\scheduled-publish.mjs >> ..\publish.log 2>&1"
//   Linux     0 3 * * *  cd /path/to/WorshipCommonsContent && node tools/scheduled-publish.mjs >> ../publish.log 2>&1
//
// 1. Brings main up to date (fast-forward only) and runs publish-approved.mjs. Only songs a reviewer approved in
//    B1 Admin are ever picked up: approving is what writes them to the bucket.
// 2. Nothing approved, and no deploy left over from a run that stopped: stops. Otherwise pushes the commit publish-approved made.
// 3. Waits for the API to register the new files (its 30-minute timer; no wait when COMMONS_TOKEN is set).
// 4. Runs the site's Deploy Prod workflow again on the code that is already live, so the new songs get their static
//    pages and sitemap entries. If that branch has moved on, it leaves the deploy to a person: a schedule never
//    ships code nobody released.
//
// Needs what publish-approved.mjs needs, `git push` rights to main here, and `gh` signed in with Actions write access
// to the site repo. Any failure stops the run with a non-zero exit; the next run carries on from there.
import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_REPO = process.env.WC_SITE_REPO || "ChurchApps/WorshipCommons";
const REGISTER_MINUTES = 35;
// Present from just before the push until the deploy is started or left to a person. Not tracked by git.
const PENDING = path.join(ROOT, "tools", ".cache", "scheduled-publish.pending");

const pendingFile = {
  has: () => fs.existsSync(PENDING),
  set: () => { fs.mkdirSync(path.dirname(PENDING), { recursive: true }); fs.writeFileSync(PENDING, ""); },
  clear: () => fs.rmSync(PENDING, { force: true })
};

function sh(cmd, args, { show = false } = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", show ? "inherit" : "pipe", "inherit"] });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed (${r.status ?? r.error?.message})`);
  return (r.stdout || "").trim();
}

/** What to redeploy: the ref of the last good deploy, or why not. */
export function deployRef(lastRun, refSha) {
  if (!lastRun?.headBranch) return { skip: "no earlier successful deploy to repeat" };
  if (lastRun.headSha !== refSha) return { skip: `${lastRun.headBranch} has changed since it was deployed` };
  return { ref: lastRun.headBranch };
}

export async function publish({ run = sh, dry = false, token = process.env.COMMONS_TOKEN, wait = (ms) => new Promise(r => setTimeout(r, ms)), log = console.log, pending = pendingFile } = {}) {
  if (run("git", ["branch", "--show-current"]) !== "main") throw new Error("check out main first");
  if (dry) return run("node", ["tools/publish-approved.mjs", "--dry"], { show: true });
  run("git", ["pull", "--ff-only", "origin", "main"]);
  run("node", ["tools/publish-approved.mjs"], { show: true });
  // compared with origin, not with the start of this run: a commit an earlier run could not push goes out now
  const unpushed = run("git", ["rev-list", "--count", "origin/main..HEAD"]) !== "0";
  if (!unpushed && !pending.has()) return log("nothing approved since the last run");
  // set before the push: a run that stops after it leaves nothing to push, and the next run must still deploy
  pending.set();
  if (unpushed) run("git", ["push", "origin", "main"]);

  if (!token) {
    log(`waiting ${REGISTER_MINUTES} minutes for the API to register the new files`);
    await wait(REGISTER_MINUTES * 60000);
  }
  const [last] = JSON.parse(run("gh", ["run", "list", "--repo", SITE_REPO, "--workflow", "deploy-prod.yml", "--status", "success", "--limit", "1", "--json", "headBranch,headSha"]));
  const sha = last?.headBranch ? run("gh", ["api", `repos/${SITE_REPO}/commits/${encodeURIComponent(last.headBranch)}`, "--jq", ".sha"]) : "";
  const { ref, skip } = deployRef(last, sha);
  if (skip) {
    log(`songs are published; site not redeployed: ${skip}. Run Deploy Prod in ${SITE_REPO} to add their static pages`);
    return pending.clear();
  }
  run("gh", ["workflow", "run", "deploy-prod.yml", "--repo", SITE_REPO, "--ref", ref]);
  pending.clear();
  log(`songs are published; Deploy Prod started on ${ref}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  publish({ dry: process.argv.includes("--dry") }).catch(e => { console.error(e.message); process.exit(1); });
}
