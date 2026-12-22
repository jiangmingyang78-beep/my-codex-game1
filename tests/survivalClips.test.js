import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createSurvivalAudio } from "@/survival/audio.js";
import { FakeContext, installAudio } from "./audio/fakeAudio";

// Original frame counts and RMS, plus SHA-256 of the new U8-quantized
// waveform in first-use order. Also check the unquantized samples below.
const expected = {
  swing: [2845, 0.073209, "87344b40f5717a933bd8e246506836507a76061b098507a6dedbbc20e0bcfe9c"],
  steel: [2602, 0.216032, "ca113f30573199dc4fdc31d73bda981f994df8e3dc81519bb8dabaa0b450f2c1"],
  thud: [2867, 0.222293, "b9de4ca445a9337059589c8fadc36e468349077efbde1437b5ea9ebd9db98183"],
  hurt: [3749, 0.080955, "956c75b48875cb00de76fede6d524cf8ac19c2b43244865c0cd258f5d05a1904"],
  heavy: [5403, 0.327831, "ce7ca8cb12b9a3a8d9233690bbe8f907fd41cd407e3c1de541c4245f88699466"],
  grass: [1213, 0.029329, "78e0a6c36aa8607a72c303055498ce91157846cea2938ed55bc1ea4d70ac5dff"],
  stone: [1169, 0.058733, "23d5ec442fc4832eb42d08efc2b4eee6f63efd30ebe38c079105e1841750fd81"],
  frost: [1830, 0.025342, "9e14f271866c81ee55d3065f0ce52a76194f14381acf11ebfdc17a573c35cae2"],
  bell: [7122, 0.116264, "83fde28d3db9037f1dd3e5fae3977c86ef1b7dfd127911869f78afe380c8546a"],
  chime: [4168, 0.042482, "af4ec03ba3cf70d4e71b1a975b184f1b289bff13244d0426b97719e6f6a54872"],
  gate: [13231, 0.126259, "956db64bbf939e6c5d06220b9e1029ccbffd56f0b16cda27b2fecf9dab2e5a34"],
  cue: [3903, 0.086671, "7ee0c1aa700d8a9327e1ecab9d2dc1d1be02b2c677350433efaf2d1e8279a663"],
};

class CaptureContext extends FakeContext {
  buffers = [];
  decodeAudioData() { throw new Error("Unexpected recording"); }
  createBuffer(channels, length, rate) {
    const data = new Float32Array(length);
    const buffer = { channels, rate, getChannelData: () => data };
    this.buffers.push(buffer);
    return buffer;
  }

  createBufferSource() {
    const source = super.createBufferSource();
    source.start = (when = this.currentTime) => {
      source.when = when;
      this.started.push(source);
    };
    return source;
  }
}

function setup(t) {
  installAudio(t, CaptureContext);
  const audio = createSurvivalAudio({ clamp: (n) => n, isMuted: () => false });
  audio.unlockAudio();
  return { ctx: audio.getContext(), sound: audio.sound };
}

function levels(samples, name) {
  let sum = 0, squares = 0, peak = 0;
  for (const value of samples) {
    assert.ok(Number.isFinite(value), name);
    sum += value;
    squares += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  assert.ok(Math.abs(sum / samples.length) < 0.001, name);
  return { peak, rms: Math.sqrt(squares / samples.length) };
}

test("Survival synthesizes and caches all 12 clips at their original lengths and levels", (t) => {
  const { ctx, sound } = setup(t);
  for (let pass = 0; pass < 2; pass++) {
    for (const cue of [
      "swing", "block", "hurt", "finisher", "grass", "stone", "frost", "start", "gate", "cue",
    ]) {
      sound(cue);
      assert.ok(ctx.started.length, cue);
      for (const source of ctx.started.splice(0)) {
        const gain = source.output;
        source.onended();
        assert.equal(source.output, undefined);
        assert.equal(gain.output, undefined);
      }
      ctx.currentTime += 0.1;
    }
    assert.equal(ctx.buffers.length, 12);
  }
  Object.entries(expected).forEach(([name, [frames, baseline, hash]], i) => {
    const buffer = ctx.buffers[i];
    assert.equal(buffer.channels, 1);
    assert.equal(buffer.rate, 22050);
    const data = buffer.getChannelData(0);
    assert.equal(data.length, frames, name);
    const { peak, rms } = levels(data, name);
    assert.ok(peak <= 10 ** (-1 / 20), name);
    assert.ok(Math.abs(20 * Math.log10(rms / baseline)) < 0.5, name);
    const pcm = Uint8Array.from(data, (x) => Math.round(x * 128 + 128));
    assert.equal(createHash("sha256").update(pcm).digest("hex"), hash, name);
  });
});

// Reconstruct one isolated phrase before the common 0.82 trim and limiter.
for (const [cue, count] of Object.entries({
  start: 2, hurt: 2, finisher: 2, boss: 3, gate: 2, copperBreak: 2,
  heal: 3, seal: 4, denied: 2, win: 4,
})) {
  test(`${cue} routes every layer without clipping`, (t) => {
    const { ctx, sound } = setup(t);
    sound(cue);
    assert.equal(ctx.started.length, count);
    const tracks = ctx.started.map((source, i) => {
      const data = source.buffer.getChannelData(0);
      const speed = source.playbackRate.value;
      const offset = Math.round(source.when * 22050);
      const gain = cue === "copperBreak" && i === 1 ? 1 : source.output.gain.value;
      return { data, speed, offset, gain };
    });
    const mix = new Float32Array(Math.max(...tracks.map(
      ({ data, speed, offset }) => offset + Math.ceil(data.length / speed),
    )));
    for (const { data, speed, offset, gain } of tracks) {
      for (let i = 0; i * speed < data.length; i++) {
        const x = i * speed;
        const j = Math.floor(x);
        const f = x - j;
        mix[offset + i] += gain * (data[j] * (1 - f) + (data[j + 1] ?? 0) * f);
      }
    }
    const { peak, rms } = levels(mix, cue);
    assert.ok(peak < 1 && rms > 0);
    for (const source of ctx.started) source.onended();
  });
}

test("wet footsteps reuse grass while decoding and then cache their own buffers", async (t) => {
  const steps = [];
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    arrayBuffer: async () => new ArrayBuffer(1),
  }));
  t.mock.method(CaptureContext.prototype, "decodeAudioData", () =>
    new Promise((resolve) => steps.push(resolve)),
  );
  const { ctx, sound } = setup(t);
  sound("wetSnowLeft");
  const grass = ctx.started[0].buffer;
  ctx.currentTime += 0.1;
  sound("wetSnowRight");
  assert.equal(ctx.started[1].buffer, grass);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(steps.length, 2);
  const decoded = [{}, {}];
  steps.forEach((resolve, i) => resolve(decoded[i]));
  await new Promise((resolve) => setImmediate(resolve));
  for (const [i, side] of ["wetSnowLeft", "wetSnowRight"].entries()) {
    sound(side);
    assert.equal(ctx.started.at(-1).buffer, decoded[i]);
    assert.equal(ctx.started.at(-1).output.gain.value, 0.23);
  }
  for (const source of ctx.started) source.onended();
});
