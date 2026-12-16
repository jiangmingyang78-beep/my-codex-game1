import assert from "node:assert/strict";
import test from "node:test";
import { getSystems } from "@/core";
import { resourceDetails } from "@/game/scenes/adventureResourceDetails";

test("Adventure resource inspection distinguishes finite, timed, dawn and ready nodes", () => {
  const sys = getSystems();
  const wood = sys.world.objects.get("camp_dawn_wood_1")!;
  const stone = sys.world.objects.get("camp_edge_stone_1")!;
  const peek = (node: typeof wood, renewals: number) =>
    resourceDetails(sys, node, { gathered: true, renewals }, (id) => id).rows.at(-1);
  assert.deepEqual(peek(wood, 0), ["Regrowth", "Can regrow at dawn"]);
  assert.deepEqual(peek(stone, 0), ["Regrowth", "Does not regrow"]);
  const timed = { ...wood, respawnCooldownSec: 30, renewalLimit: 2 };
  assert.deepEqual(peek(timed, 1), ["Regrowth", "Can regrow over time"]);
  assert.deepEqual(peek(timed, 2), ["Regrowth", "Does not regrow"]);
  assert.deepEqual(resourceDetails(sys, wood, undefined, (id) => id).rows, [
    ["Yield", "1"], ["State", "Ready to gather"], ["Regrowth", "Can regrow at dawn"],
  ]);
});
