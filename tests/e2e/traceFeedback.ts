import type { Page } from "@playwright/test";
import { expect } from "./browser-fixture";

export async function checkTraceFeedback(page: Page) {
  const panel = page.getByRole("dialog");
  const eras = panel.locator("[data-status]");
  const hint = panel.locator(".trace-heading button");
  for (const [index, id, message] of [
    [0, "aq.obs.past_flow", "does not record winter water flow"],
    [1, "aq.clue.leyline_reading", "does not include seismoscope readings"],
    [2, "aq.obs.deer_path", "does not confirm deer tracks"],
  ] as const) {
    await eras.nth(index).click();
    const fact = panel.locator(`[data-fact="${id}"]`);
    await fact.click();
    await fact.hover();
    await hint.click();
    await expect(panel.locator(".trace-details p")).toContainText(message);
    await expect(hint).toHaveText("Hide hint");
    await hint.click();
    await expect(panel.locator(".trace-details p")).toBeEmpty();
  }
  const preview = panel.locator('[data-fact="aq.obs.blueprint"]');
  const map = panel.locator(".trace-map");
  const strokes = () => page.evaluate(() => Reflect.get(window, "brushCount")());
  await page.evaluate(async () => {
    const audio = await import("/src/audio/audioRuntime.ts");
    let count = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      count++;
      return start.apply(this, args);
    };
    const unbind = audio.bindAudioUnlock();
    const { MUTE_STORAGE_KEY } = await import("/src/game/config.ts");
    Object.assign(window, {
      brushCount: () => count,
      mutePreview: (muted: boolean) => window.dispatchEvent(new StorageEvent("storage",
        {key: MUTE_STORAGE_KEY, newValue: muted ? "1" : "0"})),
      finishPreview: () => {
        unbind();
        AudioBufferSourceNode.prototype.start = start;
      },
    });
  });
  await panel.locator("[data-status]").first().click();
  await expect.poll(() => page.evaluate(async () =>
    (await import("/src/audio/audioRuntime.ts")).runningAudioContext()?.state,
  )).toBe("running");
  expect(await strokes()).toBe(0);
  await preview.press("Enter");
  expect(await strokes()).toBe(1);
  await panel.getByRole("button", { name: "All 8 traces" }).click();
  const plan = map.locator('[data-trace-id="aq.obs.blueprint"]');
  await expect(plan.locator("small")).toHaveCSS("animation-name", "none");
  await map.locator('[data-trace-id="aq.obs.deer_path"]').click();
  const more = panel.locator(".trace-hints button");
  await more.click();
  await expect(panel.locator(".trace-hints p")).toContainText("does not confirm deer tracks");
  await expect(more).toHaveText("Hide hint");
  await map.locator('[data-trace-id="aq.act.can_repair"]').click();
  await expect(panel.locator(".trace-hints p")).toBeEmpty();
  expect(await strokes()).toBe(1);
  await plan.click();
  expect(await strokes()).toBe(2);
  await page.evaluate(() => Reflect.get(window, "mutePreview")(true));
  await map.locator('[data-trace-id="aq.obs.past_flow"]').click();
  await plan.click();
  expect(await strokes()).toBe(2);
  await page.evaluate(() => Reflect.get(window, "mutePreview")(false));
  await panel.getByRole("checkbox").uncheck();
  await map.locator('[data-trace-id="aq.obs.past_flow"]').click();
  await plan.click();
  expect(await strokes()).toBe(2);
  await panel.getByRole("button", { name: "By era" }).click();
  await expect(panel.getByRole("checkbox")).not.toBeChecked();
  await panel.getByRole("checkbox").check();
  await page.evaluate(() => Reflect.get(window, "finishPreview")());
}
