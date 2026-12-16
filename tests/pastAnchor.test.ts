import assert from "node:assert/strict";
import test from "node:test";
import { cellarId, discovery, hasBlueprint } from "@/adapters/pastAnchor";
import { applyRunEventsToMeta, emptyMeta } from "@/core/meta";
import { createRun } from "@/core/run";
import { getSystems } from "@/core/systems";
import { interact, nearestInteractable } from "@/systems/world/interact";
import { commitDescent, dispatch, newWorld, restoreJournal } from "@/timeline/events";
import { visualEchoes } from "@/timeline/projections/visualEchoes";

const sys = getSystems();
const device = { metaUnlocks: [], unlockedHeroes: ["lin_tinder"] } as const;
const world = commitDescent(newWorld("a"), {
  txId: "leave_camp",
  route: {
    activeForm: { era: "present", kind: "survivor" },
    targetForm: { era: "past", kind: "hero", heroId: "lin_tinder" },
  },
}, device);
const cellar = sys.world.objects.get(cellarId)!;

test("Only an in-range inspection of the first ruin can reveal the sluice", () => {
  const run = createRun({ systems: sys, seed: 5 });
  assert.equal(cellar.regionId, "camp_edge");
  const distant = interact(run, sys, cellarId);
  assert.equal(discovery("a", 1, world.events, distant.events, run, sys), undefined);
  run.hero.x = cellar.x;
  run.hero.y = cellar.y;
  assert.equal(nearestInteractable(run, sys)?.id, cellarId);
  const other = interact(run, sys, "brook_clawed_cart");
  assert.equal(discovery("a", 1, world.events, other.events, run, sys), undefined);
  assert.equal(discovery("a", 1, world.events, [], run, sys), undefined);
});

test("Native inspection records one local echo, independent of inventory and device progress", () => {
  const run = createRun({ systems: sys, seed: 3 });
  const inventory = structuredClone(run.inventory);
  const pickups = [...run.collectedPickups];
  const meta = emptyMeta();
  const unlocks = [...meta.unlocks];
  run.hero.x = cellar.x;
  run.hero.y = cellar.y;
  const result = interact(run, sys);
  assert.ok(result.ok);
  applyRunEventsToMeta(meta, run, result.events);
  const command = discovery("a", 1, world.events, result.events, run, sys);
  assert.ok(command);
  assert.equal(command.commandId, "past.lin_old_cellar.sluice");
  const committed = dispatch(world, [command, command]);
  assert.equal(committed.events.length, world.events.length + 1);
  assert.deepEqual(visualEchoes(committed), { canal: "damaged" });
  const replay = restoreJournal("a", JSON.parse(JSON.stringify(committed.events)), device);
  assert.ok(hasBlueprint(replay.events));
  assert.equal(discovery("a", 7, replay.events, interact(run, sys).events, run, sys), undefined);
  assert.deepEqual(run.inventory, inventory);
  assert.deepEqual(run.collectedPickups, pickups);
  assert.deepEqual(meta.unlocks, unlocks);
  assert.equal(hasBlueprint(newWorld("b").events), false);
});
