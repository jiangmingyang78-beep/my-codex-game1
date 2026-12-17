// Offline only. Compare the same files on different CPUs in complete, audited runs.
import assert from "node:assert/strict";
import { train } from "./history.mjs";

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}

export function withRunner(sample, reports) {
  const cpu = new Map();
  for (const report of reports) {
    if (!report.shard.startsWith("production-") ||
        !["run", "attempt", "sha"].every((key) => report[key] === sample.source[key])) continue;
    for (const { file } of report.tests) cpu.set(file, report.runner.cpu);
  }
  assert.equal(cpu.size, sample.totals.size);
  return { ...sample, cpu };
}

export function fit(samples, cutoff) {
  const raw = train(samples, 6, cutoff);
  assert(raw.sources.length >= 2, "Need two eligible prior runs");
  const history = samples.filter((s) => raw.sources.includes(s.source));
  const cpus = history.flatMap((s) => [...s.cpu.values()]).filter(Boolean);
  const frequency = Map.groupBy(cpus, (cpu) => cpu);
  const reference = [...frequency].sort((a, b) => b[1].length - a[1].length)[0]?.[0];

  // One vote per file. Avoid chaining noisy estimates through another CPU.
  const ratios = new Map();
  for (const file of Object.keys(raw.weights)) {
    const rows = history.filter((s) => s.cpu.get(file) && s.totals.get(file) > 0);
    const groups = Map.groupBy(rows, (s) => s.cpu.get(file));
    if (!groups.has(reference)) continue;
    const duration = (group) => median(group.map((s) => s.totals.get(file)));
    const base = duration(groups.get(reference));
    for (const [cpu, group] of groups) {
      if (!ratios.has(cpu)) ratios.set(cpu, []);
      ratios.get(cpu).push(duration(group) / base);
    }
  }
  const factors = new Map();
  for (const [cpu, values] of ratios) {
    if (values.length >= 20) factors.set(cpu, median(values));
  }
  const factor = (cpu) => factors.get(cpu) ?? 1;
  const normalize = (s) => ({
    ...s,
    totals: new Map([...s.totals].map(([file, ms]) => [file, ms / factor(s.cpu.get(file))])),
  });
  return { raw, normalized: train(history.map(normalize), 6, cutoff), factor, normalize,
    calibration: [...frequency.keys()].map((cpu) => ({
      cpu, matches: ratios.get(cpu)?.length ?? 0, factor: factor(cpu), fallback: !factors.has(cpu),
    })) };
}
