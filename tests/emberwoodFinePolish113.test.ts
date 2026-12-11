import assert from "node:assert/strict";
import { test } from "node:test";
import { loadGameData } from "@/core/gameData";
import art from "@/data/adventureSilverseamLonghorn.json";
import { noteIsOld, recordNote } from "@/features/forestEdge/sim/fieldNotes";
import { freshForest } from "@/features/forestEdge/sim/state";
import { survivalEnemyDetails } from "@/survival/survivalEnemyDetails.js";
import { survivalEnemyLoot } from "@/systems/survival/frontierEcology";
import { regionIdAt } from "@/systems/world/collision";
import { getWorld } from "@/systems/world/worldGen";
import { TILE } from "@/systems/world/worldTypes";

test("a field note is still current at three hours, but not after or on a new day", () => {
  const state = freshForest();
  recordNote(state, "weir", state.player, "Reed Weir");
  const note = state.water.notes.weir;
  assert.equal(noteIsOld(state, note), false);
  state.minute = note.minute + 180;
  assert.equal(noteIsOld(state, note), false);
  state.minute++;
  assert.equal(noteIsOld(state, note), true);
  state.day++;
  state.minute = note.minute;
  assert.equal(noteIsOld(state, note), true);
  assert.equal(note.label, "Reed Weir");
});

test("Survival drop copy preserves the live table counts, guaranteed and additional chance wording", () => {
  const enemy = {
    enemyId: "example",
    hp: 5,
    max: 5,
    _def: { name: "Example" },
  };
  const run = {
    enemies: [enemy],
    stockLabels: { fur: "Fur", wood: "Wood" },
    contentEntry: () => ({ name: "Health Pickup" }),
  };
  const details = (hp: number) =>
    survivalEnemyDetails(
      run,
      { enemyDrops: () => survivalEnemyLoot(hp).rows },
      enemy,
    )?.rows;
  assert.deepEqual(details(4)?.slice(1), [["Wood", "×1 · Guaranteed drop"]]);
  assert.deepEqual(details(5)?.slice(1), [
    ["Fur", "×1 · Guaranteed drop"],
    ["Health Pickup", "×1 · Guaranteed drop"],
  ]);
  assert.deepEqual(
    survivalEnemyDetails(
      run,
      { enemyDrops: () => [{ id: "fur", count: 2, chance: 0.125 }] },
      enemy,
    )?.rows[1],
    ["Fur", "×2 · 12.5% drop chance"],
  );
});

test("the Silverseam's two original frames register on a snowy Old Mill tree margin", () => {
  const world = getWorld(loadGameData());
  const [x, y] = art.edge;
  const offset = y * world.widthTiles + x;
  assert.equal(world.tiles[offset], TILE.snow);
  assert.equal(world.tiles[offset - world.widthTiles], TILE.tree);
  assert.equal(
    regionIdAt(world, (x + 0.5) * world.tileSize, (y + 0.75) * world.tileSize),
    art.region,
  );
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    for (const row of frame) {
      assert.equal(row.length, 15);
      assert.ok(
        [...row].every(
          (pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
        ),
      );
    }
  }
});
