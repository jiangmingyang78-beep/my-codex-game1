import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitWreckEdge(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 1,
      elapsed,
      weather,
      hero: { x: 152, y: 1256, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const actors: AdventureSceneImage[] = [];
    Reflect.set(window, "testSootlaceWinterGnats", actors);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "sootlace-winter-gnat:rest") actors.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Ashen Trade Route Wreck",
    {
      timeout: 20000,
    },
  );
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testSootlaceWinterGnats",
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

test("Sootlace Winter Gnat takes a brief flight by the wreck and stays out of the checkpoint", async ({
  page,
}, info) => {
  await visitWreckEdge(page, 40, "clear");
  const still = {
    name: "Sootlace Winter Gnat",
    drawn: true,
    x: 184,
    y: 1226,
    texture: "sootlace-winter-gnat:rest",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([still]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("sootlace-winter-gnat.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => sighting(page), { timeout: 12000, intervals: [94, 113] })
    .toMatchObject([
      { x: 184, drawn: true, texture: "sootlace-winter-gnat:unfold" },
    ]);
  await expect
    .poll(() => sighting(page), { timeout: 12000, intervals: [94, 113] })
    .toMatchObject([
      { x: 187, y: 1222, drawn: true, texture: "sootlace-winter-gnat:hover" },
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
  expect(saved).not.toMatch(/sootlace[- ]winter[- ]gnat/i);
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
  [40, "light_snow", true, "appears in light snow"],
  [40, "blizzard", false, "shelters in a blizzard"],
  [325, "clear", false, "shelters at night"],
] as const) {
  test(`Sootlace Winter Gnat ${label}`, async ({ page }) => {
    await visitWreckEdge(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 10000 })
      .toMatchObject([
        { name: "Sootlace Winter Gnat", drawn, gameplay: false },
      ]);
  });
}
