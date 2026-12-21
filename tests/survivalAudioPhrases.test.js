import assert from "node:assert/strict";
import test from "node:test";
import { createSurvivalAudio } from "@/survival/audio.js";
import { FakeContext, installAudio } from "./audio/fakeAudio";

class PhraseContext extends FakeContext {
  createBufferSource() {
    const source = super.createBufferSource();
    source.start = (when) => {
      if (this.failNext) {
        this.failNext = false;
        throw new Error("Cannot start lead");
      }
      source.when = when;
      this.started.push(source);
    };
    return source;
  }
}

function setup(t) {
  installAudio(t, PhraseContext);
  const audio = createSurvivalAudio({ clamp: (n) => n, isMuted: () => false });
  audio.unlockAudio();
  return { sound: audio.sound, ctx: audio.getContext() };
}

for (const [cue, delays] of Object.entries({
  heal: [0, 0.095, 0.16],
  seal: [0, 0.095, 0.2, 0.29],
  denied: [0, 0.09],
  win: [0, 0.135, 0.27, 0.48],
})) {
  test(`${cue} schedules each note at its original delay`, (t) => {
    const { sound, ctx } = setup(t);
    sound(cue);
    assert.deepEqual(ctx.started.map((s) => s.when).sort((a, b) => a - b), delays);
  });

  test(`${cue} gives the last voice to the lead and never plays an orphan tail`, (t) => {
    const { sound, ctx } = setup(t);
    for (let i = 0; i < 11; i++) {
      sound("grass");
      ctx.currentTime += 0.05;
    }
    sound(cue);
    assert.equal(ctx.started.length, 12);
    assert.equal(ctx.started.at(-1).when, ctx.currentTime);
    for (const source of ctx.started.splice(0)) source.onended();
    sound(cue);
    assert.equal(ctx.started.length, 0);
    ctx.currentTime += 0.05;
    sound(cue);
    assert.equal(ctx.started.length, delays.length);
  });
}

for (const [cue, chimeDelay] of [["heal", 0.16], ["seal", 0.29]]) {
  test(`${cue} reserves bell and chime before any repeated bell`, (t) => {
    const { sound, ctx } = setup(t);
    for (let i = 0; i < 10; i++) {
      sound("grass");
      ctx.currentTime += 0.05;
    }
    sound(cue);
    assert.equal(ctx.started.length, 12);
    const [bell, chime] = ctx.started.slice(10);
    assert.equal(bell.when, ctx.currentTime);
    assert.equal(chime.when, ctx.currentTime + chimeDelay);
    assert.notEqual(bell.buffer, chime.buffer);
  });
}

test("A failed lead start cancels the rest of the phrase", (t) => {
  const { sound, ctx } = setup(t);
  ctx.failNext = true;
  sound("seal");
  assert.equal(ctx.started.length, 0);
});
