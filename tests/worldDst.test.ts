import assert from "node:assert/strict";
import test from "node:test";
import { failpoints, simulate } from "./fixtures/worldDst";

test("DST exercises paid work, four transfers, recovery and idempotence", async t => {
  const focus = process.argv[1]?.endsWith("replay-dst.mjs") ? process.env.DST_SEED : undefined;
  const start = focus === undefined ? 0 : Number(focus);
  assert.ok(Number.isInteger(start) && start >= 0 && start <= 0xffffffff);
  const count = focus === undefined ? 1000 : 1;
  const seen = new Set<string>();
  const begin = performance.now();
  for (let seed = start; seed < start + count; seed++) {
    const trace: string[] = [];
    try {
      const run = await simulate(seed, trace);
      if (seed === 71) {
        const repeat: string[] = [];
        assert.deepEqual(await simulate(seed, repeat), run);
        assert.deepEqual(repeat, trace);
      }
      if (focus !== undefined) t.diagnostic("seed=" + seed + " " + trace.join(" "));
      for (const fault of run.visited) seen.add(fault);
    } catch (cause) {
      throw new Error("DST seed=" + seed + " trace=" + trace.join(" ") +
        "\nReplay: node scripts/replay-dst.mjs " + seed + "\n" + String(cause), { cause });
    }
  }
  t.diagnostic(count + " seeds in " + (performance.now() - begin).toFixed(1) + " ms");
  if (focus === undefined) assert.deepEqual(seen, new Set(failpoints));
});
