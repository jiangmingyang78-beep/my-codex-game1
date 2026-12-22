// @ts-check
import { sourceFrozen } from "../adapters/storage/freeze";
import {
  isAudioMuted,
  lifecycleAudioContext,
  runningAudioMix,
  subscribeAudioMute,
} from "../audio/audioRuntime";
import {
  getPlayerFeedback,
  subscribePlayerFeedback,
} from "../core/playerFeedback";

// Wall time bounds a receipt even when the device clock is suspended.
export const EAT_RECEIPT_MS = 500;
const gestures = ["pointerdown", "touchstart", "click"];
/** @typedef {Pick<import("./survivalRunContext").SurvivalRunContext, "mode" | "phase" | "runtimeSuspended" | "survival">} Owner */

/**
 * @param {() => void} unlock
 * @param {(cue: string) => void} sound
 * @param {() => boolean} muted
 */
export function createEatReceipt(unlock, sound, muted) {
  /** @type {((cue: string) => void) | undefined} */
  let record;
  /** @type {(() => void) | undefined} */
  let dispose;

  function cancel() {
    record = undefined;
    dispose?.();
    dispose = undefined;
  }

  /** Only farm.say inside the synchronous F action may supply the result.
   * @param {string} cue */
  function capture(cue) {
    if (!record || !["heal", "cue", "denied"].includes(cue)) return false;
    const accept = record;
    record = undefined;
    accept(cue);
    return true;
  }

  /** @param {Owner} run @param {() => void} eat */
  function perform(run, eat) {
    cancel();
    const world = run.survival;
    const valid = () =>
      world &&
      run.survival === world &&
      run.mode === "survival" &&
      run.phase === "play" &&
      !run.runtimeSuspended &&
      !sourceFrozen() &&
      !document.hidden &&
      !muted() &&
      !isAudioMuted() &&
      getPlayerFeedback().volume > 0;
    if (!valid()) return eat();
    const deadline = performance.now() + EAT_RECEIPT_MS;
    // unlockAudioContext returns void. Observe only the device it selected.
    unlock();
    const context = lifecycleAudioContext();
    if (!context || runningAudioMix() || !context.addEventListener)
      return eat();

    record = (cue) => wait(context, cue, deadline, valid);
    try {
      eat();
    } finally {
      record = undefined;
    }
  }

  /**
   * @param {AudioContext} context
   * @param {string} cue
   * @param {number} deadline
   * @param {() => unknown} valid
   */
  function wait(context, cue, deadline, valid) {
    function check() {
      if (dispose !== cleanup) return;
      if (
        !valid() ||
        performance.now() >= deadline ||
        lifecycleAudioContext() !== context
      )
        return cancel();
      if (runningAudioMix()?.context !== context) return;
      cancel();
      sound(cue);
    }

    const remaining = deadline - performance.now();
    if (remaining <= 0) return;
    const timer = setTimeout(cancel, remaining);
    const unsubscribe = subscribePlayerFeedback(check);
    const unsubscribeMute = subscribeAudioMute(check);
    function cleanup() {
      clearTimeout(timer);
      unsubscribe();
      unsubscribeMute();
      context.removeEventListener("statechange", check);
      for (const name of gestures)
        window.removeEventListener(name, cancel, { capture: true });
    }
    dispose = cleanup;
    for (const name of gestures)
      window.addEventListener(name, cancel, { capture: true });
    context.addEventListener("statechange", check);
    check();
  }

  return { perform, capture, cancel };
}
