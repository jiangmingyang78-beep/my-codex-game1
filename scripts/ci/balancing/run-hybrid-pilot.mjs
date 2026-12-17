// Pilot only. One existing worker publishes one immutable ownership map per round.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { readSelection } from "../../plan-browser-matrix.mjs";
import { assign } from "./static-assignment.mjs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const manifest = read("manifest.json");
const { weights } = read(new URL("./static-trial.json", import.meta.url));
const slots = [1, 2, 3, 4, 5, 6];
const slot = Number(process.env.SLOT);
const attempt = process.env.GITHUB_RUN_ATTEMPT;
const ids = (rows) => rows.map((r) => r.id).sort();
const { rows, drill, drillNative } = manifest;
assert(!manifest.full && manifest.eligible && rows.length === 36 && drill.length === 12);
assert.equal(new Set(ids(rows.concat(drill))).size, 48);
const total = rows.reduce((ms, r) => ms + weights[r.file], 0);
const tail = rows.toSorted((a, b) =>
  Math.abs(weights[a.file] - total / 30) - Math.abs(weights[b.file] - total / 30)).slice(0, 3);
const fraction = tail.reduce((ms, r) => ms + weights[r.file], 0) / total;
assert(Math.abs(fraction - 0.1) < 0.015);
const fixed = assign(rows.filter((r) => !tail.includes(r)).map((r) => r.file).sort(),
  weights, slots.map(() => ({ predicted: 1 })), 1)
  .map((b) => b.files.map((file) => rows.find((r) => r.file === file)));
const fallback = "static";
function owners(code) {
  if (code === fallback) return [1, 2, 3];
  assert(/^[1-6]{3}$/.test(code) && new Set(code).size === 3);
  return [...code].map(Number);
}
const selection = (code, i) => tail.filter((_, j) => owners(code)[j] === i);

function run(key, batch) {
  if (!batch.length) return { actual: [], overhead: 0 };
  const start = performance.now();
  const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
  const env = { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: key + ".json" };
  delete env.ACTIONS_RUNTIME_TOKEN;
  delete env.GITHUB_TOKEN;
  const filters = batch.map((r) => r.file.replaceAll(".", "\\.") + "$");
  const result = spawnSync(process.execPath, [cli, "test", ...filters, "--workers=1",
    "--forbid-only", "--retries=0", "--reporter=list,github,json", "--output=results/" + key],
  { env, stdio: "inherit" });
  assert.equal(result.status, 0, "Never reissue a possibly started batch");
  const report = read(key + ".json");
  const actual = ids(readSelection(report, true));
  assert.deepEqual(actual, ids(batch));
  let duration = 0;
  function visit(s) {
    for (const spec of s.specs ?? []) for (const t of spec.tests) duration += t.results[0].duration;
    for (const child of s.suites ?? []) visit(child);
  }
  visit(report);
  return { actual, duration, overhead: performance.now() - start - duration };
}

