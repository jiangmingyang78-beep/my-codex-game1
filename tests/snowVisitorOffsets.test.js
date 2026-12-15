import assert from "node:assert/strict";
import test from "node:test";
import { yukiHearthRange, yukiKnockAt } from "@/systems/myth/mythEncounters";
import { readMythState } from "@/systems/myth/mythState";
import { createSnowVisitorHint } from "@/survival/snowVisitorHint.js";

function oldSearch(run, day) {
  const { survival, survivalCamp: camp } = run;
  let best;
  let nearest = yukiHearthRange + 1;
  for (let dy = -yukiHearthRange; dy <= yukiHearthRange; dy++) {
    for (let dx = -yukiHearthRange; dx <= yukiHearthRange; dx++) {
      const range = Math.hypot(dx, dy);
      if (range >= nearest || range > yukiHearthRange) continue;
      const x = camp.x + dx;
      const y = camp.y + dy;
      if (
        !yukiKnockAt(survival.seed, day, x, y, range) ||
        run.navigation.solid(x, y) ||
        run.featureAt({ x, y })
      )
        continue;
      nearest = range;
      best = { x, y };
    }
  }
  return best;
}

test("Snow hint reuses fixed ranges and preserves every terrain probe in order", (t) => {
  const visits = [];
  const hint = { hidden: true, textContent: "" };
  const run = {
    survival: {
      generationVersion: 6,
      seed: 73,
      fuel: 12,
      stock: { ofuda: 0 },
      myth: readMythState(),
    },
    weatherMods: { blizzard: true },
    obstacleVersion: 0,
    survivalCamp: { x: 6, y: 16 },
    navigation: {
      solid(x, y) {
        visits.push(["solid", x, y]);
        return run.obstacleVersion === 24 || (x + y) % 5 === 0;
      },
    },
    featureAt({ x, y }) {
      visits.push(["feature", x, y]);
      return (x - y) % 7 === 0;
    },
    $: () => hint,
  };
  const paint = createSnowVisitorHint(run);
  const render = (day) => paint(day, { id: "winter" }, "night");
  const hypot = t.mock.method(Math, "hypot");
  render(4);
  // Another unit test may already have warmed the shared table.
  assert.equal(hint.hidden, false);
  hypot.mock.resetCalls();

  let found = 0;
  for (let i = 1; i <= 24; i++) {
    run.obstacleVersion = i;
    run.survival.seed = i % 2 ? 73 : 52;
    run.survivalCamp = i % 2 ? { x: 6, y: 16 } : { x: -8, y: 4 };
    const day = 4 + (i % 4);
    visits.length = 0;
    const previousCount = hypot.mock.callCount();
    const best = oldSearch(run, day);
    assert.equal(hypot.mock.callCount() - previousCount, 225);
    const expectedVisits = visits.splice(0);
    const countBeforeRender = hypot.mock.callCount();
    render(day);
    assert.equal(hypot.mock.callCount(), countBeforeRender);
    assert.deepEqual(visits, expectedVisits);
    assert.equal(hint.hidden, !best);
    if (best) {
      found++;
      assert.match(
        hint.textContent,
        new RegExp(`^Snow visitor at ${best.x}, ${best.y}\\.`),
      );
    }
  }
  assert.ok(found > 0);
  assert.equal(hint.hidden, true);
});
