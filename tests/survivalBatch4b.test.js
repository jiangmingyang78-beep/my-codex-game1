import assert from "node:assert/strict";
import test from "node:test";

async function withCanvasDocument(fn) {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      toDataURL: () => "data:,",
      getContext: () => ({
        fillStyle: "",
        fillRect() {},
        getImageData: () => ({ data: new Uint8ClampedArray(64 * 64 * 4) }),
        putImageData() {},
      }),
    }),
  };
  try {
    return await fn();
  } finally {
    globalThis.document = prevDoc;
  }
}

test("adventureGear calculates values, stats, equip toggling, and chest tiers", async () => {
  await withCanvasDocument(async () => {
    const { itemValue, blessingText, createAdventureGear } = await import(
      "@/survival/adventureGear.js"
    );
    assert.equal(itemValue("guard", 0.18), "18%");
    assert.equal(itemValue("power", 1.25), 1.25);
    assert.equal(blessingText({ power: 0.4, guard: 0.18 }), "Attack +0.4 · Cut +18%");

    const els = new Map();
    const el = (id) => {
      if (!els.has(id)) els.set(id, { textContent: "", innerHTML: "", style: {} });
      return els.get(id);
    };
    const defineContent = (group, id, data) => ({
      contentId: `${group}:${id}`,
      name: id,
      ...data,
    });
    const defineContentGroup = (group, obj) =>
      Object.fromEntries(
        Object.entries(obj).map(([id, data]) => [id, defineContent(group, id, data)]),
      );
    const state = {
      mode: "adventure",
      tick: 0,
      enemies: [],
      lit: new Set(),
      player: { hp: 6, adventure: null },
    };
    const api = createAdventureGear({
      $: el,
      mini: { fillStyle: "", fillRect() {} },
      defineContent,
      defineContentGroup,
      commissionBoard: defineContent("site", "board", { x: 5, y: 15, type: "board" }),
      landmarks: [],
      getState: () => state,
      setPhase() {},
      say() {},
      sparks() {},
      renderHud() {},
      drawMini() {},
      inView: () => true,
      castShadow() {},
      shadow() {},
      sprite() {},
      rect() {},
      clearAdventureInput() {},
    });
    const gear = api.makeAdventureGear();
    state.player.adventure = gear;
    const armor = api.makeGearItem("leather", 2, "armor-1");
    gear.inventory.push(armor);
    api.recalcGear();
    assert.equal(api.maxHealth(), 6);
    api.equipItem("armor-1");
    assert.equal(gear.equipped.armor, "armor-1");
    assert.equal(api.maxHealth(), 7);
    api.equipItem(api.wornWeapon.id);
    assert.equal(gear.equipped.weapon, api.wornWeapon.id);
    api.equipItem("armor-1");
    assert.equal(gear.equipped.armor, null);

    const rolled = api.lootFrom(api.treasures.find((t) => t.tiers.length === 2), () => 0.99);
    assert.equal(rolled.tier, 1);
  });
});

test("campTechAndCraft handles stock payment, plan costs, and quickbar swaps", async () => {
  await withCanvasDocument(async () => {
    const { createCampTechAndCraft } = await import("@/survival/campTechAndCraft.js");
    const els = new Map();
    const el = (id) => {
      if (!els.has(id)) {
        els.set(id, {
          textContent: "",
          innerHTML: "",
          value: "",
          open: false,
          getContext: () => ({ clearRect() {}, fillRect() {}, drawImage() {} }),
        });
      }
      return els.get(id);
    };
    const survival = {
      stock: { wood: 3, stone: 1, coal: 0 },
      quickbar: [null, "stock:seed", "tool:can", "stock:wood", null],
    };
    const catalog = {
      "stock:wood": { id: "stock:wood", name: "Wood" },
      "stock:stone": { id: "stock:stone", name: "Stone" },
      "stock:coal": { id: "stock:coal", name: "Coal" },
      "stock:seed": { id: "stock:seed", name: "Seed" },
      "tool:can": { id: "tool:can", name: "Can" },
    };
    let phase = "pack";
    const api = createCampTechAndCraft({
      $: el,
      camp: { x: 6, y: 16 },
      getWell: () => ({ x: 5, y: 15 }),
      getSurvivalCamp: () => ({ x: 6, y: 16 }),
      stockLabels: { wood: "Wood", stone: "Stone", coal: "Coal", seed: "Seed" },
      basicStock: { wood: 3, stone: 1, coal: 0, seed: 4 },
      provisions: {},
      recipes: {},
      technologies: {},
      technologyBranches: [],
      wateringCanId: "tool:can",
      iceFishingLoot: { exchanges: {} },
      tuning: { fuelConsumptionMultiplier: 1 },
      contentId: (g, k) => `${g}:${k}`,
      getState: () => ({ mode: "survival", phase, survival, activeQuickSlot: 1 }),
      setPhase: (p) => {
        phase = p;
      },
      clearGameplayInput() {},
      canReachCell: () => true,
      drawBuildBounce() {},
      survivalViews: { buildCompleted() {} },
      invalidateHeatSources() {},
      setMessage() {},
      say() {},
      survivalHud() {},
      writeSave() {},
      quickSlotMarkup: () => "",
      quickItem: (id) => catalog[id],
      quickItemCount: (e) => (e?.id === "stock:wood" ? survival.stock.wood : 1),
      startAction() {},
      sound() {},
      sparks() {},
    });

    const torchPlan = { cost: { wood: 1, stone: 1 }, alternative: { wood: 1, coal: 1 } };
    assert.deepEqual(api.availablePlanCost(torchPlan), torchPlan.cost);
    survival.stock.coal = 1;
    assert.deepEqual(api.availablePlanCost(torchPlan), torchPlan.alternative);
    assert.equal(api.stockCanPay({ wood: 3, stone: 1 }), true);
    api.stockPay({ wood: 2, stone: 1 });
    assert.equal(survival.stock.wood, 1);
    assert.equal(api.costLabel({ wood: 2, stone: 1 }), "Wood ×2 · Stone ×1");
    assert.equal(api.editableQuickSlot(0), false);
    assert.equal(api.editableQuickSlot(1), true);
    api.assignQuickSlot(1, "tool:can");
    assert.deepEqual(survival.quickbar, [null, "tool:can", "stock:seed", "stock:wood", null]);
  });
});
