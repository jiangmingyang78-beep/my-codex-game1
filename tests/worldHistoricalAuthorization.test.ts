import assert from "node:assert/strict";
import test from "node:test";
import { type Intent, pack } from "@/adapters/storage/manifest";
import { openWorld } from "@/adapters/storage/world";
import { restoreJournal } from "@/timeline/events";
import type { DeviceProgress, Route } from "@/timeline/types";

const present = { era: "present", kind: "survivor" } as const;
const past = { era: "past", kind: "hero", heroId: "gale_smith" } as const;
const unlocked = ["gale_smith"] as const;
const start = { kind: "create", expectedRev: 0, shard: "survival", txId: "new" } as const;
const id = "test";
const key = "emberwood:v6:release:test:manifest";
const toPast = { activeForm: present, targetForm: past } as const;
const toPresent = { activeForm: past, targetForm: present } as const;

function transfer(
  route: Route,
  expectedRev: number,
  txId: string,
): Extract<Intent, { kind: "transfer" }> {
  return {
    kind: "transfer",
    expectedRev,
    txId,
    shard: route.targetForm.era === "past" ? "adventure" : "survival",
    descent: { txId, route },
  };
}

function fixture() {
  const values = new Map<string, string>();
  let unlockedHeroes: DeviceProgress["unlockedHeroes"] = unlocked;
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  const identity = (value: string) => value;
  function open(worldId = id) {
    return openWorld({
      worldId,
      env: "release",
      device: () => ({ metaUnlocks: [], unlockedHeroes }),
      codecs: { adventure: identity, forest: identity, survival: identity },
      storage,
      inspectPast(raw, form) {
        assert.match(raw, /^gale_smith:/);
        assert.equal(form.heroId, "gale_smith");
      },
      exclusive: async (work) => work(() => {}),
      freeze: () => () => {},
    });
  }
  return {
    open,
    values,
    lose: () => { unlockedHeroes = []; },
    restore: () => { unlockedHeroes = unlocked; },
  };
}

test("Committed history survives lost hero unlocks while new choices require permission", async () => {
  const { open, values, lose, restore } = fixture();
  const departure = transfer(toPast, 1, "depart");
  const request = {
    ...departure,
    descent: {
      ...departure.descent,
      relic: { kind: "acquire", slot: 0, instanceId: "token", itemId: "sluice_fragment", txId: "depart" },
    },
  } as const;
  const world = open();
  await world.write(start, "camp");
  const staged = await world.write(request, "gale_smith:hero");
  assert.equal(staged.status, "staged");
  const stagedView = world.target(staged.txId, staged.ticket, 1);
  assert.equal(stagedView.status, "preview");
  const confirmed = await stagedView.confirm(true);
  assert.ok("status" in confirmed);
  assert.equal(confirmed.status, "committed");

  lose();
  const before = [...values];
  const resumed = open();
  const active = resumed.load();
  assert.equal(active.raw, "gale_smith:hero");
  assert.deepEqual(active.current?.activeForm, past);
  assert.deepEqual(active.current?.receipts[0], confirmed.receipt);
  assert.deepEqual(await resumed.write(request, "gale_smith:hero"), { ...confirmed, replayed: true });
  assert.deepEqual([...values], before);

  await resumed.write({
    kind: "autosave",
    shard: "adventure",
    expectedRev: 2,
    txId: "checkpoint",
    commands: [{
      kind: "past.knowledge_discovered",
      commandId: "plans",
      worldId: id,
      zone: "valley",
      presentDay: 1,
      knowledgeId: "sluice",
      visualEcho: { canal: "damaged" },
    }],
  }, "gale_smith:hero with plans");
  const returning = await resumed.write(transfer(toPresent, 3, "return"), "camp");
  assert.equal(returning.status, "staged");
  const returningView = resumed.target(returning.txId, returning.ticket, 3);
  assert.equal(returningView.status, "preview");
  await returningView.confirm(true);

  const campWorld = open();
  const camp = campWorld.load();
  assert.equal(camp.raw, "camp");
  assert.deepEqual(camp.current?.activeForm, present);
  assert.equal(camp.current?.receipts.length, 2);
  assert.equal(camp.current?.events[1].kind, "past.knowledge_discovered");
  assert.equal(camp.current?.relics.slots[0]?.itemId, "sluice_fragment");
  assert.equal(campWorld.exportShard("adventure"), "gale_smith:hero with plans");
  const saved = [...values];
  const next = transfer(toPast, 4, "another-trip");
  assert.equal(campWorld.canResumePast(past), true);
  await assert.rejects(campWorld.write(next, "gale_smith:replacement"), /locked hero/);
  assert.deepEqual([...values], saved);

  const other = open("another-world");
  await other.write(start, "camp");
  assert.equal(other.canResumePast(past), false);
  await assert.rejects(other.write(transfer(toPast, 1, "fresh-choice"), "gale_smith:hero"), /locked hero/);

  const resumedTrip = await campWorld.write(next, "gale_smith:hero with plans");
  assert.equal(resumedTrip.status, "staged");
  const resumedTripView = campWorld.target(resumedTrip.txId, resumedTrip.ticket, 4);
  assert.equal(resumedTripView.status, "preview");
  await resumedTripView.confirm(true);
  assert.equal(campWorld.load().raw, "gale_smith:hero with plans");

  restore();
  assert.equal((await other.write(transfer(toPast, 1, "fresh-choice"), "gale_smith:hero")).status, "staged");
});

test("A staged hero choice cannot publish after authorization is lost", async () => {
  const { open, values, lose } = fixture();
  const world = open();
  await world.write(start, "camp");
  const staged = await world.write(transfer(toPast, 1, "depart"), "gale_smith:hero");
  assert.equal(staged.status, "staged");
  const view = open().target(staged.txId, staged.ticket, 1);
  assert.equal(view.status, "preview");

  lose();
  assert.equal(open().canResumePast(past), false);
  const original = values.get(key);
  assert.throws(() => open().target(staged.txId, staged.ticket, 1), /locked hero/);
  await assert.rejects(view.confirm(true), /locked hero/);
  assert.equal(values.get(key), original);
  assert.equal(open().load().pending, null);
  assert.equal(open().load().raw, "camp");
});

test("Restoring committed history still rejects an unknown hero with a valid checksum", async () => {
  const { open, values, lose } = fixture();
  const world = open();
  await world.write(start, "camp");
  const staged = await world.write(transfer(toPast, 1, "depart"), "gale_smith:hero");
  assert.equal(staged.status, "staged");
  const stagedView = world.target(staged.txId, staged.ticket, 1);
  assert.equal(stagedView.status, "preview");
  await stagedView.confirm(true);

  lose();
  const { data } = JSON.parse(values.get(key)!);
  data.events[0].request.route.targetForm.heroId = "unknown";
  const damaged = pack(key, data);
  values.set(key, damaged);
  assert.throws(() => open().load(), /batch chain/);
  assert.throws(() => restoreJournal(id, data.events), /unknown hero/);
  assert.equal(values.get(key), damaged);
});
