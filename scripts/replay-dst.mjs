import { runUnitTests } from "../tests/run-unit-tests.mjs";

const seed = process.argv[2];
if (seed !== undefined && (!/^\d+$/.test(seed) || Number(seed) > 0xffffffff))
  throw new Error("Usage: node scripts/replay-dst.mjs <uint32 seed>");
if (seed !== undefined) process.env.DST_SEED = seed;
await runUnitTests(["tests/worldDst.test.ts"]);
