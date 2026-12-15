import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const expectedReceipt = "Campfire rest: restored 0.3 Health, spent 5 Fullness.";

async function watchCampRest(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(Reflect.get(window, "Phaser")?.GameObjects?.Text),
      ),
    )
    .toBe(true);
  await page.evaluate(() => {
    const text = Reflect.get(window, "Phaser").GameObjects.Text.prototype;
    const original = text.setText;
    text.setText = function (content: unknown) {
      if (
        typeof content === "string" &&
        /^(?:Campfire rest:|A little rest next to the bonfire)/.test(content)
      ) {
        Reflect.set(window, "observedCampRest", content);
      }
      return original.call(this, content);
    };
  });
  return () => page.evaluate(() => Reflect.get(window, "observedCampRest"));
}

async function checkpoint(page: Page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("emberwood-torch:run:v1");
    if (raw === null) throw new Error("Missing temporary Adventure run");
    const { state } = JSON.parse(raw);
    return { health: state.hero.hp, elapsed: state.elapsedSec };
  });
}

async function pauseAndSave(page: Page) {
  await button(page, "Pause").click({ timeout: 18_000 });
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  return checkpoint(page);
}

for (const armor of [false, true]) {
  const cap = armor ? 8 : 6;
  test(`Adventure campfire rest keeps fractional Health loadable (${armor ? "Breastplate" : "plain"})`, async ({
    page,
  }) => {
    await restore(
      page,
      {
        elapsed: 10,
        weather: "clear",
        hero: { x: 264, y: 408, hp: cap - 0.3, hunger: 80 },
        inventory: armor ? { iron_armor: 1 } : {},
      },
      false,
    );
    const receipt = await watchCampRest(page);
    await button(page, "Continue Game").click();
    await expect.poll(receipt, { timeout: 40_000 }).toBeTruthy();
    const copy = await receipt();
    const primary = await pauseAndSave(page);
    console.log("rest checkpoint", primary);
    expect.soft(copy).toBe(expectedReceipt);
    expect.soft(primary.health).toBe(cap);
    expect(primary.elapsed).toBeGreaterThanOrEqual(17);
    // Reload without pressing Return to title, which would save a second time.
    await page.goto("/");
    await launchAdventure(page);
    await button(page, "Continue Game").click({ timeout: 15_000 });
    const continued = await pauseAndSave(page);
    console.log("continued checkpoint", continued);
    expect(continued.health).toBe(cap);
    expect(continued.elapsed).toBeGreaterThanOrEqual(primary.elapsed);
  });
}
