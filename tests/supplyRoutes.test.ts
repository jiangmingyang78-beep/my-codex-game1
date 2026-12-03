import assert from "node:assert/strict";
import { readSupplyLedger, settleSupplyOrder, supplyOffers } from "@/systems/survival/supplyRoutes";
import { it } from "./fixtures/it";

it("Caravans rotate daily, with one delivery shared between routes and three independent ranks", () => {
  let ledger = readSupplyLedger();
  const stock: Record<string, number> = {};
  for (let day = 1; day <= 7; day++) {
    const [hearth, ridge] = supplyOffers(42, day, ledger);
    assert.equal(hearth.rank, day <= 2 ? 1 : day <= 5 ? 2 : 3);
    assert.equal(ridge.rank, 1);
    assert.notEqual(ridge.order.name, supplyOffers(42, day + 1, ledger)[1].order.name);
    const before = structuredClone(ledger);
    assert.equal(settleSupplyOrder(42, day, ledger, {}, hearth.id), null);
    assert.deepEqual(ledger, before);
    Object.assign(stock, hearth.order.cost);
    const original = { ...stock };
    assert.ok(settleSupplyOrder(42, day, ledger, stock, hearth.id));
    for (const item of new Set([...Object.keys(hearth.order.cost), ...Object.keys(hearth.order.reward)])) {
      assert.equal(stock[item], (original[item] ?? 0) - (hearth.order.cost[item] ?? 0) + (hearth.order.reward[item] ?? 0));
    }
    ledger = readSupplyLedger(JSON.parse(JSON.stringify(ledger)));
    const paid = { ...stock };
    assert.equal(settleSupplyOrder(42, day, ledger, stock, ridge.id), null);
    assert.deepEqual(stock, paid);
  }
});

it("Classic saves start with both caravans and only retain valid route counts", () => {
  assert.deepEqual(readSupplyLedger(), {lastDay: 0, deliveries: {hearth: 0, ridge: 0}});
  const ledger = readSupplyLedger({lastDay: 10, deliveries: {hearth: -1, ridge: 2, drift: 99}});
  assert.deepEqual(ledger, {lastDay: 10, deliveries: {hearth: 0, ridge: 2}});
  assert.deepEqual(supplyOffers(0, 11, ledger).map(o => o.rank), [1, 2]);
  assert.equal(settleSupplyOrder(0, 9, ledger, {}, "ridge"), null);
});
