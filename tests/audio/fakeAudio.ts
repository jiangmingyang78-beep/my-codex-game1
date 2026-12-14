import { lifecycleAudioContext, setAudioMuted } from "@/audio/audioRuntime";
import type { TestContext } from "node:test";

class Param {
  value = 1;
  setTargetAtTime(value: number) {
    this.value = value;
  }
  cancelScheduledValues() {}
}

export class FakeNode {
  gain = new Param();
  frequency = new Param();
  playbackRate = new Param();
  threshold = new Param();
  ratio = new Param();
  output?: FakeNode;
  constructor(readonly context: FakeContext) {}
  connect(output: FakeNode) {
    this.output = output;
    return output;
  }
  disconnect() {
    this.output = undefined;
  }
  start() {
    this.context.started.push(this);
  }
  stop() {}
}

export class FakeContext extends EventTarget {
  state: AudioContextState = "running";
  sampleRate = 22050;
  currentTime = 0;
  destination = new FakeNode(this);
  limiter = new FakeNode(this);
  started: FakeNode[] = [];
  resumes = 0;
  suspends = 0;
  createDynamicsCompressor() {
    return this.limiter;
  }
  createGain() {
    return new FakeNode(this);
  }
  createBufferSource() {
    return new FakeNode(this);
  }
  createBiquadFilter() {
    return new FakeNode(this);
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
  async resume() {
    this.resumes++;
    this.state = "running";
    this.dispatchEvent(new Event("statechange"));
  }
  async suspend() {
    this.suspends++;
    this.state = "suspended";
    this.dispatchEvent(new Event("statechange"));
  }
  async close() {
    this.state = "closed";
  }
}

export function installAudio(
  t: TestContext,
  ctor: typeof FakeContext = FakeContext,
) {
  const storage = new Map<string, string>();
  const win = Object.assign(new EventTarget(), {
    AudioContext: ctor,
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  for (const [key, value] of Object.entries({ window: win, document: doc })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  t.after(async () => {
    await lifecycleAudioContext()?.close();
    setAudioMuted(false);
  });
  return { win, doc, storage };
}
