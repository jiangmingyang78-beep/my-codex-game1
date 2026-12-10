import { availableParallelism } from "node:os";
import { loadNodeBundle } from "./lib/node-bundle.mjs";

process.env.RAYON_NUM_THREADS ??= String(Math.min(4, availableParallelism()));
await loadNodeBundle("tests/goldenTapes.test.ts");

// Include Node startup, TypeScript loading, all assertions and reporter work.
process.once("beforeExit", () => {
	const elapsedMs = process.uptime() * 1000;
	console.log(
		`[check:tapes] Node total ${elapsedMs.toFixed(2)} ms (budget 1000 ms)`,
	);
	if (elapsedMs > 1000) process.exitCode = 1;
});
