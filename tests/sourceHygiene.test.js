import assert from "node:assert/strict";
import { test } from "node:test";
import { sourceParser } from "../scripts/lib/node-bundle.mjs";
import { inspectSource } from "../scripts/lib/source-hygiene.mjs";

const parse = await sourceParser();
const simFile = "src/frontend/src/features/ink/sim/fixture.ts";
function rules(code, file = simFile) {
  return inspectSource(parse(file, code), file).map(({ rule }) => rule);
}

test("AST hygiene finds empty, commented and identity catches without matching text", () => {
  assert.deepEqual(rules(`
    try { action() } catch { /* swallowed */ }
    try { action() } catch (err) { throw err as Error }
    try { action() } catch (err) { report(err); throw err }
    try { action() } catch (err) { throw new Error(String(err)) }
    const example = "try {} catch {}";
  `), ["empty-catch", "rethrow-catch"]);
});

test("AST hygiene catches direct temporary maps in simulation tick functions", () => {
  const sample = `
    const tickFrame = function inner(items) {
      items?.["map"](id);
      const deferred = () => items.filter(test);
      return deferred;
    };
    class Loop { update(items) { items.filter(test) } }
    function compileOnce(items) { return items.map(id); }
  `;
  assert.deepEqual(rules(sample), ["hot-array", "hot-array"]);
  assert.deepEqual(rules(sample, "src/frontend/src/game/fixture.ts"), []);
});

test("AST hygiene finds log calls and preserves warnings and inert examples", () => {
  assert.deepEqual(rules(`
    const example = "console.log";
    // console.log("skip");
    console.log?.(value);
    globalThis.console["log"](value);
    console.error(value);
    metrics.log(value);
  `), ["console-log", "console-log"]);
});
