import assert from "node:assert/strict";
import { test } from "node:test";
import { freshForest, rocks } from "@/features/forestEdge/sim/state";
import { isWater, passable } from "@/features/forestEdge/sim/terrain";
import { drawRidgethreadLizard } from "@/features/forestEdge/view/ridgethreadLizard";

test("South ridge lizard has a daytime basking window and never changes simulation", () => {
  const forest = freshForest();
  const rock = { x: 29, y: 18 };
  assert.ok(rocks.some(({ x, y }) => x === rock.x && y === rock.y));
  assert.equal(isWater(rock.x, rock.y), false);
  assert.equal(passable(forest, rock), false, "original rock collision");
  const sample = (minute: number, tick: number) => {
    forest.minute = minute;
    const before = JSON.stringify(forest);
    const pixels: unknown[] = [];
    drawRidgethreadLizard((...args) => pixels.push(args), forest, tick);
    assert.equal(JSON.stringify(forest), before);
    return pixels;
  };
  assert.deepEqual(sample(539, 0), []);
  const still = sample(540, 0);
  assert.ok(still.length > 15);
  assert.deepEqual(sample(959, 0), still);
  assert.notDeepEqual(sample(725, 4), still);
  assert.deepEqual(sample(725, 4.25), still);
  assert.deepEqual(sample(960, 0), []);
});
