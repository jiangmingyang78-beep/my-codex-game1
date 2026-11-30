import assert from "node:assert/strict";
import { CombatInputBuffer } from "@/game/feedback/InputBuffer";
import { it } from "./fixtures/it";
import { makeStepInput } from "./fixtures/testFactories";

it("buffered dash and interaction only require checks until consumed", () => {
  const buffer = new CombatInputBuffer();
  const idle = makeStepInput();
  const blocked = { canAttack: true, canDash: false, canInteract: false };
  assert.equal(buffer.hasPendingDash, false);
  assert.equal(buffer.hasPendingInteract, false);

  buffer.record({ ...idle, dashPressed: true, interactPressed: true }, 0);
  buffer.record(idle, 0);
  assert.equal(buffer.hasPendingDash, true);
  assert.equal(buffer.hasPendingInteract, true);
  assert.deepEqual(buffer.resolve(idle, blocked), idle);

  assert.deepEqual(buffer.resolve(idle, { ...blocked, canDash: true }), {
    ...idle,
    dashPressed: true,
  });
  assert.equal(buffer.hasPendingDash, false);
  assert.equal(buffer.hasPendingInteract, true);
  assert.deepEqual(buffer.resolve(idle, { ...blocked, canInteract: true }), {
    ...idle,
    interactPressed: true,
  });
  assert.equal(buffer.hasPendingInteract, false);
});

it("expired and cleared buffered inputs do not request another check", () => {
  const buffer = new CombatInputBuffer({ dashMs: 50, interactMs: 80 });
  const idle = makeStepInput();
  buffer.record({ ...idle, dashPressed: true, interactPressed: true }, 0);
  buffer.record(idle, 50);
  assert.equal(buffer.hasPendingDash, false);
  assert.equal(buffer.hasPendingInteract, true);
  buffer.clear();
  assert.equal(buffer.hasPendingInteract, false);
});
