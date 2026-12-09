import assert from "node:assert/strict";
import test from "node:test";
import { createFarmActionDispatch } from "@/survival/farmActionDispatch.js";
import { saveRetryHelp } from "@/survival/saveWarning.js";

test("only successful Xirang treatment attempts a save, and the receipt reflects it", () => {
  const treated = { x: 4, y: 16 };
  const receipt = "Xirang Silt has stabilized the ground.";
  for (const saved of [true, false]) {
    const survival = {
      generationVersion: 5,
      myth: {},
      stock: { xirang_silt: 2 },
      plots: { 804: {} },
      builds: {},
    };
    const messages: string[] = [];
    let writes = 0;
    const dispatch = createFarmActionDispatch(
      {
        getState: () => ({ survival }),
        getCraftJob: () => null,
        nightGuests: () => [],
        examineSite: () => false,
        terrainTile: () => 1,
        cultivatedAt: () => null,
        heldQuickItem: () => ({ key: "xirang_silt" }),
        survivalHud() {},
        writeSave() {
          writes++;
          assert.equal(survival.stock.xirang_silt, 1);
          assert.deepEqual(survival.myth, { xirangTiles: { "4,16": true } });
          return saved;
        },
      },
      {},
      { canReachCell: () => true, say: (text: string) => messages.push(text) },
    );
    dispatch.actSurvival(treated, "hand");
    assert.equal(messages[0], saved ? receipt : `${receipt} ${saveRetryHelp}`);
    dispatch.actSurvival(treated, "hand");
    assert.match(messages[1], /tilled plot|already stabilized/);
    assert.equal(writes, 1);
    assert.equal(survival.stock.xirang_silt, 1);
  }
});
