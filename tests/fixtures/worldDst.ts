import assert from "node:assert/strict";
import { createCampActions } from "@/adapters/campActions";
import type { Intent } from "@/adapters/storage/manifest";
import { openWorld } from "@/adapters/storage/world";
import { descentFor } from "@/adapters/worldActions";
import { createContentFixture } from "@/core/features/flags";

export const failpoints = [
  "candidate", "pending", "ticket", "damage", "frame", "manifest", "lost", "switch",
] as const;
type Fault = (typeof failpoints)[number];
const home = { era: "present", kind: "survivor" } as const;
const past = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const worldId = "dst";
const identity = (s: string) => s;

// Mulberry32. The virtual clock advances only when the driver schedules an operation.
function schedule(seed: number) {
  let state = seed >>> 0;
  let time = 0;
  function draw(n: number) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  }
  return { draw, now: () => time, tick: () => (time += 1 + draw(20)) };
}

export async function simulate(seed: number, trace: string[]) {
  const clock = schedule(seed);
  const disk = new Map<string, string>();
  const visited = new Set<Fault>();
  const step = (name: string) => trace.push(clock.tick() + ":" + name);
  let nonce = 0;
  let fault: Fault | undefined;
  let candidate = "";
  const storage = {
    getItem: (key: string) => disk.get(key) ?? null,
    removeItem: (key: string) => { disk.delete(key); },
    setItem(key: string, value: string) {
      const slot = /:[AB]$/.test(key);
      if (slot) candidate = key;
      if ((fault === "candidate" && slot) ||
          (fault === "pending" && key.endsWith(":pending")) ||
          (fault === "manifest" && key.endsWith(":manifest")))
        throw new Error("injected " + fault);
      disk.set(key, value);
      if (fault === "lost" && key.endsWith(":manifest")) throw new Error("lost ack");
    },
  };
  function page(enabled = false) {
    const world = { worldId };
    return openWorld({
      worldId, env: "dst", storage,
      flags: createContentFixture(world, enabled ? ["mechWeapon"] : [])(world),
      device: { unlockedHeroes: [], metaUnlocks: [] },
      codecs: { adventure: identity, survival: identity, forest: identity },
      exclusive: async work => work(() => {}),
      nonce: () => clock.now() + "." + ++nonce, freeze: () => () => {},
    });
  }

  step("create");
  let wood = 2 + clock.draw(9);
  const paid = String(wood - 1);
  await page().write({ kind: "create", shard: "survival", txId: "create", expectedRev: 0 }, String(wood));
  const unpaid = wood;
  let failure: unknown;
  let paidIntent: Intent | undefined;
  const camp = createCampActions({
    phase: "play", canReachCell: () => true,
    stockCanPay: () => wood > 0, stockPay: cost => { wood -= cost.wood; },
    serializeSave: () => String(wood),
  }, {
    worldId, frozen: false, presentDay: 1, fail: error => { failure = error; },
    get current() { return page().load().current; },
    async save(raw, commands) {
      paidIntent = { kind: "autosave", shard: "survival", expectedRev: 1, txId: "paid", commands };
      await page().write(paidIntent, raw);
      return true;
    },
  });
  const paidFaults = ["candidate", "pending", "manifest", "lost"] as const;
  fault = paidFaults[clock.draw(paidFaults.length)];
  step("repair:" + fault);
  assert.equal(await camp.repair("dais"), "failed");
  assert.equal(String(failure), fault === "lost" ? "Error: lost ack" : "Error: injected " + fault);
  assert.equal(wood, unpaid);
  // Restart from authoritative bytes. A lost acknowledgment already published the debit.
  const recovered = page().load();
  assert.equal(recovered.raw, fault === "lost" ? paid : String(unpaid));
  assert.equal(recovered.current?.rev, fault === "lost" ? 2 : 1);
  assert.equal(recovered.current?.receipts.length, 0);
  assert.equal(recovered.pending, null);
  wood = Number(recovered.raw);
  const published = fault === "lost";
  fault = undefined;
  step("repair+retry");
  assert.equal(await camp.repair("dais"), published ? "done" : "dais");
  assert.ok(paidIntent);
  const replay = await page().write(paidIntent, paid);
  assert.ok(replay.status === "committed" && replay.replayed);
  assert.equal(await camp.repair("dais"), "done");
  assert.equal(String(wood), paid);

  let expanded = false;
  const receipts: string[] = [];
  for (let leg = 0; leg < 4; leg++) {
    const back = leg % 2 === 1;
    const route = back ? { activeForm: past, targetForm: home } : { activeForm: home, targetForm: past };
    const enabled = !!clock.draw(2);
    const source = page(enabled);
    const before = source.load();
    const current = before.current;
    assert.ok(current && !before.pending && !before.blocked);
    const txId = "leg." + leg;
    const intent: Intent = {
      kind: "transfer", expectedRev: current.rev, txId,
      shard: back ? "survival" : "adventure",
      descent: descentFor(current, route, txId),
    };
    const candidateRaw = back ? paid : "trip." + clock.now();
    // The second departure is eligible for a slot. Exercise both toggle directions.
    fault = leg === 2 ? "switch" : failpoints[clock.draw(failpoints.length)];
    visited.add(fault);
    const destination = page(fault === "switch" ? !enabled : enabled);
    step(txId + ":" + fault + ":" + Number(enabled));
    const attempt = async () => {
      const tx = await page(enabled).write(intent, candidateRaw);
      assert.equal(tx.status, "staged");
      if (fault === "damage") disk.set(candidate, "damaged");
      const ticket = fault === "ticket" ? "wrong" : tx.ticket;
      const preview = destination.target(txId, ticket, current.rev);
      assert.equal(preview.status, "preview");
      await preview.confirm(fault !== "frame");
    };
    if (fault === "frame" || fault === "switch") await attempt();
    else {
      const reason = fault === "lost" ? /lost ack/ : fault === "ticket" ? /wrong transfer/ :
        fault === "damage" ? /damaged shard/ : new RegExp("injected " + fault);
      await assert.rejects(attempt(), reason);
    }
    const committed = fault === "lost" || fault === "switch";
    fault = undefined;
    if (!committed) {
      step("recover");
      const cold = page().load();
      assert.deepEqual(cold.current, current);
      assert.equal(cold.raw, before.raw);
      assert.equal(cold.blocked, false);
      if (cold.pending) await page().abort(cold.pending);
      await attempt();
    }
    step("replay");
    const retry = await page().write(intent, candidateRaw);
    assert.ok(retry.status === "committed" && retry.replayed);
    assert.equal(retry.receipt?.request.txId, txId);
    const after = page().load();
    const m = after.current;
    assert.ok(m && !after.blocked && after.pending === null);
    receipts.push(txId);
    assert.deepEqual(m.receipts.map(r => r.request.txId), receipts);
    assert.equal(after.raw, candidateRaw);
    assert.equal(m.rev, current.rev + 1);
    assert.equal(m.active, intent.shard);
    assert.deepEqual(m.activeForm, route.targetForm);
    assert.equal(m.cursor, after.journal.events.length);
    assert.equal(m.events.filter(e => e.kind === "present.dais_repaired").length, 1);
    assert.equal(m.relics.receipts.length, leg ? 1 : 0);
    if (leg === 2) expanded = enabled && import.meta.env.DEV;
    assert.equal(m.relics.capacity, expanded ? 2 : 1);
    if (!leg) {
      step("discover");
      await page().write({
        kind: "autosave", expectedRev: m.rev, shard: "adventure", txId: "plan",
        commands: [{ kind: "past.knowledge_discovered", commandId: "plan", worldId,
          presentDay: 1, zone: "valley", knowledgeId: "sluice", visualEcho: { canal: "damaged" } }],
      }, candidateRaw);
    }
  }
  const cold = page().load();
  assert.equal(cold.raw, paid);
  assert.equal(cold.current?.rev, 7);
  return { visited, disk };
}
