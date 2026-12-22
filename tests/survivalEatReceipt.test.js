import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import test from "node:test";
import { freezeSource } from "@/adapters/storage/freeze";
import { setAudioMuted } from "@/audio/audioRuntime";
import { reserveVoice } from "@/audio/voiceBudget";
import { updatePlayerFeedback } from "@/core/playerFeedback";
import { EAT_RECEIPT_MS } from "@/survival/eatReceipt.js";
import { meal } from "./fixtures/eatReceipt";

for (const [cue, options, notes] of [
  ["heal", {}, [0, 0.16, 0.095]],
  ["cue", { hunger: 100 }, [0]],
  ["denied", { eggs: 0 }, [0, 0.09]],
]) {
  test(`first F restores only its ${cue} once without replaying gameplay`, async (t) => {
    const { key, run, messages } = meal(t, options);
    assert.equal(run.getContext(), undefined);
    const ctx = key("F");
    assert.equal(ctx.resumes, 1);
    assert.equal(ctx.started.length, 0);
    key("f", { repeat: true });
    run.sound("seal");
    run.sound("heal");
    await Promise.resolve();
    ctx.ready();
    ctx.currentTime = 1;
    ctx.ready();
    assert.deepEqual(ctx.started.map((s) => s.when), notes);
    assert.equal(messages.length, 1);
    assert.equal(run.survival.hunger, cue === "heal" ? 60 : options.hunger ?? 50);
    assert.equal(run.survival.stock.egg, cue === "cue" ? 1 : 0);
    assert.equal(getEventListeners(ctx, "statechange").length, 0);
  });
}

test("already running delivers immediately and never installs a retry", (t) => {
  const { key } = meal(t, { running: true });
  const ctx = key();
  assert.equal(ctx.started.length, 3);
  assert.equal(ctx.resumes, 0);
  ctx.currentTime = 1;
  ctx.ready();
  assert.equal(ctx.started.length, 3);
});

for (const [reason, interrupt] of Object.entries({
  blur: ({ win, run }) => {
    win.dispatchEvent(new Event("blur"));
    run.phase = "play";
  },
  mute: () => { setAudioMuted(true); setAudioMuted(false); },
  volume: () => { updatePlayerFeedback({ volume: 0 }); updatePlayerFeedback({ volume: 1 }); },
  pointer: ({ win }) => win.dispatchEvent(new Event("pointerdown")),
  slot: ({ key }) => key("1"),
  pause: ({ run }) => { run.phase = "paused"; },
  suspended: ({ run }) => { run.runtimeSuspended = true; },
  hidden: ({ doc }) => { doc.hidden = true; },
  freeze: ({ run }) => run.clearGameplayInput(),
  source: (_, t) => t.after(freezeSource()),
  reload: ({ run }) => { run.survival = { ...run.survival }; },
  mode: ({ run }) => { run.mode = "adventure"; },
})) {
  test(`pending meal is discarded on ${reason}`, (t) => {
    const f = meal(t);
    const ctx = f.key();
    assert.equal(getEventListeners(ctx, "statechange").length, 1);
    interrupt(f, t);
    ctx.ready();
    assert.equal(ctx.started.length, 0);
    assert.equal(getEventListeners(ctx, "statechange").length, 0);
    assert.equal(getEventListeners(f.win, "pointerdown").length, 0);
  });
}

test("expiration removes listeners even if resume never resolves", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { key } = meal(t);
  const ctx = key();
  t.mock.timers.tick(EAT_RECEIPT_MS + 1);
  assert.equal(getEventListeners(ctx, "statechange").length, 0);
  ctx.ready();
  assert.equal(ctx.started.length, 0);
});

test("late statechange cannot outrun a delayed timeout task", (t) => {
  const { key } = meal(t);
  const now = t.mock.method(performance, "now", () => 100);
  const ctx = key();
  now.mock.mockImplementation(() => 100 + EAT_RECEIPT_MS);
  ctx.ready();
  assert.equal(ctx.started.length, 0);
});

test("another F supersedes the first even on the same pending device", (t) => {
  const { key, messages } = meal(t);
  const ctx = key();
  key();
  assert.equal(messages.length, 2);
  ctx.ready();
  assert.deepEqual(ctx.started.map((s) => s.when), [0, 0.09]);
});

test("no result during crafting, other actions and unlisted cues cannot queue", (t) => {
  const { key, run } = meal(t);
  run.getCraftJob = () => true;
  const ctx = key();
  run.say("Other action", "heal");
  run.eat = () => run.say("Not food", "seal");
  key();
  ctx.ready();
  assert.equal(ctx.started.length, 0);
});

test("new audio context cannot inherit a closed device's receipt", async (t) => {
  const { key, run } = meal(t);
  const old = key();
  await old.close();
  run.unlockAudio();
  const next = run.getContext();
  assert.notEqual(old, next);
  old.ready();
  next.ready();
  assert.equal(old.started.length + next.started.length, 0);
});

test("a full voice budget drops the receipt permanently", (t) => {
  const { key, run } = meal(t);
  const ctx = key();
  ctx.state = "running";
  for (let i = 0; i < 12; i++) {
    run.sound("grass");
    ctx.currentTime += 0.05;
  }
  ctx.ready();
  assert.equal(ctx.started.length, 12);
  for (const source of ctx.started.splice(0)) source.onended();
  ctx.ready();
  assert.equal(ctx.started.length, 0);
});

test("muted first F still consumes food without creating a pending receipt", (t) => {
  const { key, run } = meal(t);
  setAudioMuted(true);
  assert.equal(key(), undefined);
  assert.equal(run.survival.hunger, 60);
  run.setMuted(false);
  const ctx = run.getContext();
  ctx.ready();
  assert.equal(ctx.started.length, 0);
});

test("a blueprint key stopped before window bubbling cancels the pending meal", (t) => {
  // Node EventTarget has no DOM ancestors. Deliver just the window capture phase.
  const capture = [];
  const add = EventTarget.prototype.addEventListener;
  t.mock.method(EventTarget.prototype, "addEventListener", function (type, fn, options) {
    if (type === "keydown" && this === globalThis.window && options?.capture)
      capture.push(fn);
    return add.call(this, type, fn, options);
  });
  const { key, messages } = meal(t);
  const ctx = key();
  for (const handle of capture) handle({ key: "ArrowDown", repeat: false });
  ctx.ready();
  assert.equal(ctx.started.length, 0);
  assert.equal(messages.length, 1);
});

test("a throttled heal lead drops the entire delayed phrase without retry", (t) => {
  const { key } = meal(t);
  const ctx = key();
  ctx.state = "running";
  // Only the lead is throttled. Both later notes still have capacity.
  const lead = reserveVoice(ctx, "heal/bell/0");
  assert.ok(lead);
  lead.release();
  ctx.currentTime += 0.02;
  ctx.ready();
  ctx.currentTime += 1;
  ctx.ready();
  assert.equal(ctx.started.length, 0);
});
