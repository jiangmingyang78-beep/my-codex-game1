import { realpathSync } from "node:fs";
// Use Vite's installed Node bundler to compile the same TypeScript graph in memory.
// No dev server, filesystem bundle, browser shim or transpiler dependency.
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const vite = createRequire(
	realpathSync(
		new URL("../src/frontend/node_modules/vite/package.json", import.meta.url),
	),
);
const { rolldown } = await import(pathToFileURL(vite.resolve("rolldown")));
const bundle = await rolldown({
	cwd: root,
	input: "tests/goldenTapes.test.ts",
	platform: "node",
	resolve: { alias: { "@": root + "src/frontend/src" } },
	transform: {
		define: { "import.meta.env": JSON.stringify({ DEV: false, SSR: true }) },
	},
});
try {
	const {
		output: [chunk],
	} = await bundle.generate({ format: "esm", codeSplitting: false });
	await import(
		"data:text/javascript;base64," + Buffer.from(chunk.code).toString("base64")
	);
} finally {
	await bundle.close();
}

// Include Node startup, TypeScript loading, all assertions and reporter work.
process.once("beforeExit", () => {
	const elapsedMs = process.uptime() * 1000;
	console.log(
		`[check:tapes] Node total ${elapsedMs.toFixed(2)} ms (budget 1000 ms)`,
	);
	if (elapsedMs > 1000) process.exitCode = 1;
});
