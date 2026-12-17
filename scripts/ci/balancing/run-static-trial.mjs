// Isolated experiment. One writer chooses the plan. A lost decision fails closed.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { availableParallelism, cpus } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { checkBrowserImage, discover, planBrowserMatrix, readSelection } from "../../plan-browser-matrix.mjs";
import { balance } from "./history.mjs";
import { assign } from "./static-assignment.mjs";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const save = (file, value) => writeFileSync(file, JSON.stringify(value));
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const ids = (rows) => rows.map((r) => r.id).sort();
const data = json(new URL("./static-trial.json", import.meta.url));
const slots = [1, 2, 3, 4, 5, 6];
const full = process.env.SCOPE === "full";
const slot = Number(process.env.SLOT);
const prefix = "trial-" + process.env.GITHUB_RUN_ATTEMPT + "-";
const cpu = cpus()[0].model;
const index = data.calibration.findIndex((r) => r.cpu === cpu);
const list = (name, files) => {
  writeFileSync(name, files.map((file) => file.slice("tests/e2e/".length)).join("\n") + "\n");
  return "--test-list=" + name;
};

function prepare() {
  checkBrowserImage(readFileSync(".github/workflows/ci-static-trial.yml", "utf8"),
    createRequire(import.meta.url)("@playwright/test/package.json").version);
  const production = discover("production");
  const visual = discover("visual-snapshots", ["--update-snapshots=none"]);
  const groups = Map.groupBy(production, (r) => r.file);
  const files = [...groups.keys()].sort();
  const manifest = { visual, full, eligible: true };
  try {
    assert.equal(balance(files, 6, data).missing, 0);
  } catch (error) {
    console.warn("Native fallback:", error.message);
    manifest.eligible = false;
  }
  if (full) {
    manifest.rows = production;
  } else {
    const sample = ["adventure", "survival", "forest"].map((family) => {
      const eligible = files.filter((f) => f.startsWith("tests/e2e/" + family + "-") &&
        groups.get(f).length === 1 && data.weights[f] > 3000 && data.weights[f] < 15500);
      assert(eligible.length >= 16);
      return eligible.filter((_, i) => i % Math.floor(eligible.length / 16) === 0).slice(0, 16);
    });
    manifest.rows = sample.flatMap((a) => a.slice(0, 12)).flatMap((f) => groups.get(f));
    manifest.drill = sample.flatMap((a) => a.slice(12)).flatMap((f) => groups.get(f));
    assert.equal(new Set(ids([...manifest.rows, ...manifest.drill])).size, 48);
    if (process.env.HYBRID_SAMPLE === "12") {
      const used = new Set([...manifest.rows, ...manifest.drill].map((r) => r.file));
      const extra = files.filter((f) => !used.has(f) && groups.get(f).length === 1 && data.weights[f] > 0)
        .sort((a, b) => data.weights[a] - data.weights[b]);
      manifest.tail = extra.slice(0, 12).map((f) => groups.get(f)[0]);
      const cost = (rs) => rs.reduce((ms, r) => ms + data.weights[r.file], 0);
      for (const f of extra.slice(12).filter((f) => data.weights[f] >= 8000)) {
        if (cost(manifest.rows) >= 9 * cost(manifest.tail)) break;
        manifest.rows.push(groups.get(f)[0]);
      }
    }
  }
  // Native is discovered by Playwright, including the small fallback exercise.
  for (const key of full ? ["rows"] : ["rows", "drill"]) {
    const args = full ? [] : [list(key + ".txt", manifest[key].map((r) => r.file))];
    const native = slots.map((i) => discover("production", [...args, "--shard=" + i + "/6"]));
    manifest[key + "Native"] = native;
    planBrowserMatrix(6, (target, shard) => ids(target === "visual-snapshots" ? visual :
      shard ? native[Number(shard[0]) - 1] : manifest[key]));
  }
  save("manifest.json", manifest);
  console.log("Planned", manifest.rows.length, "production,", visual.length, "visual");
}

