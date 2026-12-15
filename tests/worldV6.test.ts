import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";
import { openWorld } from "@/adapters/storage/world";
import type { Intent } from "@/adapters/storage/manifest";
import type { Exclusive } from "@/adapters/storage/lock";

const device = { unlockedHeroes: [], metaUnlocks: [] };
const identity = (s: string) => s;
const codecs = { adventure: identity, forest: identity, survival: identity };
const instant: Exclusive = async (work) => work(() => {});
function fixture() {
  const map = new Map<string, string>();
  let fault = "";
  const storage = {
    getItem(k: string) {
      if (fault === "disabled") throw new DOMException("disabled", "SecurityError");
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (fault && k.endsWith(fault)) throw new DOMException("full", "QuotaExceededError");
      map.set(k, v);
      if (fault === "after" && k.endsWith(":manifest")) throw new Error("power loss");
    },
    removeItem(k: string) {
      map.delete(k);
    },
  };
  let freezes = 0;
  const page = (worldId = "w", env = "release", exclusive = instant) =>
    openWorld({
      worldId,
      env,
      device,
      codecs,
      storage,
      exclusive,
      freeze: () => {
        freezes++;
        return () => --freezes;
      },
    });
  return {
    map,
    page,
    fail: (key = "") => {
      fault = key;
    },
    frozen: () => freezes,
  };
}
const start: Intent = { kind: "create", shard: "survival", txId: "new", expectedRev: 0 };
const save = (expectedRev: number, txId = "save" + expectedRev): Intent => ({
  kind: "autosave",
  shard: "survival",
  expectedRev,
  txId,
});
const present = { kind: "survivor", era: "present" } as const;
const future = { kind: "deer", era: "future" } as const;
function move(expectedRev = 1, txId = "travel", back = false, first = true): Intent {
  return {
    kind: "transfer",
    expectedRev,
    txId,
    shard: back ? "survival" : "forest",
    descent: {
      txId,
      route: back ? { activeForm: future, targetForm: present } : { activeForm: present, targetForm: future },
      ...(first ? { relic: { kind: "acquire", slot: 0, instanceId: "bud", itemId: "seed", txId } } : {}),
    },
  };
}
async function staged() {
  const f = fixture(),
    source = f.page();
  await source.write(start, "source");
  const tx = await source.write(move(), "candidate");
  assert.equal(tx.status, "staged");
  assert.equal(f.frozen(), 1);
  return { ...f, tx, source };
}
test("v6 separates worlds, environments and inactive A/B slots", async () => {
  const { page, map } = fixture();
  const a = page("w:1"),
    b = page("1", "release:w"),
    c = page("w:1", "dev");
  for (const p of [a, b, c]) await p.write(start, "base");
  for (let rev = 1; rev <= 8; rev++) {
    await a.write(save(rev), "a" + rev);
    await b.write(save(rev), "b" + rev);
    assert.equal(a.load().raw, "a" + rev);
    assert.equal(c.load().raw, "base");
    assert.equal(b.load().raw, "b" + rev);
  }
  assert.equal([...map.keys()].filter((k) => /:survival:[AB]$/.test(k)).length, 5);
});
test("stale tab stays fenced even after reloading the new revision through the old handle", async () => {
  const { page } = fixture();
  const a = page(),
    b = page();
  await a.write(start, "base");
  b.load();
  const writes = await Promise.allSettled([a.write(save(1, "a"), "a"), b.write(save(1, "b"), "b")]);
  assert.equal(writes.filter((w) => w.status === "fulfilled").length, 1);
  assert.equal(b.load().raw, "a");
  await assert.rejects(b.write(save(2), "b"), /stale/);
  assert.equal(page().load().raw, "a");
});
for (const point of [":survival:B", ":pending", ":manifest", "disabled"]) {
  test("write failure preserves source at " + point, async () => {
    const f = fixture(),
      p = f.page();
    await p.write(start, "base");
    f.fail(point);
    await assert.rejects(p.write(save(1), "new"), {
      name: point === "disabled" ? "SecurityError" : "QuotaExceededError",
    });
    f.fail();
    assert.equal(f.frozen(), 0);
    const recovered = f.page().load();
    assert.equal(recovered.raw, "base");
    assert.equal(recovered.pending, null);
    assert.equal(recovered.current?.rev, 1);
  });
}
test("damaged candidate, wrong navigation and rejected first frame cannot award anything", async () => {
  const { page, map, tx, source } = await staged();
  const to = page();
  assert.throws(() => to.target("other", tx.ticket, 1));
  assert.throws(() => to.target(tx.txId, tx.ticket, 2));
  await assert.rejects(to.write(save(1), "old"), /pending/);
  const view = to.target(tx.txId, tx.ticket, 1);
  assert.equal(view.status, "preview");
  assert.equal(view.raw, "candidate");
  assert.ok(!("receipt" in view));
  const key = [...map.keys()].find((k) => k.endsWith(":forest:A"))!;
  map.set(key, "bad");
  assert.throws(() => to.target(tx.txId, tx.ticket, 1), /damaged/);
  await assert.rejects(view.confirm(true), /damaged/);
  assert.equal(source.load().raw, "source");
  const next = await source.write(move(), "good");
  assert.equal(next.status, "staged");
  await assert.rejects(view.confirm(true), /stale/);
  const preview = to.target(next.txId, next.ticket, 1);
  assert.equal(preview.status, "preview");
  await preview.confirm(false);
  assert.equal(page().load().current?.receipts.length, 0);
  assert.equal(source.load().raw, "source");
});
test("refresh between publication and card returns the original receipt once", async () => {
  const { page, tx, fail, source } = await staged();
  const view = page().target(tx.txId, tx.ticket, 1);
  assert.equal(view.status, "preview");
  fail("after");
  await assert.rejects(view.confirm(true), /power loss/);
  fail();
  const fresh = page();
  assert.equal(fresh.load().raw, "candidate");
  assert.equal(fresh.load().pending, null);
  const replay = fresh.target(tx.txId, tx.ticket, 1);
  assert.equal(replay.status, "committed");
  assert.equal(replay.replayed, true);
  assert.equal(replay.receipt?.relic?.itemId, "seed");
  assert.deepEqual(await fresh.write(move(), "candidate"), replay);
  await assert.rejects(source.write(save(2), "late"), /stale/);
  await assert.rejects(fresh.write(move(), "different"), /conflict/);
  const m = fresh.load().current!;
  assert.equal(m.cursor, 1);
  assert.equal(m.relics.receipts.length, 1);
  assert.equal(m.shards.survival?.rev, 1);
  assert.equal(m.shards.forest?.rev, 2);
});
test("lease lost after staging refuses publication and permits cold source recovery", async () => {
  const f = fixture();
  await f.page().write(start, "old");
  const lose: Exclusive = async (work) =>
    work(() => {
      if ([...f.map.entries()].some(([k, v]) => k.endsWith(":pending") && v.includes("travel")))
        throw new Error("lost");
    });
  await assert.rejects(f.page("w", "release", lose).write(move(), "bad"), /lost/);
  const p = f.page(),
    recovery = p.load();
  assert.equal(recovery.raw, "old");
  await p.abort(recovery.pending!);
  await p.write(save(1), "next");
  assert.equal(p.load().raw, "next");
});
test("seeded v6 read, save, transfer and crash sequences preserve one complete state", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.integer({ min: 0, max: 8 }), { minLength: 8, maxLength: 36 }),
      async (steps) => {
        const f = fixture();
        await f.page().write(start, "base");
        let raw = "base",
          rev = 1,
          count = 0;
        for (const [i, op] of steps.entries()) {
          const page = f.page(),
            back = !!(count % 2),
            next = "value" + i;
          if (op === 1) {
            await page.write({ ...save(rev), shard: back ? "forest" : "survival" }, next);
            raw = next;
            rev++;
          } else if (op === 2) {
            await assert.rejects(page.write(save(rev - 1, "stale"), next));
          } else if (op >= 3) {
            const tx = await page.write(move(rev, "tx" + i, back, count === 0), next);
            assert.equal(tx.status, "staged");
            const target = f.page(),
              view = target.target(tx.txId, tx.ticket, rev);
            assert.equal(view.status, "preview");
            if (op === 3) await f.page().abort(tx.ticket);
            if (op === 4) await view.confirm(false);
            if (op === 5) {
              f.fail(":manifest");
              await assert.rejects(view.confirm(true), { name: "QuotaExceededError" });
              f.fail();
            }
            if (op >= 6) {
              if (op === 6) {
                f.fail("after");
                await assert.rejects(view.confirm(true), /power loss/);
                f.fail();
              } else await view.confirm(true);
              assert.equal(f.page().target(tx.txId, tx.ticket, rev).status, "committed");
              rev++;
              count++;
              raw = next;
            }
          }
          const recovered = f.page().load(),
            m = recovered.current!;
          assert.equal(recovered.raw, raw);
          assert.equal(m.rev, rev);
          assert.equal(m.cursor, count);
          assert.equal(m.active, count % 2 ? "forest" : "survival");
          assert.equal(m.receipts.length, count);
          assert.equal(m.relics.receipts.length, Math.min(1, count));
          assert.equal(recovered.pending, null);
        }
      },
    ),
    { seed: 61028, numRuns: 50 },
  );
});

