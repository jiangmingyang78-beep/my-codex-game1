import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitLedge(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 3624, y: 248, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const actors: AdventureSceneImage[] = [];
    Reflect.set(window, "testSlateglintSnowfinches", actors);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "slateglint-snowfinch:rest") actors.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Ridge Beacon", {
    timeout: 20000,
  });
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testSlateglintSnowfinches",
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

test("Slateglint Snowfinch preens on the Beacon ledge, and stays out of the checkpoint", async ({
  page,
}, info) => {
  await visitLedge(page, 40, "clear");
  const still = {
    name: "Slateglint Snowfinch",
    drawn: true,
    x: 3656,
    y: 218,
    texture: "slateglint-snowfinch:rest",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([still]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("slateglint-snowfinch.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => sighting(page), { timeout: 12000, intervals: [94, 113] })
    .toMatchObject([
      { x: 3656, drawn: true, texture: "slateglint-snowfinch:preen" },
    ]);
  await expect
    .poll(() => sighting(page), { timeout: 12000, intervals: [94, 113] })
    .toMatchObject([
      { x: 3656, drawn: true, texture: "slateglint-snowfinch:wing" },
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
  expect(saved).not.toMatch(/slateglint[- ]snowfinch/i);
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

for (const [elapsed, weather, drawn, label] of [
  [40, "light_snow", true, "perches in light snow"],
  [40, "blizzard", false, "shelters in a blizzard"],
  [325, "clear", false, "shelters at night"],
] as const) {
  test(`Slateglint Snowfinch ${label}`, async ({ page }) => {
    await visitLedge(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 10000 })
      .toMatchObject([
        { name: "Slateglint Snowfinch", drawn, gameplay: false },
      ]);
  });
}
