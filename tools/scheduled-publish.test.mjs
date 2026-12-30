// node --test tools/scheduled-publish.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { publish } from "./scheduled-publish.mjs";

async function run({ branch = "main", unpushed = "1", liveSha = "aaa", refSha = "aaa", fail, token = "t", left = false } = {}) {
  const calls = [], waits = [];
  const pending = { has: () => left, set: () => { left = true; }, clear: () => { left = false; } };
  const fake = (cmd, args) => {
    const line = [cmd, ...args].join(" ");
    calls.push(line);
    if (fail && line.includes(fail)) throw new Error("failed");
    if (line.includes("--show-current")) return branch;
    if (line.includes("rev-list")) return unpushed;
    if (line.includes("run list")) return JSON.stringify([{ headBranch: "v1", headSha: liveSha }]);
    if (line.includes("gh api")) return refSha;
    return "";
  };
  const error = await publish({ run: fake, token, wait: async ms => { waits.push(ms); }, log: () => {}, pending }).then(() => null, e => e);
  return { calls, waits, error, left, pushed: calls.some(c => c.startsWith("git push")), deployed: calls.find(c => c.includes("workflow run")) };
}

test("approved songs are pushed, then the live code is deployed again", async () => {
  const r = await run();
  assert.ok(r.pushed);
  assert.match(r.deployed, /--ref v1$/);
  assert.deepEqual(r.waits, []);
  assert.equal((await run({ token: "" })).waits.length, 1);
});

test("nothing approved means no push and no deploy", async () => {
  const r = await run({ unpushed: "0" });
  assert.ok(!r.pushed && !r.deployed && !r.error);
});

test("a failed publish, or the wrong branch, stops before anything goes out", async () => {
  for (const r of [await run({ fail: "publish-approved" }), await run({ branch: "work" })]) assert.ok(r.error && !r.pushed && !r.deployed);
});

test("site code nobody released is never deployed by the schedule", async () => {
  const r = await run({ refSha: "bbb" });
  assert.ok(r.pushed && !r.deployed && !r.error);
});

test("a run that stops between the push and the deploy is finished by the next run", async () => {
  for (const fail of ["run list", "gh api", "workflow run"]) {
    const stopped = await run({ fail });
    assert.ok(stopped.pushed && stopped.error && stopped.left);
    const next = await run({ unpushed: "0", left: stopped.left });
    assert.ok(!next.pushed && !next.error && !next.left);
    assert.match(next.deployed, /--ref v1$/);
  }
  assert.equal((await run()).left, false);
  assert.equal((await run({ refSha: "bbb" })).left, false);
});
