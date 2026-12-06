import { writeFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";
import { frame, nativeImage, region, setup } from "./snow-night-fixture";

test("Adventure covers the same 3 by 2 footprints during snow and fades them in clear weather", async ({
  page,
}, info) => {
  await setup(page, "off");
  await frame(page);
  const route = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const [{ releasePopulation }, { deserializeWeather }] = await Promise.all([
      load("/src/systems/combat/spawnPopulation.ts"),
      load("/src/systems/survival/weatherSystem.ts"),
    ]);
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { state, sys } = Reflect.get(scene, "session");
    const atmosphere = Reflect.get(Reflect.get(scene, "view"), "atmosphere");
    const layer = Reflect.get(atmosphere, "snowFootprints");
    releasePopulation(state);
    const { tiles, widthTiles, tileSize } = sys.world;
    let site: { x: number; y: number } | undefined;
    for (let y = 22; y < 32 && !site; y++) {
      for (let x = 50; x < 54 && !site; x++) {
        const tile = Array.from(
          { length: 6 },
          (_, i) => tiles[y * widthTiles + x + i],
        );
        if (tile.every((v) => v === 0))
          site = { x: x * tileSize + 8, y: y * tileSize + 8 };
      }
    }
    if (!site) throw new Error("No continuous snow route at the mill.");
    const chosen = site;
    const cam = scene.cameras.main;
    const startRoute = (weather: string) => {
      state.weather = deserializeWeather(
        { weatherId: weather, remainingSec: 90 },
        state.seed,
      );
      Object.assign(state.hero, chosen);
      layer.clear();
      layer.sync(state, sys, 0);
      for (let traveled = 2; traveled <= 72; traveled += 2) {
        state.hero.x = chosen.x + traveled;
        layer.sync(state, sys, 0);
      }
      cam.stopFollow().centerOn(chosen.x + 38, chosen.y);
    };
    const sample = (dt: number) => {
      const graphics = Reflect.get(layer, "graphics");
      const source = graphics.fillRect;
      const style = graphics.fillStyle;
      let pixels = 0;
      let opacity = 0;
      graphics.fillStyle = function (color: number, alpha: number) {
        opacity = alpha;
        return style.call(this, color, alpha);
      };
      graphics.fillRect = function (
        x: number,
        y: number,
        w: number,
        h: number,
      ) {
        pixels += w * h;
        return source.call(this, x, y, w, h);
      };
      layer.sync(state, sys, dt);
      graphics.fillRect = source;
      graphics.fillStyle = style;
      const marks = Reflect.get(layer, "footprints") as {
        x: number;
        y: number;
        bornAt: number;
      }[];
      return {
        pixels,
        opacity,
        marks: marks
          .filter((v) => Number.isFinite(v.bornAt))
          .map(({ x, y }) => ({ x, y })),
      };
    };
    Reflect.set(window, "footprintProbe", { startRoute, sample, camera: cam });
    return chosen;
  });

  const inspect = (weather: string) =>
    page.evaluate((mode) => {
      const probe = Reflect.get(window, "footprintProbe");
      probe.startRoute(mode);
      return probe.sample(0);
    }, weather);
  const sample = (dt: number) =>
    page.evaluate((n) => Reflect.get(window, "footprintProbe").sample(n), dt);
  const snowStart = await inspect("light_snow");
  expect(snowStart.pixels).toBe(30);
  await nativeImage(page, info, "tracks-snow-0");
  const snowA = await sample(0.91);
  expect(snowA.pixels).toBe(20);
  await nativeImage(page, info, "tracks-snow-09");
  const snowB = await sample(0.81);
  expect(snowB.pixels).toBe(10);
  const pan = await page.evaluate(() => {
    const probe = Reflect.get(window, "footprintProbe");
    const cam = probe.camera;
    const x = cam.scrollX;
    cam.setScroll(x + 8, cam.scrollY + 3);
    return { relativeShift: cam.scrollX - x, marks: probe.sample(0).marks };
  });
  expect(pan.relativeShift).toBe(8);
  expect(pan.marks).toEqual(snowStart.marks);
  await nativeImage(page, info, "tracks-snow-pan");
  expect((await sample(0.9)).pixels).toBe(0);

  const clearStart = await inspect("clear");
  expect(clearStart.marks).toEqual(snowStart.marks);
  expect((await sample(1.72)).pixels).toBe(30);
  await nativeImage(page, info, "tracks-clear-17");
  const fade = await sample(1.28);
  expect(fade.pixels).toBe(30);
  expect(fade.opacity).toBeLessThan(clearStart.opacity);
  expect((await sample(0.81)).pixels).toBe(0);
  await writeFile(
    info.outputPath("tracks.json"),
    JSON.stringify(
      {
        route,
        snow: [snowStart.pixels, snowA.pixels, snowB.pixels, 0],
        clear: [clearStart.pixels, fade.pixels, 0],
        fadeAlpha: fade.opacity,
        marks: snowStart.marks,
      },
      null,
      2,
    ),
  );
});

