import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Beacon Keeper uses stone-and-ember art and keeps its windup and hit flash", async ({
  page,
}, info) => {
  await restore(
    page,
    {
      camp: 3,
      elapsed: 40,
      weather: "clear",
      hero: {
        x: 3576,
        y: 392,
        facingX: 1,
        facingY: 0,
        light: 100,
        invulnerableSec: 20,
      },
    },
    false,
  );
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    const history = new Set<string>();
    Reflect.set(window, "keeperArtHistory", history);
    systems.step = function (...args: unknown[]) {
      const result = step.apply(this, args);
      const scene = this.scene;
      const keeper = scene.session?.state.enemiesById.beacon_keeper_spawn;
      if (keeper) {
        const hero = scene.session.state.hero;
        Reflect.set(window, "keeperVector", {
          dx: keeper.x - hero.x,
          dy: keeper.y - hero.y,
        });
        const sprite = scene.view?.entities.enemySprite(keeper.id);
        const camera = scene.cameras.main;
        if (
          sprite &&
          camera.worldView.contains(sprite.x, sprite.y) &&
          sprite.willRender(camera)
        ) {
          const key = sprite.texture.key;
          history.add(key);
          if (sprite.tintFill) history.add(`hit:${key}`);
          if (
            keeper.phase === "windup" &&
            sprite.isTinted &&
            !sprite.tintFill
          ) {
            history.add(`windup:${key}`);
          }
        }
      }
      return result;
    };
  });
  await button(page, "Continue Game").click();
  const seen = () =>
    page.evaluate(() => [...Reflect.get(window, "keeperArtHistory")]);
  await expect.poll(seen, { timeout: 15000 }).toContain("enemy:beacon_keeper");
  await expect
    .poll(seen, { timeout: 9000 })
    .toContain("windup:enemy:beacon_keeper");
  const path = info.outputPath("keeper-beacon.png");
  await page.locator("canvas").first().screenshot({ path });
  await info.attach("Beacon Keeper in the production arena", {
    path,
    contentType: "image/png",
  });
  await page.keyboard.down("Space");
  try {
    const deadline = Date.now() + 16_000;
    while (
      Date.now() < deadline &&
      !(await seen()).includes("hit:enemy:beacon_keeper")
    ) {
      const { dx, dy } = await page.evaluate(() =>
        Reflect.get(window, "keeperVector"),
      );
      const direction =
        Math.abs(dx) >= Math.abs(dy)
          ? dx < 0
            ? "a"
            : "d"
          : dy < 0
            ? "w"
            : "s";
      await page.keyboard.down(direction);
      try {
        await page.waitForTimeout(100);
      } finally {
        await page.keyboard.up(direction);
      }
    }
    expect(await seen()).toContain("hit:enemy:beacon_keeper");
  } finally {
    await page.keyboard.up("Space");
  }
});