test("corrupt pending log keeps published state readable but refuses replacement", async () => {
  const { page, map } = await staged();
  const key = [...map.keys()].find((k) => k.endsWith(":pending"))!;
  map.set(key, "{corrupt");
  const fresh = page();
  assert.equal(fresh.load().blocked, true);
  assert.equal(fresh.load().raw, "source");
  await assert.rejects(fresh.write(save(1), "overwrite"));
  assert.equal(map.get(key), "{corrupt");
});

test("atomic cursor, transferred instance and receipt survive subsequent saves and retries", async () => {
  const { page } = fixture(),
    p = page();
  await p.write(start, "start");
  const command = {
    kind: "present.replant",
    zone: "valley",
    worldId: "w",
    commandId: "plant",
    presentDay: 2,
    amount: 5,
  } as const;
  const intent = { ...move(), commands: [command] };
  const staged = await p.write(intent, "destination");
  assert.equal(staged.status, "staged");
  const next = page();
  assert.equal(next.load().current?.cursor, 0);
  const view = next.target("travel", staged.ticket, 1);
  assert.equal(view.status, "preview");
  await view.confirm(true);
  await next.write({ ...save(2), shard: "forest" }, "latest");
  assert.equal((await next.write(intent, "destination")).status, "committed");
  const { raw, current } = page().load();
  assert.equal(raw, "latest");
  assert.equal(current?.cursor, 2);
  assert.equal(current?.relics.slots[0]?.instanceId, "bud");
  assert.equal(current?.receipts.length, 1);
});
