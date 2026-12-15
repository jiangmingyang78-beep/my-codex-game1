import assert from "node:assert/strict";
import test from "node:test";
import { roomInSyncedPack, syncPack } from "@/systems/survival/packStorage.ts";

const original = Object.getOwnPropertyDescriptor(globalThis, "document");
if (!original)
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        width: 0,
        height: 0,
        toDataURL: () => "data:,",
        getContext: () => ({
          fillRect() {},
          strokeRect() {},
          drawImage() {},
          getImageData: (_x, _y, w, h) => ({
            data: new Uint8ClampedArray(w * h * 4),
          }),
          putImageData() {},
        }),
      }),
    },
  });
const { createPackTransfer } = await import(
  "@/survival/packTransfer.js"
).finally(() => {
  if (!original) Reflect.deleteProperty(globalThis, "document");
});

function withdrawal(remaining, saved = []) {
  const stock = { wood: 47 * 99, wool: 99 - remaining, stone: 0 };
  const layout = syncPack(saved, stock, 48, 99);
  let checks = 0;
  layout.entries = () => {
    checks++;
    return Array.prototype.entries.call(layout);
  };
  const chest = { wool: 99, stone: 99 };
  const warnings = [];
  let saves = 0;
  const survival = {
    stock,
    packSlots: layout,
    facilityStates: { 804: { stock: chest } },
    builds: { 804: "jianzhu-0012" },
  };
  const transfer = createPackTransfer({
    getState: () => ({ phase: "pack", survival }),
    getStorageId: () => 804,
    getCraftJob: () => null,
    slotsFor: () => layout,
    changed: () => saves++,
    warn: (msg) => warnings.push(msg),
  });
  return {
    stock,
    chest,
    warnings,
    take: (id) => transfer(id, false),
    checks: () => checks,
    saves: () => saves,
  };
}

test("withdrawal refuses unavailable space without rebuilding a pack for every amount", () => {
  const trial = withdrawal(0);
  trial.take("stone");
  assert.equal(trial.chest.stone, 99);
  assert.equal(trial.stock.stone, 0);
  assert.equal(trial.saves(), 0);
  assert.match(trial.warnings[0], /Pack is full/);
  assert.equal(trial.checks(), 0);
});

test("withdrawal still takes the largest amount that fits in a partial stack", () => {
  for (const available of [1, 2, 3, 17, 48, 66, 97, 98, 99]) {
    const trial = withdrawal(available, [null, { id: "wool", count: 1 }]);
    trial.take("wool");
    assert.equal(trial.stock.wool, 99);
    assert.equal(trial.chest.wool, 99 - available || undefined);
    assert.equal(trial.saves(), 1);
    assert.equal(trial.warnings.length, 0);
    assert.ok(trial.checks() <= 8);
  }
});

test("direct room matches old withdrawal trials for normalized layouts", () => {
  const ids = ["wood", "wool", "stone", "fiber"];
  const slots = 12;
  const limit = 99;
  let seed = 29185103;
  function next(cap) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % cap;
  }
  let overflow = 0;
  let partial = 0;
  for (let fixture = 0; fixture < 200; fixture++) {
    const stock = Object.fromEntries(ids.map((id) => [id, next(330)]));
    const saved = Array.from({ length: next(15) }, () =>
      next(4) ? { id: ids[next(ids.length)], count: 1 + next(limit) } : null,
    );
    const layout = syncPack(saved, stock, slots, limit);
    if (layout.length > slots) overflow++;
    for (const id of ids) {
      const fits = (n) =>
        syncPack(layout, { ...stock, [id]: stock[id] + n }, slots, limit)
          .length <= slots;
      for (const requested of [1, 7, 27, 64, 99]) {
        let low = 0;
        let high = requested;
        while (low < high) {
          const probe = Math.ceil((low + high) / 2);
          if (fits(probe)) low = probe;
          else high = probe - 1;
        }
        if (low > 0 && low < requested) partial++;
        assert.equal(
          Math.min(requested, roomInSyncedPack(layout, id, slots, limit)),
          low,
          JSON.stringify({ fixture, requested, id }),
        );
      }
    }
  }
  assert.ok(overflow > 0);
  assert.ok(partial > 0);
});
