import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createSurvivalAudio } from "@/survival/audio.js";
import { FakeContext, installAudio } from "./audio/fakeAudio";

// SHA-256 of each raw U8 clip in 28581b6e, in first-use order below.
const expected = {
  swing: "41e781e455776af75fd212ad60331d58c9e5bf8b5561f811818374a5d8de5a3c",
  steel: "6377cc0fb74e1b617fa82f5174f335beb66c7fbe43901bfb733131eecfaff504",
  thud: "b01cbe7c17f858f77521097cfe108d779d1a39777960253a002e481901cb69c8",
  hurt: "05e5ba6517cc43c1a768bf507b2c9c00a74f81bbe9bd0f17a7c17f69826e3eb0",
  heavy: "96f0fed9cc2bb3e4c650c9bda0a12a653ded2e3d078199ea0e014f9581978f11",
  grass: "7023b8d4f688b52fc113359b202630f3a600b2885c958ba0ef1d82d6c6a166fc",
  stone: "252a9256d80e5d8eb0cb778488633cfde8b8c67f6e9016d2683d15e152e5a3d4",
  frost: "3b8ce5855bd2a653336086f6aeb72fede6d500051b9052da81bfcf4da83699ee",
  bell: "781a723d9149ee5be7a39129f73ac579d19f76db123815cdf6eb995c379554a0",
  chime: "5e79de6e7b0ad87589925314230fd5267b1bc009a83d4350af03f31964e70ec2",
  gate: "2d429f40a454301df9af1f79552fb55c37093bae727e9e9d89036cb6c8a55187",
  cue: "c7f75e1e3af5b810374816f226249b7a01b4d637b5824e3e00d28fb564de8a4f",
};

test("Survival decodes all 12 PCM clips losslessly", (t) => {
  const channels = [];
  class CaptureContext extends FakeContext {
    createBuffer(_channels, length) {
      const data = new Float32Array(length);
      channels.push(data);
      return { getChannelData: () => data };
    }
  }
  installAudio(t, CaptureContext);
  const audio = createSurvivalAudio({ clamp: (n) => n, isMuted: () => false });
  audio.unlockAudio();
  for (const cue of [
    "swing", "block", "hurt", "finisher", "grass", "stone", "frost", "start", "gate", "cue",
  ]) {
    audio.sound(cue);
    for (const source of audio.getContext().started.splice(0)) source.onended();
  }
  assert.equal(channels.length, 12);
  Object.entries(expected).forEach(([name, hash], i) => {
    const pcm = Uint8Array.from(channels[i], (sample) => sample * 128 + 128);
    assert.equal(createHash("sha256").update(pcm).digest("hex"), hash, name);
  });
});
