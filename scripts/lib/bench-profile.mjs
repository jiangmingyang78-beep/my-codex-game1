import assert from "node:assert/strict";
import { sourceParser } from "./node-bundle.mjs";

const targets = [
  ["/systems/world/runElements.ts", { stepRunEnvironment: "grid" }],
  ["/systems/EnemyManager.ts", { updateEnemies: "ai" }],
  ["/systems/world/collision.ts", { moveWithCollision: "collision", blockedAt: "collision" }],
  ["/features/ink/sim/inkWorldSim.ts", { tickInkWorld: "ink" }],
  ["/features/ink/sim/inkGridBake.ts", { dispatchInkAction: "ink" }],
];

export async function phaseProfiler() {
  const parse = await sourceParser();
  const channel = Symbol.for("emberwood.bench.phaseProfiler");
  const totals = new Map();
  const stack = [];
  const matched = new Set();

  const hooks = {
    enter(phase) {
      stack.push({ phase, start: performance.now(), children: 0 });
    },
    leave() {
      const now = performance.now();
      const frame = stack.pop();
      const elapsed = now - frame.start;
      if (stack.length) stack.at(-1).children += elapsed;
      const bucket = totals.get(frame.phase) ?? { phase: frame.phase, totalMs: 0, calls: 0 };
      bucket.totalMs += Math.max(0, elapsed - frame.children);
      bucket.calls++;
      totals.set(frame.phase, bucket);
    },
  };
  const plugin = {
    name: "bench-phase-timers",
    transform(source, id) {
      const path = id.replaceAll("\\", "/");
      const target = targets.find(([suffix]) => path.endsWith(suffix));
      if (!target) return;
      const [suffix, functions] = target;
      const edits = [];
      for (const topLevel of parse(path, source).body) {
        const node = topLevel.declaration ?? topLevel;
        if (node.type !== "FunctionDeclaration" || !Object.hasOwn(functions, node.id.name)) continue;
        matched.add(`${suffix}:${node.id.name}`);
        edits.push(
          [node.body.start + 1, `__benchPhase.enter(${JSON.stringify(functions[node.id.name])}); try {`],
          [node.body.end - 1, "} finally { __benchPhase.leave(); }"],
        );
      }
      let transformed = source;
      for (const [offset, addition] of edits.sort(([a], [b]) => b - a))
        transformed = transformed.slice(0, offset) + addition + transformed.slice(offset);
      return `const __benchPhase = globalThis[Symbol.for("emberwood.bench.phaseProfiler")];\n` + transformed;
    },
  };

  function measure(workload, ticks) {
    for (const [file, functions] of targets)
      for (const fn of Object.keys(functions)) assert.ok(matched.has(`${file}:${fn}`), `missing profiler target ${file}:${fn}`);
    globalThis[channel] = hooks;
    try {
      const run = workload();
      totals.clear();
      for (let i = 1; i <= ticks; i++) {
        run.tick(i);
        run.observe(i);
      }
      const evidence = run.evidence();
      assert.equal(stack.length, 0);
      const phases = [...totals.values()]
        .map((item) => ({ ...item, avgMsPerTick: item.totalMs / ticks }))
        .sort((a, b) => b.totalMs - a.totalMs);
      assert.equal(phases.length, 4);
      return { evidence, phases };
    } finally {
      delete globalThis[channel];
    }
  }

  return { plugin, measure, install: () => { globalThis[channel] = hooks; } };
}
