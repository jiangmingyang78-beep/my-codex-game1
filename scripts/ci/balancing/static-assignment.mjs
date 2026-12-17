import assert from "node:assert/strict";

export function assign(files, weights, slots, power) {
  const bins = slots.map(({ predicted }) => ({ cost: predicted ** power, load: 0, files: [] }));
  for (const file of files.toSorted((a, b) => weights[b] - weights[a])) {
    const finish = (bin) => (bin.load + weights[file]) * bin.cost;
    const target = bins.reduce((a, b) => finish(a) <= finish(b) ? a : b);
    target.files.push(file);
    target.load += weights[file];
  }
  assert(bins.every((bin) => bin.files.length));
  assert.deepEqual(bins.flatMap((bin) => bin.files).sort(), files);
  return bins;
}

export function batches(files, weights, count = 18) {
  // Target descending shares, default 18:17:...:1. Pack large files first, dispatch large batches first.
  const queue = Array.from({ length: count }, (_, i) => ({ files: [], ms: 0, share: count - i }));
  for (const file of files.toSorted((a, b) => weights[b] - weights[a])) {
    const bin = queue.reduce((a, b) => a.ms / a.share <= b.ms / b.share ? a : b);
    bin.files.push(file);
    bin.ms += weights[file];
  }
  return queue.sort((a, b) => b.ms - a.ms);
}
