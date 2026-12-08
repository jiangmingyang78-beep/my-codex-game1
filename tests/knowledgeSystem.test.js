import assert from "node:assert/strict";
import test from "node:test";
import { renderMarkdown, resolvePath } from "../tools/knowledge-system/src/markdown.js";
import { compressRadius, heliocentric, periodDays, solveKepler } from "../tools/knowledge-system/src/orbits.js";
import { search } from "../tools/knowledge-system/src/search.js";

const earth = { a: 1.00000261, e: 0.01671123, i: 0, L: 100.46457166, peri: 102.93768193, node: 0 };

test("Kepler solver satisfies E - e sin E = M", () => {
  for (const e of [0, 0.2, 0.85]) {
    for (const M of [-3, -1, 0.3, 2.5]) {
      const E = solveKepler(M, e);
      assert.ok(Math.abs(E - e * Math.sin(E) - M) < 1e-9);
    }
  }
});

test("Earth sits at its J2000 mean longitude and returns after one period", () => {
  const p = heliocentric(earth, 0);
  const lon = ((Math.atan2(p.y, p.x) * 180) / Math.PI + 360) % 360;
  assert.ok(Math.abs(lon - 100.46) < 1.2, `longitude ${lon}`);
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 0.983) < 0.01);
  const q = heliocentric(earth, periodDays(earth.a));
  assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6);
});

test("distance compression keeps planets ordered", () => {
  const radii = [0.39, 0.72, 1, 1.52, 5.2, 9.54, 19.2, 30.1].map(compressRadius);
  assert.deepEqual(radii, [...radii].sort((a, b) => a - b));
});

test("markdown escapes HTML and only links to safe targets", () => {
  const html = renderMarkdown('<script>x</script> [a](javascript:alert(1)) [b](https://x.dev) [c](../README.md) `<i>`', "docs/A.md");
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("javascript:"));
  assert.ok(html.includes('href="https://x.dev"'));
  assert.ok(html.includes('data-doc="README.md"'));
  assert.ok(html.includes("<code>&lt;i&gt;</code>"));
  assert.equal(resolvePath("tools/a/README.md", "../../docs/B.md"), "docs/B.md");
});

test("markdown renders tables, fences and task lists", () => {
  const html = renderMarkdown("# T\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js\nlet x = 1 < 2;\n```\n- [x] done\n");
  assert.ok(html.includes('<h1 id="h-t">'));
  assert.ok(html.includes("<td>1</td><td>2</td>"));
  assert.ok(html.includes("let x = 1 &lt; 2;"));
  assert.ok(html.includes("checked"));
});

test("search requires every token and ranks title hits first", () => {
  const entry = (id, title, body) => ({ id, kind: "doc", title, sub: id, heads: "", body, low: body.toLowerCase() });
  const index = [entry("a", "Notes", "fog lantern fog"), entry("b", "Fog Guide", "lantern"), entry("c", "Other", "fog only")];
  assert.deepEqual(search(index, "fog lantern").map((r) => r.entry.id), ["b", "a"]);
  assert.deepEqual(search(index, "雾"), []);
});
