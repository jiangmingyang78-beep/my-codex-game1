// Experiment only. Keep every file on exactly one worker and one invocation.
import assert from "node:assert/strict";
import { assign } from "./static-assignment.mjs";
import { batches } from "./run-replay-offline.mjs";

export function schedule(manifest, data, mode) {
  const { rows, rowsNative } = manifest;
  assert.equal(rows.length, 1221);
  assert.equal(manifest.visual.length, 2);
  if (mode === "native") return { fixed: rowsNative, tail: [], share: 0 };
  assert(manifest.eligible);
  const slots = mode.split(".").map((i) => ({ predicted: data.calibration[i].factor }));
  assert(slots.length === 6 && slots.every((s) => s.predicted > 0 && Number.isFinite(s.predicted)));
  const groups = Map.groupBy(rows, (r) => r.file);
  const { weights } = data;
  const files = [...groups.keys()].sort();
  assert(files.every((f) => weights[f] > 0 && Number.isFinite(weights[f])));
  const sum = files.reduce((n, f) => n + weights[f], 0);
  files.sort((a, b) => weights[a] - weights[b]);
  let reserved = 0;
  let cut = 0;
  while (reserved < sum / 10) reserved += weights[files[cut++]];
  const expand = (bin) => bin.files.flatMap((f) => groups.get(f));
  const fixed = assign(files.slice(cut).sort(), weights, slots, 1).map(expand);
  const tail = batches(files.slice(0, cut), weights, 12).map(expand);
  const ids = (a) => a.map((r) => r.id).sort();
  assert([...fixed, ...tail].every((b) => b.length));
  assert.deepEqual(ids([...fixed, ...tail].flat()), ids(rows));
  return { fixed, tail, share: reserved / sum };
}
