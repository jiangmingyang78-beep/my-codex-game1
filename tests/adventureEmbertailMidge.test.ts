import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureEmbertailMidge.json";
import { getTestSystems } from "./fixtures/testFactories";

test("The original two-position midge has a valid relay habitat and indexed silhouette", () => {
  const { world } = getTestSystems();
  assert.equal(world.objects.get(art.relayId)?.kind, "relay_socket");
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const rows of art.frames) {
    assert.equal(rows.length, 6);
    assert.ok(rows.every((row) => row.length === 9));
    assert.ok(
      [...rows.join("")].every(
        (key) => key === "." || Object.hasOwn(art.palette, key),
      ),
    );
  }
});
