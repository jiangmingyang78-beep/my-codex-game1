import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

test("Selective unit runs keep the discovery regression exactly once", () => {
  const requested = "tests/auxiliaryData.test.js";
  for (const extra of [[], ["./tests/nestedContent.test.js", "tests\\nestedContent.test.js"]]) {
    const output = execFileSync(
      process.execPath,
      ["--test-reporter=tap", "tests/run-unit-tests.mjs", requested, ...extra],
      { encoding: "utf8" },
    );
    assert.match(output, /^ok \d+ - The checked-in auxiliary JSON tables/m);
    assert.equal(output.match(/^ok \d+ - F0-B discovers every registered tree/gm)?.length, 1);
  }
});
