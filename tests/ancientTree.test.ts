import assert from "node:assert/strict";
import { test } from "node:test";
import { createContentFixture, createWorldContent } from "@/core/features/flags";
import { dispatch, newWorld } from "@/timeline/events";
import { ancientTree } from "@/timeline/projections/ancientTree";
import { futureEcology, initialEcology } from "@/timeline/projections/futureEcology";

test("valley regrowth changes the crown while stone and growth rings remain", () => {
  const world = newWorld("roots");
  const initial = initialEcology(world.worldId);
  const enabled = createContentFixture(world, ["ancientTree"])(world);
  const journal = dispatch(world, [{
    worldId: world.worldId, commandId: "cut", presentDay: 1,
    kind: "present.fell", zone: "valley", amount: 4,
  }]);
  const cut = futureEcology(initial, journal, 1);
  const recovered = futureEcology(cut, journal, 6);
  const states = [initial, cut, futureEcology(cut, journal, 5), recovered];
  states.push(futureEcology(initial, world, 2));
  const views = states.map((state) => ancientTree(state, enabled));
  assert.deepEqual(views.map((view) => view?.variant),
    ["baseline", "halfDry", "baseline", "seedlings", "seedlings"]);
  for (const view of views) {
    assert.ok(view);
    assert.match(view.description.en, /hand-laid stone ring/);
    assert.match(view.description.zh, /护根石圈/);
    assert.match(view.description.en, /Narrow growth rings recur at even intervals/);
    assert.match(view.description.zh, /每隔相近的距离就有一道窄环/);
  }
  assert.deepEqual(ancientTree(recovered, enabled), views[3]);
  assert.equal(ancientTree(recovered, createWorldContent(world)(world)), null);
});
