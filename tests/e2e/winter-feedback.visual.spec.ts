import { writeFile } from "node:fs/promises";
import { EVT } from "../../src/frontend/src/core/events";
import { expect, test } from "./browser-fixture";
import { frame, nativeImage, region, setup } from "./snow-night-fixture";

test("captures an Adventure camp pine under moonlight and torchlight", async ({
  page,
}, info) => {
  await setup(page, "off");
  await frame(page);
  const exportAtlas = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { state, sys } = Reflect.get(scene, "session");
    const camp = sys.world.campfire;
    const pines = scene.children
      .getAll()
      .filter((object) =>
        Reflect.get(object, "texture")?.key.startsWith("snow_pine_camp_"),
      ) as Phaser.GameObjects.Image[];
    const pine = pines
      .filter((tree) => Math.hypot(tree.x - camp.x, tree.y - camp.y) > 55)
      .sort(
        (a, b) =>
          Math.hypot(a.x - camp.x - 43, a.y - camp.y - 40) -
          Math.hypot(b.x - camp.x - 43, b.y - camp.y - 40),
      )[0];
    Object.assign(state.hero, { x: pine.x - 20, y: pine.y + 3, light: 0 });
    scene.cameras.main.stopFollow().centerOn(pine.x, pine.y - 6);
    return (
      scene.textures
        .get("terrain-snow-variants")
        .getSourceImage() as HTMLCanvasElement
    ).toDataURL();
  });
  const moon = await nativeImage(page, info, "pine-moon");
  await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    Reflect.get(scene, "session").state.hero.light = 93;
  });
  const torch = await nativeImage(page, info, "pine-torch");
  expect(
    region(moon, 186, 91, 28, 33).equals(region(torch, 186, 91, 28, 33)),
  ).toBe(false);
  await writeFile(
    info.outputPath("snow-variants-before.png"),
    Buffer.from(exportAtlas.split(",", 2)[1], "base64"),
  );
});

test("Adventure ice impacts return after playback, result and scene shutdown", async ({
  page,
}) => {
  await setup(page, "off");
  const result = await page.evaluate(async (type) => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const [{ burstRiposteElements }, { acquireEnemy }, { TILE }] =
      await Promise.all([
        load("/src/systems/combat/riposteElements.ts"),
        load("/src/systems/combat/spawnPopulation.ts"),
        load("/src/systems/world/worldTypes.ts"),
      ]);
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const session = Reflect.get(scene, "session");
    const { state, sys } = session;
    const layer = Reflect.get(scene, "view").iceImpacts;
    const active = Reflect.get(layer, "active") as Set<{
      image: Phaser.GameObjects.Image;
    }>;
    const free = Reflect.get(layer, "free") as unknown[];
    const { tileSize, tiles, widthTiles } = sys.world;
    const iceCell =
      Math.floor(state.hero.y / tileSize) * widthTiles +
      Math.floor(state.hero.x / tileSize);
    tiles[iceCell] = TILE.ice;
    const wolf = acquireEnemy(
      "ice-test-wolf",
      "ash_wolf",
      "fixture",
      state.hero.x + 14,
      state.hero.y,
      30,
      null,
    );
    state.enemiesById[wolf.id] = wolf;
    const riposteEvents: { type: string }[] = [];
    burstRiposteElements(state, sys, riposteEvents);
    Reflect.get(scene, "present").call(scene, {
      events: riposteEvents,
      unlockedNotes: [],
      unlockedHeroes: [],
      unlockedCrossMode: [],
      autosaved: false,
    });
    const fromRiposte = active.size;
    layer.clear();
    const events = Array.from({ length: 32 }, (_, i) => ({
      type,
      x: 200 + i,
      y: 344,
      payload: {},
    }));
    layer.emit(events);
    const burst = active.size;
    const firstX = active.values().next().value?.image.x;
    let fourthFrame = false;
    for (let i = 0; i < 16; i++) {
      layer.update(0.016);
      fourthFrame ||= [...active].some(({ image }) => image.frame.name === 3);
    }
    const completed = active.size;
    const recovered = free.length;
    layer.emit(events.slice(0, 3));
    state.hero.hp = 0;
    session.setPaused(false);
    Reflect.get(scene, "present").call(scene, session.advance(0.05, {}, []));
    const cancelled = active.size;
    layer.emit(events.slice(0, 3));
    scene.scene.stop();
    scene.scene.manager.processQueue();
    return {
      burst,
      fromRiposte,
      firstX,
      fourthFrame,
      completed,
      recovered,
      cancelled,
      stopped: active.size,
      released: free.length,
    };
  }, EVT.iceImpact);
  expect(result).toEqual({
    burst: 16,
    fromRiposte: 1,
    firstX: 216,
    fourthFrame: true,
    completed: 0,
    recovered: 16,
    cancelled: 0,
    stopped: 0,
    released: 0,
  });
});
