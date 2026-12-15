import type { Page } from "@playwright/test";
import { test } from "./browser-fixture";

// Optional local stress run. Normal CI keeps its original browser settings.
export async function stressTransitions(page: Page) {
  if (process.env.E2E_SLOW_TRANSITIONS !== "1") return;
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}

export async function attachTiming(name: string, samples: object[]) {
  await test.info().attach(name, {
    body: JSON.stringify(samples),
    contentType: "application/json",
  });
}

// Capture a reference on the next live gameplay frame, without changing game time or input.
export async function observeInk(page: Page) {
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.session?.playing) {
        const scene = this.scene;
        proto.step = step;
        Reflect.set(window, "inkFrame", () => ({
          simulation: scene.session.state.elapsedSec,
          frame: scene.game.loop.frame,
          screen: scene.screen,
          playing: scene.session.playing,
        }));
      }
      return step.apply(this, args);
    };
  });
}

export function inkSample(page: Page) {
  return page.evaluate(() => {
    const hud = document.querySelector("[data-hud-ink]");
    return {
      wall: performance.now(),
      ...Reflect.get(window, "inkFrame")?.(),
      ready: hud?.getAttribute("data-ink-shift-ready"),
      stage: hud?.querySelector("[data-hud-ink-heading] span")?.textContent?.at(0),
    };
  });
}
