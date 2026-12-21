import assert from "node:assert/strict";
import test from "node:test";
import { openWorld } from "@/adapters/storage/world";
import { descentFor } from "@/adapters/worldActions";

const home = { era: "present", kind: "survivor" };
const past = { era: "past", kind: "hero", heroId: "lin_tinder" };
const identity = raw => raw;
for (const enabled of [true, false]) {
  test(`slot expansion follows staging (${enabled} → ${!enabled}, PROD=${import.meta.env.PROD})`, async () => {
    if (process.env.NODE_ENV === "production") assert.equal(import.meta.env.PROD, true);
    const data = new Map();
    const page = mechWeapon => openWorld({
      worldId: "bank", env: "test", flags: { mechWeapon },
      device: { unlockedHeroes: [], metaUnlocks: [] },
      codecs: { adventure: identity, survival: identity, forest: identity },
      exclusive: work => Promise.resolve().then(() => work(() => {})), freeze: () => () => {},
      storage: {
        getItem: key => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
        removeItem: key => data.delete(key),
      },
    });
    async function travel(targetForm, txId) {
      const source = page(enabled);
      const { current } = source.load();
      const route = { activeForm: current.activeForm, targetForm };
      const intent = { kind: "transfer", shard: targetForm === past ? "adventure" : "survival",
        txId, expectedRev: current.rev, descent: descentFor(current, route, txId) };
      const { ticket, expectedRev } = await source.write(intent, txId);
      const destination = page(!enabled);
      await destination.target(txId, ticket, expectedRev).confirm(true);
      assert.equal(page(enabled).target(txId, ticket, expectedRev).replayed, true);
    }
    await page(enabled).write({ kind: "create", shard: "survival", txId: "new", expectedRev: 0 }, "new");
    await travel(past, "first");
    await page(enabled).write({ kind: "autosave", shard: "adventure", txId: "find", expectedRev: 2,
      commands: [{ worldId: "bank", zone: "valley", presentDay: 1, kind: "past.knowledge_discovered",
        commandId: "plans", knowledgeId: "sluice", visualEcho: { canal: "damaged" } }] }, "find");
    await travel(home, "back");
    assert.equal(page(enabled).load().current.relics.slots[0].itemId, "sluice_fragment");
    await travel(past, "second");
    const { current } = page(!enabled).load();
    const expand = enabled && !import.meta.env.PROD;
    assert.equal(current.relics.capacity, expand ? 2 : 1);
    assert.deepEqual(current.events.filter(e => e.kind === "present.expand").map(e => e.commandId),
      expand ? ["socket:second"] : []);
  });
}
