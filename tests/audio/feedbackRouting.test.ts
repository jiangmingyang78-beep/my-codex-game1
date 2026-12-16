import assert from "node:assert/strict";
import test from "node:test";
import { runningAudioMix, isAudioMuted } from "@/audio/audioRuntime";
import { InkAudioEngine } from "@/features/ink/view/fx/inkAudio";
import { playSfx, toggleMuted } from "@/game/audio/sfx";
import { SurvivalWind } from "@/game/audio/survivalWind";
import { runningAudioContext, unlockAudioContext } from "@/game/audio/zzfx";
import { createSurvivalAudio } from "@/survival/audio.js";
import { type FakeContext, type FakeNode, installAudio } from "./fakeAudio";

function reaches(source: FakeNode, target: AudioNode) {
  let current: FakeNode | undefined = source;
  while (current && current !== (target as unknown as FakeNode))
    current = current.output;
  return !!current;
}

test("Adventure, ink, and Survival route into one mix and respect both mute controls", (t) => {
  installAudio(t);
  const survival = createSurvivalAudio({
    isMuted: () => false,
    clamp: (n: number) => n,
  });
  const ink = new InkAudioEngine();
  playSfx("harvestPop");
  survival.sound("swing");
  ink.syncStage(4);
  assert.equal(runningAudioContext(), undefined);
  unlockAudioContext();
  survival.unlockAudio();
  const mix = runningAudioMix()!;
  const ctx = mix.context as unknown as FakeContext;
  assert.equal(survival.getContext(), mix.context);
  playSfx("harvestPop");
  survival.sound("swing");
  assert.equal(ctx.started.length, 2);
  for (const source of ctx.started) assert.ok(reaches(source, mix.sfxGain));
  ink.syncStage(4);
  const wind = new SurvivalWind();
  wind.sync(survival.getContext(), survival.getMix(), 1);
  assert.equal(ctx.started.length, 4);
  for (const source of ctx.started.slice(2)) {
    assert.ok(reaches(source, mix.ambienceGain));
    assert.ok(!reaches(source, mix.sfxGain));
  }
  const envelope = ctx.started[3].output!.output!.output!;
  assert.equal(envelope.gain.value, 0.11);
  assert.equal(envelope.output!.gain.value, 0.82);
  assert.equal(envelope.output!.output, mix.ambienceGain);
  wind.sync(survival.getContext(), survival.getMix(), 0.3);
  assert.equal(envelope.gain.value * envelope.output!.gain.value, 0.033 * 0.82);
  ink.destroy();
  assert.ok(reaches(ctx.started[3], mix.master));
  survival.setMuted(true);
  assert.equal(isAudioMuted(), true);
  playSfx("bowRelease");
  assert.equal(ctx.started.length, 4);
  toggleMuted();
  assert.equal(isAudioMuted(), false);
  survival.sound("bowRelease");
  assert.equal(ctx.started.length, 5);
  toggleMuted();
  survival.sound("stone");
  assert.equal(ctx.started.length, 5);
  survival.setMuted(false);
  assert.equal(isAudioMuted(), false);
});
