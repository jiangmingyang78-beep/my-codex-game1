import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { baseline, previousCohort as cohort, median, verify } from "./paired.mjs";

const sources = [
  ["49554113249", "0a2fbd5728e253e5a74eb1473a72c8467834038e"],
  ["49561255765", "3f95c233bc4a0dce34b7e97b96c4e4a9cb1c1e38"],
  ["49655998706", "a0b4391ec58ef5eaddf3764d1893804e6a0c7d61"],
];
const samples = sources.map(([run, sha], index) => {
  const dir = join(process.argv[2], run);
  const reports = readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
  assert(reports.every((r) => r.run === run));
  const ids = verify(
    reports,
    index === 2 ? { ...cohort, sha } : { ...cohort, sha, count: 1040, production: baseline },
  );
  const files = new Map();
  for (const r of reports.filter((r) => r.shard.startsWith("production-"))) {
    for (const t of r.tests) {
      let item = files.get(t.file);
      if (!item) {
        item = { part: Number(r.shard.at(-1)), ms: 0, ids: new Set() };
        files.set(t.file, item);
      }
      item.ms += t.duration;
      item.ids.add(t.id);
    }
  }
  return { files, ids };
});
const [a, b, c] = samples;
assert(a.ids.isSubsetOf(c.ids));
console.log("spec,shard106,ms106,shard107,ms107,shard112,ms112,delta107ms");
for (const file of [...c.files.keys()].sort()) {
  const [x, y, z] = samples.map((s) => s.files.get(file));
  if (x) assert(x.part === y.part && x.ids.isSubsetOf(y.ids) && x.ids.isSubsetOf(z.ids));
  console.log([file, x?.part, x?.ms, y?.part, y?.ms, z.part, z.ms, x && y.ms - x.ms].join(","));
}
for (let i = 1; i <= 6; i++) {
  const group = [...a.files].filter(([, x]) => x.part === i);
  const ratios = group.map(([file, x]) => b.files.get(file).ms / x.ms);
  console.error({
    shard: i,
    files: group.length,
    slower: ratios.filter((n) => n > 1).length,
    medianRatio: median(ratios),
  });
}
