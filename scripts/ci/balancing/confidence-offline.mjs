// Offline only. Allow one intermediate CPU, never chained estimates.
import { assign } from "./static-assignment.mjs";

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return (sorted[mid] + sorted[sorted.length - mid - 1]) / 2;
}

export function estimate(model, samples, cpu) {
  if (!cpu) return;
  const direct = new Map(model.calibration.filter((row) => !row.fallback &&
    row.matches >= 20 && Number.isFinite(row.factor) && row.factor > 0)
    .map((row) => [row.cpu, row.factor]));
  if (direct.has(cpu)) return { kind: "direct", factor: direct.get(cpu) };
  // Only the original training window can contribute. One vote per distinct file.
  const history = samples.filter((s) => model.raw.sources.includes(s.source));
  const ratios = [];
  const peers = new Set();
  for (const file of Object.keys(model.raw.weights)) {
    const target = [];
    const refs = new Map();
    for (const sample of history) {
      const ms = sample.totals.get(file);
      const key = sample.cpu.get(file);
      if (!(ms > 0 && Number.isFinite(ms))) continue;
      if (key === cpu) target.push(ms);
      if (!direct.has(key)) continue;
      if (!refs.has(key)) refs.set(key, []);
      refs.get(key).push(ms / direct.get(key));
    }
    if (!target.length || refs.size < 2) continue;
    for (const key of refs.keys()) peers.add(key);
    ratios.push(median(target) / median([...refs.values()].map(median)));
  }
  if (ratios.length < 20) return;
  const factor = median(ratios);
  const mad = median(ratios.map((r) => Math.abs(r - factor))) / factor;
  // Experimental guardrail, not a confidence interval.
  if (!Number.isFinite(factor) || factor <= 0 || !(mad <= 0.2)) return;
  return { kind: "indirect", factor, matches: ratios.length, peers: peers.size, mad };
}

export function decide(files, weights, estimates, native) {
  if (estimates.length !== 6 || Array.from(estimates).some((e) => !Number.isFinite(e?.factor) || e.factor <= 0) ||
      !files.every((f) => Number.isFinite(weights[f]) && weights[f] > 0)) {
    return { mode: "native", bins: native };
  }
  const runners = estimates.map(({ factor }) => ({ predicted: factor }));
  return { mode: "calibrated", bins: assign(files, weights, runners, 1) };
}