test("Old Mill lamp stays grounded and marks the path at native scale", async ({
  page,
}, info) => {
  await setup(page, "on");
  await frame(page);
  const lamp = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { state, sys } = Reflect.get(scene, "session");
    const view = Reflect.get(scene, "view");
    const image = scene.children
      .getAll()
      .find(
        (object) =>
          Reflect.get(object, "texture")?.key === "adventure-old-mill-lamp",
      ) as Phaser.GameObjects.Image;
    const { x, y } = image;
    state.hero.x = x - 96;
    state.hero.y = y + 16;
    scene.cameras.main.stopFollow().centerOn(x - 48, y - 22);
    image.setVisible(false);
    Reflect.set(window, "millLamp", image);
    const grid = view.scenery.overlay.grid;
    return {
      x,
      y,
      anchor: [image.displayOriginX, image.displayOriginY],
      scale: image.scale,
      light: grid.getLightLevel(x, y),
      pathTile:
        sys.world.tiles[
          Math.floor((y + 1) / 16) * sys.world.widthTiles + Math.floor(x / 16)
        ],
    };
  });
  const off = await nativeImage(page, info, "mill-unmarked");
  const lightBefore = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const image = Reflect.get(window, "millLamp");
    image.setVisible(true);
    return Reflect.get(scene, "view").scenery.overlay.grid.getLightLevel(
      image.x,
      image.y,
    );
  });
  const on = await nativeImage(page, info, "mill-lamp");
  const light = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const image = Reflect.get(window, "millLamp");
    return Reflect.get(scene, "view").scenery.overlay.grid.getLightLevel(
      image.x,
      image.y,
    );
  });
  expect(lamp.anchor).toEqual([32, 58]);
  expect(lamp.scale).toBe(1);
  expect(lamp.pathTile).toBe(1);
  expect(light).toEqual(lightBefore);
  expect(region(on, 232, 77, 34, 62).equals(region(off, 232, 77, 34, 62))).toBe(
    false,
  );
});

test("only the winding-up snow weasel has an exterior outline during overlap", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page, "on");
  await frame(page);
  await page.evaluate(async () => {
    const path = "/src/systems/combat/spawnPopulation.ts";
    const { acquireEnemy, releasePopulation } = await import(
      /* @vite-ignore */ path
    );
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { state } = Reflect.get(scene, "session");
    releasePopulation(state);
    const { x, y } = state.hero;
    const one = acquireEnemy(
      "study-weasel-a",
      "snow_weasel",
      "study",
      x - 31,
      y + 15,
      10,
      null,
    );
    const two = acquireEnemy(
      "study-weasel-b",
      "snow_weasel",
      "study",
      x - 25,
      y + 16,
      10,
      null,
    );
    Object.assign(two, {
      phase: "windup",
      phaseSec: 0.42,
      dirX: 1,
      dirY: 0,
      targetId: "player",
    });
    state.enemiesById[one.id] = one;
    state.enemiesById[two.id] = two;
    scene.registry.set("winterOutlineQa", false);
    const view = Reflect.get(scene, "view");
    const sample = () => {
      view.entities.sync(state, 102);
      const enemies = Reflect.get(
        Reflect.get(view.entities, "enemies"),
        "enemies",
      );
      return [one.id, two.id].map((id) =>
        Boolean(Reflect.get(enemies.get(id), "outline")?.visible),
      );
    };
    Reflect.set(window, "weaselProbe", { sample, two, scene });
    view.entities.sync(state, 102);
  });
  const off = await nativeImage(page, info, "weasel-baseline");
  const active = await page.evaluate(() => {
    const { sample, scene } = Reflect.get(window, "weaselProbe");
    scene.registry.set("winterOutlineQa", true);
    return sample();
  });
  expect(active).toEqual([false, true]);
  const on = await nativeImage(page, info, "weasel-outlined");
  expect(off.data.equals(on.data)).toBe(false);
  const faded = await page.evaluate(() => {
    const { sample, two } = Reflect.get(window, "weaselProbe");
    two.phase = "recovery";
    return sample();
  });
  expect(faded).toEqual([false, false]);
});
