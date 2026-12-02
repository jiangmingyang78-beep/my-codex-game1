import { expect, test } from "./browser-fixture";
import { nativeImage, setup } from "./snow-night-fixture";

test("Ice Gorge marks the gate by day and torch and the return fork from both branches", async ({
  page,
}, info) => {
  await setup(page, "off");
  for (const [name, x, y, light, target, facingX, facingY] of [
    ["mine-day", 2112, 392, "day", "mine-route-sign", 1, 0],
    ["mine-torch", 2136, 386, "night", "mine-route-sign", 1, 0],
    ["fork-east", 2472, 376, "night", "mine-return-banner", -1, 0],
    ["fork-south", 2472, 382, "night", "mine-return-banner", 0, -1],
  ] as const) {
    const sample = await page.evaluate(
      async ({ x, y, light, target, facingX, facingY }) => {
        const get = (p: string) => import(/* @vite-ignore */ p);
        const [{ deserializeWeather }, { moveWithCollision }] =
          await Promise.all([
            get("/src/systems/survival/weatherSystem.ts"),
            get("/src/systems/world/collision.ts"),
          ]);
        const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
        const { state, sys } = Reflect.get(scene, "session");
        state.phase = light === "day" ? "day" : "night";
        state.elapsedSec = light === "day" ? 55 : 340;
        state.weather = deserializeWeather(
          { weatherId: "clear", remainingSec: 120 },
          state.seed,
        );
        const from = { x: x - facingX * 24, y: y - facingY * 24 };
        const to = moveWithCollision(
          sys.world,
          state.changesByObjectId,
          from.x,
          from.y,
          facingX * 24,
          facingY * 24,
          5,
          { ...from },
        );
        Object.assign(state.hero, {
          ...to,
          light: light === "day" ? 0 : 100,
          facingX,
          facingY,
        });
        scene.cameras.main.stopFollow().centerOn(x, y);
        const marker = scene.children
          .getAll()
          .find(
            (obj) => Reflect.get(obj, "texture")?.key === target,
          ) as Phaser.GameObjects.Image;
        const tile = (wx: number, wy: number) =>
          sys.world.tiles[
            Math.floor(wy / 16) * sys.world.widthTiles + Math.floor(wx / 16)
          ];
        return {
          pos: [marker.x, marker.y],
          native: [marker.width, marker.height],
          wall: tile(marker.x, marker.y - 8),
          to,
        };
      },
      { x, y, light, target, facingX, facingY },
    );
    expect(sample.native).toEqual([16, 16]);
    expect(sample.pos).toEqual(
      target === "mine-route-sign" ? [2152, 368] : [2440, 336],
    );
    expect(sample.to).toEqual({ x, y });
    if (target === "mine-return-banner") expect(sample.wall).toBe(3);
    await page.clock.runFor(48);
    await nativeImage(page, info, name);
  }
});
