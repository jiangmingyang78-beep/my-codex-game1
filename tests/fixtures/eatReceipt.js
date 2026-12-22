import { createSurvivalAudio } from "@/survival/audio.js";
import { createFarmCoordinates } from "@/survival/farmCoordinates.js";
import { bindInputKeyboard } from "@/survival/inputKeyboard.js";
import { wireDeps } from "@/survival/survivalWireHelper.js";
import { FakeContext, installAudio } from "../audio/fakeAudio";

// Provision imports build sprites at module evaluation, as in survivalProvisions.
const auditDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: {
    createElement: () => ({
      toDataURL: () => "",
      getContext: () => ({
        fillRect() {},
        putImageData() {},
        getImageData: (_x, _y, width, height) => ({
          data: new Uint8ClampedArray(width * height * 4),
        }),
      }),
    }),
  },
});
let createFarmCareAndFood;
try {
  ({ createFarmCareAndFood } = await import("@/survival/farmCareAndFood.js"));
} finally {
  if (auditDocument)
    Object.defineProperty(globalThis, "document", auditDocument);
  else Reflect.deleteProperty(globalThis, "document");
}

class Device extends FakeContext {
  state = "suspended";
  resume() {
    this.resumes++;
    return new Promise((resolve) => {
      this.finish = resolve;
    });
  }
  ready() {
    this.state = "running";
    this.finish?.();
    this.dispatchEvent(new Event("statechange"));
  }
  createBufferSource() {
    const source = super.createBufferSource();
    source.start = (when) => {
      source.when = when;
      this.started.push(source);
    };
    return source;
  }
}

export function meal(t, { hunger = 50, eggs = 1, running = false } = {}) {
  const { win, doc } = installAudio(t, running ? class extends Device {
    state = "running";
  } : Device);
  doc.querySelectorAll = () => [];
  const messages = [];
  const run = {
    keys: new Set(),
    mode: "survival",
    phase: "play",
    survival: { seed: 71, hunger, stock: { egg: eggs }, temperature: 30 },
    player: { x: 3, y: 4, hp: 100 },
    stockLabels: { egg: "Egg" },
    provisions: { egg: { hunger: 10 } },
    setMessage: (msg) => messages.push(msg),
    getCraftJob: () => null,
    sparks() {},
    survivalHud() {},
    writeSave: () => true,
    clearAttackBuffer() {},
    togglePause() { run.phase = "paused"; },
    selectQuickSlot() {},
    ...createSurvivalAudio({ clamp: (v) => v, isMuted: () => run.muted }),
  };
  const farm = createFarmCoordinates(wireDeps(run), {});
  const food = createFarmCareAndFood(wireDeps(run), farm);
  Object.assign(run, farm, food);
  bindInputKeyboard(wireDeps(run));
  // Launch registers the lifecycle gesture after the keyboard handler.
  win.addEventListener("keydown", run.unlockAudio);
  t.after(run.eatReceipt.cancel);
  function key(key = "f", options = {}) {
    win.dispatchEvent(Object.assign(new Event("keydown"), { key, ...options }));
    return run.getContext();
  }
  return { key, run, win, doc, messages };
}
