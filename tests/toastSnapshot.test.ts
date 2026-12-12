import assert from "node:assert/strict";
import { uiStore } from "@/game/ui/store";
import { it } from "./fixtures/it";

it("eviction and late dismissals preserve previous toast snapshots", () => {
  uiStore.reset();
  let updates = 0;
  const unsubscribe = uiStore.subscribe(() => updates++);
  try {
    for (const text of ["one", "two", "three", "four"]) uiStore.toast(text);
    const before = uiStore.get();
    uiStore.toast("five");
    const after = uiStore.get();
    assert.deepEqual(before.toasts.map((t) => t.text), ["one", "two", "three", "four"]);
    assert.deepEqual(after.toasts.map((t) => t.text), ["two", "three", "four", "five"]);
    uiStore.dismissToast(before.toasts[0].id);
    assert.equal(uiStore.get(), after);
    assert.equal(updates, 5);
    uiStore.dismissToast(after.toasts[1].id);
    assert.equal(updates, 6);
    assert.equal(after.toasts.length, 4);
    assert.deepEqual(uiStore.get().toasts.map((t) => t.text), ["two", "four", "five"]);
  } finally {
    unsubscribe();
    uiStore.reset();
  }
});
