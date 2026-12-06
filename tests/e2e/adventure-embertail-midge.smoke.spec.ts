import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const relay = "ice_gorge_relay";
const slot = "emberwood-torch:run:v1";

async function atRelay(page: Page, elapsed = 336) {
  await restore(
    page,
    {
      elapsed,
      weather: "clear",
      camp: 2,
      inventory: { relay_kit: 1 },
      hero: {
        x: 166 * 16 + 8,
        y: 23 * 16 + 8,
        hp: 6,
        light: 100,
        invulnerableSec: 30,
      },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const build = factory.image;
    const sprites: ReturnType<typeof build>[] = [];
    Reflect.set(window, "testEmbertail", sprites);
    factory.image = function (...args: unknown[]) {
      const image = build.apply(this, args);
      if (args[2] === "embertail-midge:up") sprites.push(image);
      return image;
    };
  });
  await button(page, "Continue Game").click();
  const ignite = page.getByRole("button", { name: /Light the fire station/ });
  await expect(ignite).toBeVisible({ timeout: 20_000 });
  return ignite;
}

const view = (page: Page) =>
  page.evaluate(() =>
    (Reflect.get(window, "testEmbertail") ?? [])
      .filter((midge) => midge.scene)
      .map((midge) => ({
        name: midge.name,
        visible: midge.willRender(midge.scene.cameras.main),
        x: midge.x,
        y: midge.y,
        width: midge.width,
        height: midge.height,
        pose: midge.texture.key,
        interactive: Boolean(midge.body || midge.input),
      })),
  );
const samples = (page: Page) =>
  page.evaluate(() => {
    const [midge] = Reflect.get(window, "testEmbertail");
    const position = new Set<string>();
    const poses = new Set<string>();
    const sample = () => {
      position.add(`${midge.x},${midge.y}`);
      poses.add(midge.texture.key);
    };
    midge.scene.events.on("postupdate", sample);
    return new Promise<{ positions: number; poses: number }>((resolve) =>
      setTimeout(() => {
        midge.scene.events.off("postupdate", sample);
        resolve({ positions: position.size, poses: poses.size });
      }, 2400),
    );
  });

test("Lighting the Ice Gorge relay at night reveals one original Embertail Midge", async ({
  page,
}, info) => {
  test.setTimeout(110_000);
  const ignite = await atRelay(page);
  await expect
    .poll(() => view(page))
    .toMatchObject([
      {
        name: "Embertail Midge",
        visible: false,
        width: 9,
        height: 6,
        interactive: false,
      },
    ]);
  await ignite.click();
  await expect
    .poll(() => view(page), { timeout: 15_000 })
    .toMatchObject([{ visible: true }]);
  const motion = await samples(page);
  expect(motion.positions).toBeGreaterThan(1);
  expect(motion.poses).toBe(2);
  await info.attach("ice-gorge-embertail", {
    body: await page.locator("canvas").first().screenshot(),
    contentType: "image/png",
  });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(() =>
      page.evaluate(
        ({ slot, relay }) => {
          const json = localStorage.getItem(slot)!;
          const { state } = JSON.parse(json);
          return {
            lit: state.changesByObjectId[relay]?.lit,
            kits: state.inventory.relay_kit ?? 0,
            spriteSaved: /embertail/i.test(json),
          };
        },
        { slot, relay },
      ),
    )
    .toEqual({ lit: true, kits: 0, spriteSaved: false });
});

test("Reduced motion leaves the Embertail Midge resting beside the lit relay", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ignite = await atRelay(page);
  await ignite.click();
  await expect.poll(() => view(page)).toMatchObject([{ visible: true }]);
  expect(await samples(page)).toEqual({ positions: 1, poses: 1 });
});