async function synchronize() {
  const started = performance.now();
  const { default: client } = await import(join(process.env.RUNNER_TEMP, "trial-tools/node_modules/@actions/artifact/lib/artifact.js"));
  const manifest = json("manifest.json");
  assert(slots.includes(slot) && manifest.full === full);
  const code = availableParallelism() === 4 && index >= 0 ? String(index) : "x";
  const publish = async (name) => {
    writeFileSync("signal.txt", name);
    await client.uploadArtifact(prefix + name, ["signal.txt"], ".", { retentionDays: 1 });
  };
  async function waitFor(read, ms) {
    const until = performance.now() + ms;
    do {
      const { artifacts } = await client.listArtifacts();
      const value = read(artifacts.map((a) => a.name).filter((n) => n.startsWith(prefix))
        .map((n) => n.slice(prefix.length)));
      if (value) return value;
      await new Promise((resolve) => setTimeout(resolve, 650));
    } while (performance.now() < until);
  }
  await publish("cpu-" + slot + "-" + code);
  const choose = async (drill) => {
    const codes = await waitFor((names) => {
      const profile = [];
      for (const i of slots) {
        // Withhold one registration from the leader to exercise the actual deadline.
        const matches = names.filter((n) => n.startsWith("cpu-" + i + "-") && !(drill && i === 6));
        if (matches.length > 1) throw new Error("Duplicate registration");
        if (!matches.length) return;
        profile.push(matches[0].split("-").at(-1));
      }
      return profile;
    }, drill ? 2000 : 30000);
    if (!codes || !manifest.eligible || codes.includes("x")) return "native";
    return codes.join(".");
  };
  if (slot === 1) {
    const mode = await choose(false);
    await publish("pick-" + mode);
  }
  const receive = async (key) => {
    const decision = await waitFor((names) => {
      const choices = names.filter((n) => n.startsWith(key + "-"));
      assert(choices.length <= 1);
      return choices[0]?.slice(key.length + 1);
    }, 90000);
    assert(decision, "Missing common decision; never switch plans locally");
    return decision;
  };
  const mode = await receive("pick");
  const sync = performance.now() - started;
  if (!full && slot === 1) await publish("drill-" + await choose(true));
  if (mode !== "native") assert.equal(mode.split(".")[slot - 1], code);
  if (!full) assert.equal(await receive("drill"), "native");
  save("decision.json", { mode, sync, cpu, drill: !full });
  console.log(JSON.stringify(json("decision.json")));
}

function assignment(m, key, mode) {
  if (mode === "native") return m[key + "Native"];
  assert(key === "rows" && m.eligible);
  const runners = mode.split(".").map((i) => {
    const predicted = data.calibration[i].factor;
    assert(predicted > 0 && Number.isFinite(predicted));
    return { predicted };
  });
  assert.equal(runners.length, 6);
  const groups = Map.groupBy(m.rows, (r) => r.file);
  return assign([...groups.keys()].sort(), data.weights, runners, 1)
    .map((bin) => bin.files.flatMap((f) => groups.get(f)));
}

function check(key, before) {
  const m = json("manifest.json");
  const visual = key === "visual";
  const info = visual ? { mode: "visual" } : json("decision.json");
  const mode = key === "drill" ? "native" : info.mode;
  const plan = visual ? [m.visual] : assignment(m, key, mode);
  const rows = visual ? m.visual : plan[slot - 1];
  if (before) {
    const args = visual ? ["--update-snapshots=none"] :
      [list("selected.txt", [...new Set(rows.map((r) => r.file))])];
    assert.deepEqual(ids(discover(visual ? "visual-snapshots" : "production", args)), ids(rows));
    return;
  }
  const actual = ids(readSelection(json("results.json"), true));
  assert.deepEqual(actual, ids(rows));
  mkdirSync("proof", { recursive: true });
  save("proof/" + key + ".json", { ...info, mode, actual, digest: hash(plan) });
}

function audit() {
  const m = json("manifest.json");
  assert.equal(m.full, full);
  const read = (i, key) => json("evidence/proof-" + process.env.GITHUB_RUN_ATTEMPT + "-" + i + "/" + key + ".json");
  assert.equal(readdirSync("evidence").length, full ? 7 : 6);
  for (const key of full ? ["rows", "visual"] : ["rows", "drill"]) {
    const proofs = (key === "visual" ? [7] : slots).map((i) => read(i, key));
    const mode = proofs[0].mode;
    if (key === "drill") assert.equal(mode, "native");
    const plan = key === "visual" ? [m.visual] : assignment(m, key, mode);
    proofs.forEach((p, i) => {
      assert.equal(p.mode, mode);
      assert.equal(p.digest, hash(plan));
      assert.deepEqual(p.actual, ids(plan[i]));
    });
    const actual = proofs.flatMap((p) => p.actual);
    assert.equal(new Set(actual).size, actual.length);
    assert.deepEqual(actual.sort(), ids(m[key]));
    console.log(key, mode, actual.length, "verified");
    console.table(proofs.map(({ cpu, sync, actual }) => ({ cpu, sync, tests: actual.length })));
  }
}

const command = process.argv[2];
if (command === "prepare") prepare();
else if (command === "sync") await synchronize();
else if (command === "audit") audit();
else if (["before", "after"].includes(command)) check(process.argv[3], command === "before");
else throw new Error("Unknown static trial command");
