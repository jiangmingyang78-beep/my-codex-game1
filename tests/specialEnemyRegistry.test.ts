import assert from "node:assert/strict";
import { ADVENTURE_SPECIAL_IDS } from "@/core/specialEnemyIds";
import {
  getAdventureSpecial,
  listAdventureSpecialIds,
} from "@/entities/adventureSpecialEnemies";
import { it } from "./fixtures/it";

it("Every validated special-enemy ID resolves to its registered behavior", () => {
  assert.equal(new Set(ADVENTURE_SPECIAL_IDS).size, ADVENTURE_SPECIAL_IDS.length);
  for (const id of ADVENTURE_SPECIAL_IDS) {
    assert.equal(getAdventureSpecial(id)?.id, id);
    assert.equal(getAdventureSpecial("enemy_alias", id)?.id, id);
  }
  assert.equal(getAdventureSpecial("unknown"), undefined);
  assert.equal(getAdventureSpecial("coal_shade", "unknown")?.id, "coal_shade");
});

it("The compatibility listing cannot mutate the validation IDs or registry", () => {
  assert.ok(Object.isFrozen(ADVENTURE_SPECIAL_IDS));
  const ids = listAdventureSpecialIds();
  assert.deepEqual(ids, ADVENTURE_SPECIAL_IDS);
  ids.length = 0;
  assert.deepEqual(listAdventureSpecialIds(), ADVENTURE_SPECIAL_IDS);
  assert.equal(getAdventureSpecial("front_shield")?.id, "front_shield");
});
