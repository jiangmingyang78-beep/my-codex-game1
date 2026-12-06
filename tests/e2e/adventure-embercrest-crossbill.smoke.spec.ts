import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitPine(page: Page, weather: string, elapsed = 36) {
  await restore(
    page,
    {
      camp: 2,
      elapsed,
      weather,
      hero: {
        x: 87 * 16 + 8,
        y: 32 * 16 + 8,
        light: 100,
        invulnerableSec: 30,
      },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "embercrest-crossbill:look") {
        Reflect.set(window, "oldMillCrossbill", sprite);
      }
      return sprite;
    };
  });
  await button(page, "Continue Game").click();
}

const crossbill = (page: Page) =>
  page.evaluate(() => {
    const bird = Reflect.get(window, "oldMillCrossbill");
    if (!bird?.scene) return null;
    return {
      name: bird.name,
      width: bird.width,
      height: bird.height,
      x: bird.x,
      y: bird.y,
      visible: bird.willRender(bird.scene.cameras.main),
      interactive: Boolean(bird.body || bird.input),
      pose: bird.texture.key,
    };
  });

test("The Embercrest Crossbill searches a cone beside the Old Mill pine", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  await visitPine(page, "clear");
  await expect
    .poll(() => crossbill(page), { timeout: 16_000 })
    .toMatchObject({
      name: "Embercrest Crossbill",
      width: 12,
      height: 10,
      x: 1386,
      y: 520,
      visible: true,
      interactive: false,
    });
  await expect
    .poll(async () => (await crossbill(page))?.pose, { timeout: 12_000 })
    .toBe("embercrest-crossbill:feed");
  const feeding = info.outputPath("embercrest-crossbill-feeding.png");
  await page.locator("canvas").first().screenshot({ path: feeding });
  await info.attach("crossbill-feeding", {
    path: feeding,
    contentType: "image/png",
  });
  await expect
    .poll(async () => (await crossbill(page))?.pose, { timeout: 12_000 })
    .toBe("embercrest-crossbill:look");
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).toBeTruthy();
  expect(save).not.toMatch(/crossbill/i);
  await button(page, "Return to title").click();
  await expect.poll(() => crossbill(page)).toBeNull();
});

test("The crossbill's reduced-motion pose stays still in light snow", async ({
  page,
}) => {
  test.setTimeout(95_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitPine(page, "light_snow", 38);
  await expect
    .poll(() => crossbill(page), { timeout: 16_000 })
    .toMatchObject({
      visible: true,
      pose: "embercrest-crossbill:look",
    });
  const seen = await page.evaluate(async () => {
    const bird = Reflect.get(window, "oldMillCrossbill");
    const frames = new Set<string>();
    const tick = () => frames.add(bird.texture.key);
    bird.scene.events.on("postupdate", tick);
    await new Promise((resolve) => setTimeout(resolve, 4500));
    bird.scene.events.off("postupdate", tick);
    return [...frames];
  });
  expect(seen).toEqual(["embercrest-crossbill:look"]);
});

for (const { weather, time, name } of [
  { weather: "blizzard", time: 36, name: "blizzard" },
  { weather: "clear", time: 320, name: "night" },
]) {
  test(`The crossbill shelters during ${name}`, async ({ page }) => {
    test.setTimeout(95_000);
    await visitPine(page, weather, time);
    await expect
      .poll(() => crossbill(page), { timeout: 16_000 })
      .toMatchObject({
        visible: false,
      });
  });
}
