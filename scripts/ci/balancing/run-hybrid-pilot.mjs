// Pilot only. Worker 1 publishes immutable prefixes of one ownership map.
import assert from "node:assert/strict";
import { advance, latest, checkDeadline, verifyDelays } from "./tail-grants.mjs";
import { setTimeout as sleep } from "node:timers/promises";
import { spawn } from "node:child_process";
import { schedule } from "./full-schedule.mjs";
import { renameSync, readFileSync, writeFileSync } from "node:fs";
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
const full = process.env.SCOPE === "full";
assert.equal(manifest.full, full);
const [mode, code, offset] = process.argv.slice(2);
const proof = (i) => read("evidence/hybrid-proof-" + attempt + "-" + i + "/proof.json");
const data = read(new URL("./static-trial.json", import.meta.url));
const decision = !full || mode === "validate" ? null :
  mode === "audit" ? proof(1).decision : read("decision.json");
const { rows, drill = [] } = manifest;
function pilot() {
  const { tail } = manifest;
  assert(!manifest.full && manifest.eligible && rows.length >= 36 && rows.length <= 48);
  assert(tail.length === 12 && drill.length === 12);
  const expected = ids([...rows, ...tail, ...drill]);
  assert.equal(new Set(expected).size, expected.length);
  const cost = (rs) => rs.reduce((ms, r) => ms + weights[r.file], 0);
  const share = cost(tail) / (cost(rows) + cost(tail));
  assert(Math.abs(share - 0.10) < 0.005);
  const fixed = assign(rows.map((r) => r.file).sort(), weights, slots.map(() => ({ predicted: 1 })), 1)
    .map((b) => b.files.map((file) => rows.find((r) => r.file === file)));

  return { fixed, tail: tail.map((r) => [r]), share };
}
verifyDelays();
const { fixed, tail, share } = full ? schedule(manifest, data, decision?.mode ??
  (manifest.eligible ? "0.0.0.0.0.0" : "native")) : pilot();
const expected = ids([...rows, ...drill, ...(full ? [] : tail.flat())]);
assert.equal(new Set(expected).size, expected.length);

async function run(key, batch) {
  if (!batch.length) return { actual: [], overhead: 0 };
  const start = performance.now();
  const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
  const env = { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: key + ".json" };
  delete env.ACTIONS_RUNTIME_TOKEN;
  delete env.GITHUB_TOKEN;
  const filters = batch.map((r) => r.file.replaceAll(".", "\\.") + "$");
  env.CI_SHARD = "production-" + slot;
  env.PLAYWRIGHT_HTML_OUTPUT_DIR = "reports/" + key;
  const reporters = full ? "list,github,html,json,./scripts/ci/playwright-timing-reporter.mjs" : "list,github,json";
  const result = spawn(process.execPath, [cli, "test", ...filters, "--workers=1",
    "--forbid-only", "--retries=0", "--reporter=" + reporters, "--output=results/" + key],
  { env, stdio: "inherit" });
  const status = await new Promise((resolve, reject) => {
    result.once("error", reject);
    result.once("exit", resolve);
  });
  assert.equal(status, 0, "Never reissue a possibly started batch");
  if (full) renameSync("ci-timings/" + env.CI_SHARD + "-" + attempt + ".json", "timing-" + key + ".json");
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
    const path = name + ".txt";
    writeFileSync(path, name);
    await client.uploadArtifact(prefix + name, [path], ".", { retentionDays: 1 });
  }
  async function list(key) {
    const tag = prefix + key + "-";
    return (await client.listArtifacts()).artifacts.filter((a) => a.name.startsWith(tag))
      .sort((a, b) => a.id - b.id).map((a) => a.name.slice(tag.length));
  }
  const events = [];
  let fixedDone = false;
  async function lead(key, timeout) {
    let code = "";
    let changed = performance.now();
    while (code.length < tail.length) {
      const requests = await list(key + "-ready");
      if (full && !code && !fixedDone) changed = performance.now();
      const expired = (key === "drill" || code.length > 0 || fixedDone) && performance.now() - changed >= timeout;
      const next = advance(code, requests, tail.length, expired);
      if (next !== code) {
        console.log(key, "grant", next, "after", code, "expired", expired);
        await send(key + "-" + next);
        events.push({ key, next, expired, fixedDone });
        code = next;
        changed = performance.now();
      } else await sleep(full && !code && !fixedDone ? 2500 : 500);
    }
  }
  async function receive(key, prior, deadline) {
    for (;;) {
      checkDeadline(performance.now(), deadline);
      const code = latest((await list(key)).filter((s) => !s.startsWith("ready-")), tail.length);
      checkDeadline(performance.now(), deadline);
      if (code.length > prior.length) {
        assert(code.startsWith(prior));
        return code;
      }
      await sleep(500);
    }
  }
  if (!full && slot === 6) await sleep(10000);
  let first;
  async function tests() {
    if (!full && slot === 1) await sleep(15000);
    first = await run("fixed", fixed[slot - 1]);
    fixedDone = true;
    return consume();
  }
  const results = [];
  async function consume() {
    let code = "";
    for (;;) {
      const start = performance.now();
      const seq = results.length + 1;
      const pending = () => [...code].flatMap((s, i) => Number(s) === slot ? [i] : [])[seq - 1];
      if (pending() === undefined && code.length < tail.length) await send("live-ready-" + slot + "-" + seq);
      while (pending() === undefined && code.length < tail.length) {
        code = await receive("live", code, start + 90000);
      }
      const index = pending();
      if (index === undefined) return code;
      const coordination = performance.now() - start;
      const launch = (mode) => new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [process.argv[1], mode, code, String(index)], { stdio: "inherit" });
        child.once("error", reject);
        child.once("exit", resolve);
      });
      if (!full && index === 0) assert.equal(await launch("stop-before"), 86);
      const begin = performance.now();
      assert.equal(await launch("execute"), 0, "Do not reissue after launch");
      const result = read("completed-" + index + ".json");
      results.push({ ...result, index, coordination, overhead: performance.now() - begin - result.duration });
    }
  }
  // The broker runs on worker 1 alongside its asynchronous Playwright children.
  const [code] = await Promise.all([tests(), slot === 1 && sleep(full ? 0 : 6000).then(() => lead("live", full ? 120000 : 24000))]);
  if (full) {
    writeFileSync("proof.json", JSON.stringify({ slot, events, first, code, results, decision }));
    return;
  }
  // No requests for this separate round. Exercise the actual deadline and static suffix.
  if (slot === 1) await lead("drill", 1500);
  const backupCode = await receive("drill", "", performance.now() + 90000);
  assert.equal(backupCode, "123456123456");
  const assigned = drill.filter((_, i) => Number(backupCode[i]) === slot);
  const backup = await run("drill", assigned);
  writeFileSync("proof.json", JSON.stringify({ slot, events, first, code, results, backupCode, backup }));
}

