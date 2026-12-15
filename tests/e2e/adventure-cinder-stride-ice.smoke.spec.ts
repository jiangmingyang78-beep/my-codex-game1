import { launchAdventure } from "./launch";
import tiles from "../../src/frontend/src/data/tiles.json" with {
  type: "json",
};
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const saveKey = "emberwood-torch:run:v1";
const tile = 60;
const tileSize = 16;
const center = tile * tileSize + tileSize / 2;

for (const boon of [false, true]) {
  test(`Flare across Frozen Brook ice ${boon ? "with Cinder Stride" : "without a boon"}`, async ({
    page,
  }) => {
    await restore(
      page,
      {
        elapsed: 35,
        weather: "clear",
        hero: {
          x: center,
          y: center,
          facingX: 1,
          facingY: 0,
          light: 100,
          invulnerableSec: 20,
        },
      },
      false,
    );
    if (boon) {
      await page.evaluate((key) => {
        const save = JSON.parse(localStorage.getItem(key)!);
        save.state.emberBoons = {
          rngState: 123,
          ranks: {},
          offers: [
            {
              source: "elite",
              ids: ["cinder_stride", "long_flame", "resin_edge"],
            },
          ],
        };
        localStorage.setItem(key, JSON.stringify(save));
      }, saveKey);
      await page.reload();
      await launchAdventure(page);
    }
    await page.waitForFunction(
      () => Boolean(Reflect.get(window, "Phaser")?.Scenes?.Systems),
    );
    await page.evaluate(
      ({ tile, iceCode }) => {
        const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
        const step = systems.step;
        systems.step = function (...args: unknown[]) {
          const result = step.apply(this, args);
          const session = this.scene.session;
          if (session) {
            const { state, sys } = session;
            const { world } = sys;
            const baseIce =
              world.tiles[tile * world.widthTiles + tile] === iceCode;
            const cell = state.elements.at(tile, tile);
            Reflect.set(window, "cinderTrailProbe", {
              region: state.regionId,
              x: state.hero.x,
              light: state.hero.light,
              baseIce,
              surface: state.elements.surfaceAt(tile, tile, baseIce),
              melt: cell?.meltedSnow ?? 0,
              scorch: cell?.scorched ?? 0,
              rank: state.emberBoons?.ranks.cinder_stride ?? 0,
            });
          }
          return result;
        };
      },
      { tile, iceCode: tiles.ice },
    );
    await button(page, "Continue Game").click();

    if (boon) {
      const choice = page.getByRole("dialog", { name: "Choose an Ember Boon" });
      const card = choice.getByRole("button", { name: /Cinder Stride/ });
      await expect(card).toHaveText(/The trail melts ice behind you/);
      await card.click();
      await expect(choice).toBeHidden();
    }

    const probe = () =>
      page.evaluate(() => Reflect.get(window, "cinderTrailProbe"));
    await expect.poll(probe, { timeout: 15_000 }).toMatchObject({
      region: "frozen_brook",
      x: center,
      baseIce: true,
      surface: "ice",
      melt: 0,
      rank: boon ? 1 : 0,
    });
    const before = await probe();
    await page.keyboard.down("f");
    try {
      await expect
        .poll(async () => (await probe()).light)
        .toBeLessThan(before.light);
    } finally {
      await page.keyboard.up("f");
    }
    await page.keyboard.down("d");
    try {
      await expect
        .poll(async () => (await probe()).x)
        .toBeGreaterThan(center + 8);
    } finally {
      await page.keyboard.up("d");
    }
    // Flare heat can temporarily turn the surface to water. Only the boon leaves a scorched trail.
    await expect.poll(probe).toMatchObject(
      boon ? { melt: 1 } : { melt: 0, scorch: 0, surface: "water" },
    );
    if (boon) expect((await probe()).scorch).toBeGreaterThan(0);
  });
}
