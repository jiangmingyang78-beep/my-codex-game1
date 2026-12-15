import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import TimingReporter, { measurement } from "../scripts/ci/playwright-timing-reporter.mjs";
import { summarize } from "../scripts/ci/summarize-browser-matrix.mjs";

test("browser timing records omit private payloads, error text, titles and unnamed steps", () => {
  const location = { file: resolve("tests/e2e/a.spec.ts"), line: 8 };
  const record = measurement(process.cwd(), { id: "one", location, title: "PRIVATE" }, {
    status: "failed", startTime: new Date(10), duration: 18, retry: 0,
    steps: [{ title: "ci:boot", category: "test.step", duration: 7 },
      { title: "PRIVATE", category: "test.step", duration: 4 }],
    errors: [{ location, message: "PRIVATE" }], attachments: [{ body: "PRIVATE" }],
  });
  assert.deepEqual(record.stages, [{ name: "boot", duration: 7 }]);
  assert.deepEqual(record.failure, { file: "tests/e2e/a.spec.ts", line: 8 });
  assert.equal(record.start, 10);
  assert.doesNotMatch(JSON.stringify(record), /PRIVATE/);
});

test("the CLI reporter counts discovered tests and records failed attempts", () => {
  const reporter = new TimingReporter();
  reporter.onBegin({}, { allTests: () => ["one", "two"] });
  reporter.onTestEnd({ id: "one", location: { file: resolve("a.ts"), line: 2 } }, {
    errors: [], steps: [], status: "timedOut", retry: 0, startTime: new Date(100), duration: 30000,
  });
  assert.equal(reporter.expected, 2);
  assert.equal(reporter.tests[0].status, "timedOut");
  assert.equal(reporter.tests[0].duration, 30000);
});

test("summaries combine partial reruns by shard and exclude foreign runs, commits and visual outliers", () => {
  const matrix = { include: ["one", "two", "missing", "visual"].map((id) =>
    ({ id, count: 1, target: id === "visual" ? "visual-snapshots" : "production" })) };
  const base = {
    version: 1, shard: "one", attempt: 1, sha: "abc", run: "123", start: 1000,
    duration: 10000, runner: { cores: 4 },
    tests: [{ file: "file.ts", status: "passed", duration: 4500 }],
  };
  const output = summarize(matrix, [
    { ...base, attempt: 2 }, { ...base, attempt: 3, run: "456" },
    { ...base, attempt: 4, sha: "def" }, base,
    { ...base, shard: "two", tests: [{ file: "other.ts", status: "failed", duration: 1000 }] },
    { ...base, shard: "visual", duration: 90000 },
  ], "123", "abc");
  assert.match(output, /one \| 2 \| 1 \/ 1/);
  assert.match(output, /two \| 1 \| 0 \/ 1/);
  assert.match(output, /missing \| — \| No report/);
  assert.match(output, /range: 10.0–10.0/);
  assert.doesNotMatch(output, /Test start spread/);
  assert.match(output, /file.ts \(4.5 s\)/);
});
