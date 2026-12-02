import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { cruise } from "dependency-cruiser";
import { it } from "./fixtures/it";

const require = createRequire(import.meta.url);
const config = require("../.dependency-cruiser.cjs");
const fixtureBase = fileURLToPath(new URL("../.cache/dependency-rule-tests/", import.meta.url));
mkdirSync(fixtureBase, { recursive: true });

async function inspect(files, rules = config.forbidden) {
  const directory = mkdtempSync(resolve(fixtureBase, "graph-"));
  try {
    for (const [name, source] of Object.entries(files))
      writeFileSync(resolve(directory, name), source);
    const result = await cruise([directory], {
      parser: config.options.parser,
      tsPreCompilationDeps: config.options.tsPreCompilationDeps,
      outputType: "json",
      validate: true,
      ruleSet: {
        forbidden: rules.map((rule) => ({ ...rule, from: { path: ".*" } })),
      },
    });
    return JSON.parse(result.output);
  } finally {
    assert.ok(directory.startsWith(resolve(fixtureBase) + sep));
    rmSync(directory, { recursive: true });
  }
}

it("Runtime cycle rules allow erased type imports including inline import types", async () => {
  const graph = await inspect({
    "a.ts": 'import type { B } from "./b"; export interface A { b: B }',
    "b.ts": 'export interface B { a: import("./a").A }',
  });
  assert.equal(graph.summary.error, 0);
  assert.equal(graph.summary.warn, 0);
  assert.ok(graph.modules.some((module) => module.dependencies.some(
    (edge) => edge.dependencyTypes.includes("type-only"),
  )));
});

for (const [name, first] of [
  ["static", 'import { b } from "./b"; export const a = () => b;'],
  ["dynamic", 'export const a = () => import("./b");'],
]) {
  it(`Runtime cycle rules reject ${name} imports as errors`, async () => {
    const graph = await inspect({
      "a.ts": first,
      "b.ts": 'import { a } from "./a"; export const b = () => a;',
    });
    assert.ok(graph.summary.error > 0);
    assert.ok(graph.summary.violations.every(
      (violation) => violation.rule.name === "no-circular-runtime",
    ));
  });
}

it("A type cycle does not exempt a runtime cycle sharing the same modules", async () => {
  const graph = await inspect({
    "a.ts": 'import type { B } from "./b"; import { b } from "./b"; export const a = () => b; export interface A { b: B }',
    "b.ts": 'import type { A } from "./a"; import { a } from "./a"; export const b = () => a; export interface B { a: A }',
  });
  assert.ok(graph.summary.error > 0);
});

it("Architecture boundary rules continue to reject erased type edges", async () => {
  const rule = config.forbidden.find((entry) => entry.name === "no-core-or-systems-to-game");
  const graph = await inspect({
    "a.ts": 'import type { B } from "./b"; export interface A { b: B }',
    "b.ts": 'export interface B {}',
  }, [{ ...rule, to: { path: "b[.]ts$" } }]);
  assert.ok(graph.summary.error > 0);
});
