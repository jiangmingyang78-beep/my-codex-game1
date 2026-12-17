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