function audit(proofs) {
  assert.equal(proofs.length, 6);
  const code = tail.length ? latest([proofs[0].code], 12) : "";
  assert.equal(code.length, tail.length);
  const all = [];
  for (const i of slots) {
    const p = proofs[i - 1];
    assert.equal(p.slot, i);
    assert.equal(p.code, code);
    if (full) assert.equal(p.decision.mode, decision.mode);
    else assert.equal(p.backupCode, "123456123456");
    assert.deepEqual(p.first.actual, ids(fixed[i - 1]));
    if (!full) assert.deepEqual(p.backup.actual, ids(drill.filter((_, j) => j % 6 === i - 1)));
    all.push(...p.first.actual, ...(p.backup?.actual ?? []));
    for (const r of p.results) {
      assert.equal(Number(code[r.index]), i);
      assert.deepEqual(r.actual, ids(tail[r.index]));
      all.push(...r.actual);
    }
  }
  assert.deepEqual(all.sort(), expected);
}
if (["execute", "stop-before"].includes(mode)) {
  assert.equal(Number(code[offset]), slot);
  if (mode === "stop-before") process.exit(86);
  writeFileSync("completed-" + offset + ".json", JSON.stringify(await run("tail-" + offset, tail[offset])));
} else if (mode === "worker") await worker();
else if (mode === "audit") {
  const proofs = slots.map((i) => read("evidence/hybrid-proof-" + attempt + "-" + i + "/proof.json"));
  audit(proofs);
  if (full) {
    const visual = proof(7);
    assert.deepEqual(visual.actual, ids(manifest.visual));
    assert.equal(new Set([...expected, ...visual.actual]).size, 1223);
    console.log("All 1223 unique IDs verified", decision.mode, proofs[0].code, share);
  } else {
    for (const change of [
      (r) => r.pop(), (r) => r.push(r[0]), (r) => { r[0].actual = []; },
    ]) {
      const copy = structuredClone(proofs);
      change(copy.find((p) => p.results.length).results);
      assert.throws(() => audit(copy));
    }
    const events = proofs[0].events;
    assert(events.some((e) => e.key === "drill" && e.expired));
    assert(events.every((e) => e.key !== "live" || !e.expired));
    assert(events.some((e) => e.key === "live" && !e.fixedDone), "No concurrent grant observed");
    const times = proofs.flatMap((p) => p.results.map((r) => r.coordination + r.overhead));
    console.log("Combined milliseconds", times);
    assert(times.length === 12 && times.every((t) => t >= 0 && t <= 12000));
    console.log("Verified", expected.length, share, proofs[0].code);
  }
} else {
  assert.equal(mode, "validate");
  console.log("Tail share", share, "cases", expected.length);
}
