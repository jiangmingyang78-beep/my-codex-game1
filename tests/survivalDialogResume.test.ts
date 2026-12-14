import assert from "node:assert/strict";
import { bindInputCampPanels } from "@/survival/inputGameControls.js";
import { bindInputWorldDialogs } from "@/survival/inputWorldDialogs.js";
import { it } from "./fixtures/it";

class Control extends EventTarget {
  open = false;
  close() {
    // Browsers queue the close event separately from removing the open flag.
    this.open = false;
  }
  focus() {}
}

for (const [initial, dialogId, buttonId] of [
  ["pack", "packDialog", "closePack"],
  ["settings", "survivalSettingsDialog", "closeSurvivalSettings"],
]) {
  it(`${initial} resumes on click and ignores a delayed close after reopening`, () => {
    const controls = new Map<string, Control>();
    const $ = (id: string) => {
      if (!controls.has(id)) controls.set(id, new Control());
      return controls.get(id)!;
    };
    const state = { phase: initial };
    let cancellations = 0;
    const deps = {
      $, getState: () => state,
      setPhase: (phase: string) => { state.phase = phase; },
      cancelCraft: () => { cancellations++; },
      eat() {},
      openTechTree() {},
    };
    bindInputWorldDialogs(deps);
    bindInputCampPanels(deps, { getSurvivalCamp: () => ({ x: 0, y: 0 }), canReachCell: () => true });
    const dialog = $(dialogId);
    dialog.open = true;
    $(buttonId).dispatchEvent(new Event("click"));
    assert.equal(dialog.open, false);
    assert.equal(state.phase, "play");

    state.phase = initial;
    dialog.open = true;
    dialog.dispatchEvent(new Event("close"));
    assert.equal(state.phase, initial);
    assert.equal(cancellations, initial === "pack" ? 1 : 0);

    dialog.close();
    dialog.dispatchEvent(new Event("close"));
    assert.equal(state.phase, "play");
    assert.equal(cancellations, initial === "pack" ? 2 : 0);
  });
}
