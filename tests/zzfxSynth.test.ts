import assert from "node:assert/strict";
import test from "node:test";
import { type ZzfxSpec, playSynth } from "@/audio/zzfxSynth";

const voice: ZzfxSpec = {
  wave: "triangle", frequency: 240, attack: 0.006, decay: 0.03,
  sustain: 0.04, release: 0.12, gain: 0.12,
  slide: -95, pitchJump: 32, filterHz: 830, delay: 0.06,
};

function mockContext() {
  const param = {
    value: 0, setValueAtTime() {}, linearRampToValueAtTime() {},
  };
  class Node {
    gain = param;
    frequency = param;
    pan = param;
    delayTime = param;
    onended?: () => void;
    connect(next: Node) { return next; }
    disconnect() {}
    start() {}
    stop() {}
  }
  const sources: Node[] = [];
  const makeSource = () => {
    const node = new Node();
    sources.push(node);
    return node;
  };
  const audio = {
    state: "running", currentTime: 0,
    createGain: () => new Node(),
    createDelay: () => new Node(),
    createOscillator: makeSource,
    createBufferSource: makeSource,
    createStereoPanner: () => new Node(),
    createBiquadFilter: () => new Node(),
    createBuffer: () => ({ getChannelData: () => new Float32Array(22050) }),
  };
  return {
    audio, sources,
    context: audio as unknown as AudioContext,
    output: new Node() as unknown as AudioNode,
  };
}

test("a missing, suspended or broken audio context is silent", () => {
  assert.equal(playSynth(undefined, undefined, "brush", voice), false);
  const { audio, context, output, sources } = mockContext();
  audio.state = "suspended";
  assert.equal(playSynth(context, output, "brush", voice), false);
  assert.equal(sources.length, 0);
  audio.state = "running";
  audio.createOscillator = () => { throw new Error("audio unavailable"); };
  assert.equal(playSynth(context, output, "broken", voice), false);
});

test("ZzFX voices are bounded, release on end and throttle the same timbre for 40ms", () => {
  const { context, output, sources, audio } = mockContext();
  for (let i = 0; i < 12; i++)
    assert.equal(playSynth(context, output, `key${i}`, voice), true);
  assert.equal(playSynth(context, output, "overflow", voice), false);
  sources[0].onended?.();
  audio.currentTime = 0.039;
  assert.equal(playSynth(context, output, "key0", voice), false);
  audio.currentTime = 0.04;
  assert.equal(playSynth(context, output, "key0", { ...voice, wave: "noise" }, { pan: -0.4 }), true);
  assert.equal(playSynth(context, output, "overflow", voice), false);
});
