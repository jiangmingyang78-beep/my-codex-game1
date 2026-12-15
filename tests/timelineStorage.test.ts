import assert from "node:assert/strict";
import { test } from "node:test";
import { checkpoint, encode, decode } from "@/game/runtime/timeline/checkpoint";
import { openTimeline } from "@/game/runtime/timeline/session";
import { saveChecksum } from "@/core/rleSaveCodec";
import { initialMachine } from "@/timeline/descentMachine";
import { newWorld } from "@/timeline/events";
import type { StoragePort, LockPort } from "@/timeline/storagePort";

const device = { metaUnlocks: [], unlockedHeroes: [] };
const request = {
  txId: "tx",
  route: {
    activeForm: { era: "present", kind: "survivor" },
    targetForm: { era: "future", kind: "deer" },
  },
  relic: { kind: "acquire", itemId: "bud", instanceId: "i", slot: 0, txId: "tx" },
} as const;
const locks: LockPort = { withWorldLock: (_, work) => work() };

test("bad checksums, future schema, wrong worlds and forged ecology never cold-start", () => {
  const raw = encode(checkpoint(initialMachine(newWorld("w")), 1));
  for (const bad of ["{", null, raw.replace('"revision":1', '"revision":2')])
    assert.throws(() => decode("w", bad, device));
  assert.throws(() => decode("other", raw, device), /wrong world/);
  type Fixture = {
    version: number;
    revision: number;
    ecology: { zones: { valley: { cover: number } } };
    machine: { receipts: unknown[] };
  };
  const mutations: Array<(data: Fixture) => void> = [
    (data) => data.version++,
    (data) => data.ecology.zones.valley.cover++,
    (data) => (data.revision = 0),
    (data) => data.machine.receipts.push({ txId: "fake" }),
  ];
  for (const corrupt of mutations) {
    const { data } = JSON.parse(raw);
    corrupt(data);
    assert.throws(() =>
      decode("w", JSON.stringify({ data, checksum: saveChecksum(data) }), device),
    );
  }
});

for (const boundary of ["PREPARE", "STAGE", "COMMIT"]) {
  test("second crash during recovery after " + boundary + " preserves one settlement", async () => {
    let raw: string | null = null;
    const failures = [boundary, "RECOVERING"];
    const port: StoragePort = {
      async read(id) {
        return raw === null ? null : decode(id, raw, device);
      },
      async compareAndSwap(id, expected, next) {
        const current = await this.read(id);
        assert.equal(current?.revision ?? null, expected);
        raw = encode(next);
        if (next.machine.phase === failures[0]) {
          failures.shift();
          throw new Error("lost acknowledgement");
        }
        return true;
      },
    };
    const session = openTimeline("w", device, port, locks);
    await assert.rejects(session.descend(request, 1), /lost acknowledgement/);
    await assert.rejects(session.load(), /lost acknowledgement/);
    const recovered = await session.load();
    const committed = boundary === "COMMIT";
    assert.equal(recovered.machine.receipts.length, committed ? 1 : 0);
    const result = await session.descend(request, recovered.revision);
    assert.equal(result.replayed, committed);
    const final = await session.load();
    assert.equal(final.machine.relics.receipts.length, 1);
    assert.equal(final.machine.journal.events.length, 1);
    assert.equal(final.machine.relics.slots[0]?.itemId, "bud");
  });
}

test("CAS conflict stops without claiming that a write succeeded", async () => {
  const session = openTimeline(
    "w",
    device,
    { read: async () => null, compareAndSwap: async () => false },
    locks,
  );
  await assert.rejects(session.load(), /revision conflict/);
});
