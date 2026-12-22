import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { checkModuleOwners } from "../scripts/production-modules.mjs";

const resident = ["src/adapters/campPanel.ts", "src/timeline/anchorHistory.ts",
  "src/adapters/storage/publication.ts", "src/adapters/worldActions.ts", "src/adapters/campActions.ts"];
const names = ["assets/main.js", "assets/lazy.js"];
const read = name => "/* " + name + " */";
const chunks = names.map((name, index) => ({
  name, digest: createHash("sha256").update(read(name)).digest("hex"),
  modules: index ? resident.slice(2) : resident.slice(0, 2),
}));
const report = { graph: resident, chunks };

test("production ownership permits recovery but rejects optional writers even with no marker text", () => {
  assert.equal(checkModuleOwners(report, names, read), resident.length);
  for (const module of ["src/adapters/mechanisms.ts", "src/systems/combat/weaponActions.ts",
    "src/adapters/woodBell.ts", "src/game/world/MechanismView.ts"]) {
    assert.throws(() => checkModuleOwners({ ...report, graph: [...resident, module] }, names, read),
      /Optional G3 module in production graph/);
    for (const position of [0, 1]) {
      const injected = chunks.map((chunk, i) => i === position
        ? { ...chunk, modules: [...chunk.modules, module] } : chunk);
      assert.throws(() => checkModuleOwners({ ...report, chunks: injected }, names, read),
        /Optional G3 module in assets/);
    }
  }
});

test("unreported chunks, stale build metadata or missing resident evidence fail closed", () => {
  assert.throws(() => checkModuleOwners(report, [...names, "extra.js"], read), /Missing chunk ownership/);
  assert.throws(() => checkModuleOwners(report, names, () => "changed"), /Unmatched production chunk/);
  assert.throws(() => checkModuleOwners({ ...report, graph: [] }, names, read), /Missing production module/);
});