async function worker() {
  assert(slots.includes(slot));
  const { default: client } = await import(join(process.env.RUNNER_TEMP,
    "trial-tools/node_modules/@actions/artifact/lib/artifact.js"));
  const prefix = "hybrid-" + attempt + "-";
  async function send(name) {
    writeFileSync("signal.txt", name);
    await client.uploadArtifact(prefix + name, ["signal.txt"], ".", { retentionDays: 1 });
  }
  async function poll(key, ms, choose) {
    const end = performance.now() + ms;
    do {
      const tag = prefix + key + "-";
      const messages = (await client.listArtifacts()).artifacts.filter((a) => a.name.startsWith(tag))
        .sort((a, b) => a.id - b.id).map((a) => a.name.slice(tag.length));
      assert.equal(new Set(messages).size, messages.length);
      const value = choose(messages);
      if (value) return value;
      await new Promise((resolve) => setTimeout(resolve, 500));
    } while (performance.now() < end);
  }
  async function agree(key, drill) {
    if (slot === 1) {
      const code = await poll("ready", drill ? 1500 : 12000, (list) => {
        assert(list.every((s) => /^[1-6]$/.test(s)));
        // Hide registrations in the second round to force the same timeout path.
        if (!drill && list.length >= 3) return list.slice(0, 3).join("");
      });
      await send(key + "-" + (code ?? fallback));
    }
    const code = await poll(key, 90000, (list) => {
      assert(list.length <= 1);
      return list[0];
    });
    assert(code, "No decision, never switch locally");
    owners(code);
    return code;
  }
  const first = run("fixed", fixed[slot - 1]);
  const start = performance.now();
  await send("ready-" + slot);
  const code = await agree("grant", false);
  const coordination = performance.now() - start;
  const assigned = selection(code, slot);
  // A known pre-launch child exit retains the same owner. No retry after launch.
  const injected = owners(code)[0] === slot;
  const launch = (mode) => spawnSync(process.execPath, [process.argv[1], mode, code], {
    stdio: "inherit",
  }).status;
  if (injected) assert.equal(launch("stop-before"), 86);
  const last = { actual: [], overhead: 0 };
  if (assigned.length) {
    const begin = performance.now();
    assert.equal(launch("execute"), 0, "Lost child after authorization, do not resend");
    Object.assign(last, read("completed.json"));
    last.overhead = performance.now() - begin - last.duration;
  }
  const drillCode = await agree("drill", true);
  assert.equal(drillCode, fallback);
  const backup = run("drill", drillNative[slot - 1]);
  const proof = { slot, code, drillCode, injected, coordination, first, last, backup };
  writeFileSync("proof.json", JSON.stringify(proof));
  console.log(JSON.stringify(proof));
}

function audit(proofs) {
  assert.equal(proofs.length, 6);
  const code = proofs[0].code;
  const all = [];
  for (const i of slots) {
    const p = proofs[i - 1];
    assert.equal(p.slot, i);
    assert.equal(p.code, code);
    assert.equal(p.drillCode, fallback);
    assert.equal(p.injected, owners(code)[0] === i);
    assert.deepEqual(p.first.actual, ids(fixed[i - 1]));
    assert.deepEqual(p.last.actual, ids(selection(code, i)));
    assert.deepEqual(p.backup.actual, ids(drillNative[i - 1]));
    all.push(...p.first.actual, ...p.last.actual, ...p.backup.actual);
  }
  assert.deepEqual(all.sort(), ids(rows.concat(drill)));
}
if (["execute", "stop-before"].includes(process.argv[2])) {
  const batch = selection(process.argv[3], slot);
  assert(batch.length === 1);
  if (process.argv[2] === "stop-before") process.exit(86);
  writeFileSync("completed.json", JSON.stringify(run("tail", batch)));
} else if (process.argv[2] === "worker") await worker();
else if (process.argv[2] === "audit") {
  const proofs = slots.map((i) => read("evidence/hybrid-proof-" + attempt + "-" + i + "/proof.json"));
  audit(proofs);
  const winner = owners(proofs[0].code)[0] - 1;
  assert.throws(() => audit(proofs.toSpliced(winner, 1)));
  for (const mutate of [
    (p) => { p.last.actual = []; },
    (p) => { p.last.actual.push(p.last.actual[0]); },
    (p) => { p.code = "111"; },
  ]) {
    const copy = structuredClone(proofs);
    mutate(copy[winner]);
    assert.throws(() => audit(copy));
  }
  console.log("48 unique tests verified, negative checks passed", fraction, proofs[0].code);
  console.table(proofs.map((p) => [p.slot, p.coordination, p.last.overhead]));
  assert.notEqual(proofs[0].code, fallback, "Fallback safe but dynamic path untested");
} else {
  assert.equal(process.argv[2], "validate");
  for (const code of ["654", fallback]) audit(slots.map((i) => ({
    slot: i, code, drillCode: fallback, injected: owners(code)[0] === i,
    first: { actual: ids(fixed[i - 1]) }, last: { actual: ids(selection(code, i)) },
    backup: { actual: ids(drillNative[i - 1]) },
  })));
  console.log("Planned tail share", fraction);
}
