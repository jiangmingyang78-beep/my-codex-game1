// Offline sensitivity analysis only. Never transfer a file after assignment.
import assert from "node:assert/strict";
import { batches } from "./run-replay-offline.mjs";
import { assign } from "./static-assignment.mjs";
import { decide } from "./confidence-offline.mjs";

const sum = (values) => values.reduce((a, b) => a + b, 0);
const minutes = (ms) => +(ms / 60000).toFixed(2);

export function compareHybrid({ run, files, weights, estimates, native, model, slots, costs, visualMs, syncMs }) {
  assert.equal(slots.length, 6);
  assert.equal(estimates.length, 6);
  const rows = [];
  const total = (list) => sum(list.map((f) => weights[f]));
  const measure = (policy, bins, queue = [], launch = 0) => {
    assert.equal(bins.length, 6);
    assert([...bins, ...queue].every((b) => b.files.length));
    assert.deepEqual([...bins, ...queue].flatMap((b) => b.files).sort(), files);
    const elapsed = (bin, i) => sum(bin.files.map((f) => costs.get(f))) * slots[i].observed;
    // Assume a common start after the barrier. Attribute fixed job overhead
    // at the end so uploading results cannot delay a simulated claim.
    const busy = bins.map(elapsed);
    for (const bin of queue) {
      const index = busy.indexOf(Math.min(...busy));
      busy[index] += launch * 1000 + elapsed(bin, index);
    }
    const times = busy.map((ms, i) => ms + slots[i].overhead + syncMs);
    const wall = Math.max(visualMs, ...times);
    const work = visualMs + sum(times);
    assert(Number.isFinite(work) && work >= wall);
    rows.push({ run, policy, launch, wall: minutes(wall), work: minutes(work),
      dedicated: minutes(work + (queue.length ? wall : 0)) });
  };

  const known = model.calibration.filter((r) => !r.fallback).map((r) => r.factor).sort((a, b) => a - b);
  assert(known.length && known.every((v) => Number.isFinite(v) && v > 0));
  const slow = known[Math.ceil(known.length * 0.75) - 1];
  const guarded = decide(files, weights, estimates, native);
  const equal = assign(files, weights, slots, 0);
  measure("native", native);
  measure("guard", guarded.bins);
  measure("equal", guarded.mode === "native" ? equal : guarded.bins);
  // Compare two preselected strategies for CPUs with insufficient matches.
  for (const [label, fallback] of [["neutral", 1], ["p75", slow]]) {
    const runners = estimates.map((e) => ({ predicted: e?.factor ?? fallback }));
    measure(label, assign(files, weights, runners, 1));
    for (const percent of [10, 20, 30]) {
      // Reserve smaller files for twelve late claims; six initial launches.
      const sorted = files.toSorted((a, b) => weights[a] - weights[b]);
      const goal = total(files) * percent / 100;
      let reserved = 0;
      let cut = 0;
      while (reserved < goal) reserved += weights[sorted[cut++]];
      const queue = batches(sorted.slice(0, cut), weights, 12);
      const first = assign(sorted.slice(cut).sort(), weights, runners, 1);
      for (const launch of [6, 12, 24]) measure(label + "-" + percent, first, queue, launch);
    }
  }
  return rows;
}
