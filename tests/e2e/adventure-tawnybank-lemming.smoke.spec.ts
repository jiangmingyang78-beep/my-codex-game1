import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitBank(
  page: Page,
  elapsed: number,
  weather: string,
  x = 1656,
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 2,
      elapsed,
      weather,
      hero: { x, y: 392, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const actors: AdventureSceneImage[] = [];
    Reflect.set(window, "testTawnybankLemmings", actors);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "tawnybank-lemming:rest") actors.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Shadowed Frost Bog",
    { timeout: 20000 },
  );
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testTawnybankLemmings",
    );
    return actors
      .filter((actor) => actor.scene)
      .map((actor) => {
        const camera = actor.scene.cameras.main;
        return {
          name: actor.name,
          drawn:
            camera.worldView.contains(actor.x, actor.y) &&
            actor.willRender(camera),
          x: actor.x,
          y: actor.y,
          texture: actor.texture.key,
          gameplay: Boolean(actor.body || actor.input),
        };
      });
  });
}

test("Tawnybank Lemming rests at the bog bank, moves, and stays out of the checkpoint", async ({
  page,
}, info) => {
  await visitBank(page, 40, "clear");
  const still = {
    name: "Tawnybank Lemming",
    drawn: true,
    x: 1704,
    y: 380,
    texture: "tawnybank-lemming:rest",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([still]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("tawnybank-lemming.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => sighting(page), { timeout: 12000, intervals: [94, 113] })
    .toMatchObject([
      { x: 1708, drawn: true, texture: "tawnybank-lemming:sniff" },
    ]);
  await expect
    .poll(() => sighting(page), { timeout: 12000, intervals: [94, 113] })
    .toMatchObject([
      { x: 1704, drawn: true, texture: "tawnybank-lemming:dart" },
    ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([still]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(saved).not.toBeNull();
  expect(saved).not.toMatch(/tawnybank[- ]lemming/i);
  await button(page, "Return to title").click();
  await expect.poll(() => sighting(page)).toHaveLength(0);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => sighting(page)).toEqual([still]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await sighting(page)).toHaveLength(0);
});

for (const [elapsed, weather, x, drawn, label] of [
  [40, "light_snow", 1656, true, "forages in light snow"],
  [40, "blizzard", 1656, false, "shelters in a blizzard"],
  [325, "clear", 1656, false, "shelters at night"],
  [40, "clear", 1704, false, "hides next to the player"],
] as const) {
  test(`Tawnybank Lemming ${label}`, async ({ page }) => {
    await visitBank(page, elapsed, weather, x);
    await expect
      .poll(() => sighting(page), { timeout: 10000 })
      .toMatchObject([{ name: "Tawnybank Lemming", drawn, gameplay: false }]);
  });
}
