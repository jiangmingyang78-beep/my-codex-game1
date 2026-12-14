import assert from "node:assert/strict";
import test from "node:test";
import {
  bindAudioUnlock,
  isAudioMuted,
  lifecycleAudioContext,
  runningAudioContext,
  runningAudioMix,
  setAudioMuted,
  unlockAudioContext,
  withSoundEffect,
} from "@/audio/audioRuntime";
import { MUTE_STORAGE_KEY } from "@/game/config";
import { bindPageLifecycle } from "@/game/runtime/pageLifecycle";
import { FakeContext, FakeNode, installAudio } from "./fakeAudio";

test("one gesture creates three independent buses, one master and one limiter", async (t) => {
  let created = 0;
  const { win, storage } = installAudio(
    t,
    class extends FakeContext {
      constructor() {
        super();
        created++;
      }
    },
  );
  const release = bindAudioUnlock();
  const second = bindAudioUnlock();
  release();
  release();
  assert.equal(created, 0);
  assert.equal(runningAudioMix(), undefined);
  win.dispatchEvent(new Event("pointerdown"));
  win.dispatchEvent(new Event("keydown"));
  unlockAudioContext();
  assert.equal(created, 1);
  const mix = runningAudioMix()!;
  const ctx = mix.context as unknown as FakeContext;
  const buses = [mix.sfxGain, mix.musicGain, mix.ambienceGain];
  assert.equal(new Set(buses).size, 3);
  for (const bus of buses)
    assert.equal((bus as unknown as FakeNode).output, mix.master);
  assert.equal((mix.master as unknown as FakeNode).output, ctx.limiter);
  assert.equal(ctx.limiter.output, ctx.destination);
  mix.musicGain.gain.value = 0.4;
  const initial = mix.master.gain.value;
  setAudioMuted(true);
  assert.equal(storage.get(MUTE_STORAGE_KEY), "1");
  assert.equal(isAudioMuted(), true);
  assert.equal(mix.master.gain.value, 0);
  withSoundEffect(() => {
    throw new Error("unavailable");
  });
  setAudioMuted(false);
  assert.equal(mix.master.gain.value, initial);
  assert.equal(mix.musicGain.gain.value, 0.4);
  assert.equal(mix.sfxGain.gain.value, 1);
  assert.equal(mix.ambienceGain.gain.value, 1);
  await ctx.close();
  second();
  win.dispatchEvent(new Event("touchstart"));
  assert.equal(created, 1);
  unlockAudioContext();
  assert.equal(created, 2);
  assert.notEqual(runningAudioContext(), mix.context);
});

test("missing devices, unavailable storage, partial graphs and failed playback are silent", (t) => {
  const { win } = installAudio(t);
  Object.defineProperty(win, "localStorage", {
    get() {
      throw new Error("private");
    },
  });
  setAudioMuted(true);
  assert.equal(isAudioMuted(), true);
  setAudioMuted(false);
  Reflect.deleteProperty(win, "AudioContext");
  unlockAudioContext();
  assert.equal(lifecycleAudioContext(), undefined);
  win.AudioContext = class extends FakeContext {
    constructor() {
      super();
      throw new Error("no device");
    }
  };
  unlockAudioContext();
  assert.equal(runningAudioContext(), undefined);
  win.AudioContext = class extends FakeContext {
    createGain(): never {
      throw new Error("node");
    }
  };
  unlockAudioContext();
  assert.equal(lifecycleAudioContext(), undefined);
  win.AudioContext = FakeContext;
  unlockAudioContext();
  let called = 0;
  withSoundEffect(() => {
    called++;
    throw new Error("device lost");
  });
  assert.equal(called, 1);
});

test("prefixed context coalesces a pending resume and retries a rejected gesture", async (t) => {
  const { win } = installAudio(t);
  Reflect.deleteProperty(win, "AudioContext");
  Reflect.set(
    win,
    "webkitAudioContext",
    class extends FakeContext {
      state: AudioContextState = "suspended";
      async resume() {
        if (!this.resumes) {
          this.resumes++;
          throw new Error("denied");
        }
        await super.resume();
      }
    },
  );
  unlockAudioContext();
  unlockAudioContext();
  const ctx = lifecycleAudioContext() as unknown as FakeContext;
  assert.equal(ctx.resumes, 1);
  assert.equal(runningAudioContext(), undefined);
  await Promise.resolve();
  unlockAudioContext();
  assert.equal(ctx.resumes, 2);
  assert.equal(runningAudioContext(), ctx);
});

test("BFCache observes the shared context once even when the entry also supplies it", async (t) => {
  const { win, doc } = installAudio(t);
  unlockAudioContext();
  const ctx = runningAudioContext()!;
  const fake = ctx as unknown as FakeContext;
  const life = bindPageLifecycle({
    canvas: new EventTarget() as HTMLCanvasElement,
    suspend() {},
    resume() {},
    audioContexts: () => [ctx],
    unlockAudio: unlockAudioContext,
  });
  win.dispatchEvent(new Event("pagehide"));
  assert.equal(fake.suspends, 1);
  assert.equal(lifecycleAudioContext(), ctx);
  assert.equal(runningAudioContext(), undefined);
  await fake.resume();
  assert.equal(fake.suspends, 2);
  doc.hidden = true;
  win.dispatchEvent(new Event("pageshow"));
  assert.equal(runningAudioContext(), undefined);
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(runningAudioContext(), ctx);
  life.dispose();
  win.dispatchEvent(new Event("pagehide"));
  assert.equal(fake.suspends, 2);
});
