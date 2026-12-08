import type Phaser from "phaser";
import { devFrame, safeFrameDelta } from "../runtime/frameDelta";
import { uiStore } from "../ui/store";

export const FRAME_RATES = [0.1, 0.25, 0.5, 1, 2] as const;
const FRAME_MS = 1000 / 60;
let rate = 3;
let pending = 0;
let ready = false;

export function frameControls() {
  return { paused: devFrame.paused, rate, ready };
}

export function setFrameRate(index: number) {
  if (Number.isInteger(index) && FRAME_RATES[index] !== undefined) rate = index;
}

export function toggleFrames() {
  if (!ready) return;
  devFrame.paused = !devFrame.paused;
  pending = 0;
}

export function stepFrame() {
  if (!ready || uiStore.get().screen !== "playing") return;
  devFrame.paused = true;
  pending++;
}

export function installFrameStepper(scene: Phaser.Scene) {
  const { game, tweens } = scene;
  const { loop } = game;
  const step = loop.callback;
  const getTweenDelta = tweens.getDelta;
  let clock = loop.now;
  let frameMs = 0;
  ready = true;
  tweens.getDelta = () => frameMs;
  // Phaser binds the game step when it starts the loop, before the run exists.
  loop.callback = (_time, delta) => {
    devFrame.stepping = pending > 0 && uiStore.get().screen === "playing";
    if (devFrame.stepping) pending--;
    frameMs = devFrame.stepping
      ? FRAME_MS
      : devFrame.paused
        ? 0
        : safeFrameDelta(safeFrameDelta(delta) * FRAME_RATES[rate]);
    clock += frameMs;
    try {
      step(clock, frameMs);
    } finally {
      devFrame.stepping = false;
    }
  };
  const keyboard = (event: KeyboardEvent) => {
    if (event.code !== "F8" && event.code !== "F9") return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.code === "F8") toggleFrames();
    else stepFrame();
  };
  window.addEventListener("keydown", keyboard, true);
  return () => {
    ready = devFrame.paused = devFrame.stepping = false;
    pending = 0;
    rate = 3;
    loop.callback = step;
    tweens.getDelta = getTweenDelta;
    window.removeEventListener("keydown", keyboard, true);
  };
}
