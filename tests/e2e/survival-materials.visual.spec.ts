import { writeFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";
import { openWorld, saveImages } from "./survival-surface-fixture";

test("two exposed mud tiles stay under the camera and recover after rain", async ({
  page,
}, info) => {
  await openWorld(page);
  const result = await page.evaluate(async () => {
    const weatherPath = "/src/systems/survival/weatherSystem.ts";
    const { deserializeWeather, getWeatherModifiers } = await import(
      /* @vite-ignore */ weatherPath
    );
    const run = Reflect.get(window, "surfaceRun");
    const images: Record<string, string> = {};
    const mud = (x: number, y: number) =>
      [1, 4].includes(run.terrainTile(x, y)) &&
      run.seededWorld.getTileMeta(x, y).material === "mud";
    let patch: { x: number; y: number } | undefined;
    for (let r = 6; r <= 64 && !patch; r++) {
      for (const y of [run.camp.y - r, run.camp.y + r]) {
        for (let x = run.camp.x - r; x <= run.camp.x + r && !patch; x++) {
          if (
            mud(x, y) &&
            mud(x + 1, y) &&
            run.clearAt(x * 16 + 8, y * 16 + 8, 4)
          )
            patch = { x, y };
        }
      }
    }
    if (!patch) throw new Error("No natural mud pair on seed 42.");
    Object.assign(run.player, { x: patch.x * 16 + 8, y: patch.y * 16 + 8 });
    run.enemies = [];
    const weather = (id: string) => {
      run.weatherMods = getWeatherModifiers(
        deserializeWeather({ weatherId: id, remainingSec: 120 }, 42),
      );
    };
    const original = run.ctx.fillRect;
    let marks: { x: number; y: number; a: number }[] = [];
    run.ctx.fillRect = function (x: number, y: number, w: number, h: number) {
      const color = String(this.fillStyle).match(
        /^rgba\(14, 22, 29, ([\d.]+)\)$/,
      );
      if (color && w === 16 && h === 16)
        marks.push({ x, y, a: Number(color[1]) });
      return original.call(this, x, y, w, h);
    };
    const draw = (dt: number, name?: string) => {
      run.frameDt = dt;
      marks = [];
      run.draw();
      if (name) images[name] = run.canvas.toDataURL();
      return marks.slice();
    };
    weather("clear");
    draw(0);
    const dry = draw(0, "mud-before");
    const beforeCamera = { ...run.camera };
    weather("heavy_rain");
    const wet = draw(1.6, "mud-rain");
    run.player.x += 14;
    const pan = draw(0.16);
    const afterCamera = { ...run.camera };
    run.player.x -= 14;
    draw(1.6);
    weather("clear");
    const afterRain = draw(0, "mud-rain-ended");
    const half = draw(2.75, "mud-half-dry");
    const shelter = run.mainCampCircle;
    const first = wet[0];
    run.mainCampCircle = () => ({ x: first.x + 8, y: first.y + 8, radius: 5 });
    const covered = draw(0);
    run.mainCampCircle = shelter;
    const reset = draw(2.8, "mud-dry");
    run.ctx.fillRect = original;
    return {
      images,
      wet,
      dry,
      pan,
      half,
      afterRain,
      covered,
      reset,
      beforeCamera,
      afterCamera,
    };
  });
  expect(result.dry).toHaveLength(0);
  expect(result.wet).toHaveLength(2);
  expect(result.pan).toEqual(result.wet);
  expect(result.beforeCamera.x).not.toEqual(result.afterCamera.x);
  expect(result.afterRain).toEqual(result.wet);
  expect(result.half[0].a).toBeCloseTo(result.wet[0].a / 2, 2);
  expect(result.covered).toEqual([result.half[1]]);
  expect(result.reset).toHaveLength(0);
  await saveImages(info, result.images);
  await writeFile(
    info.outputPath("mud.json"),
    JSON.stringify({
      wet: result.wet,
      half: result.half,
      camera: result.beforeCamera,
    }),
  );
});

test("brazier burn marks one raider through snow and rock and expires exactly", async ({
  page,
}, info) => {
  await openWorld(page);
  const result = await page.evaluate(async () => {
    const load = (p: string) => import(/* @vite-ignore */ p);
    const [{ createSurvivalSeedEnemy }, { survivalCellKey }] =
      await Promise.all([
        load("/src/shared/monsterCatalog.js"),
        load("/src/systems/survival/survivalBiomes.ts"),
      ]);
    const run = Reflect.get(window, "surfaceRun");
    const { ctx } = run;
    const images: Record<string, string> = {};
    const tests = [];
    for (const name of ["snow", "rock"]) {
      let site: { x: number; y: number } | undefined;
      for (let y = -72; y <= 72 && !site; y++)
        for (let x = -72; x <= 72 && !site; x++) {
          const valid = [x, x + 1].every((tx) => {
            const v = run.seededWorld.getTileMeta(tx, y);
            return (
              (name === "snow"
                ? v.biomeId === 4 && v.snowDepth >= 0.28
                : v.biomeId === 3 && run.terrainTile(tx, y) === 3) &&
              run.clearAt(tx * 16 + 8, y * 16 + 8, 4)
            );
          });
          if (valid && !run.elementTerrain.fireproof(x, y)) site = { x, y };
        }
      if (!site) throw new Error(`No passable test site ${name}`);
      const { x, y } = site;
      const wx = x * 16 + 8;
      const wy = y * 16 + 8;
      Object.assign(run.player, { x: wx - 14, y: wy + 26 });
      const burn = createSurvivalSeedEnemy("snow_weasel", wx, wy, 0);
      const control = createSurvivalSeedEnemy("snow_weasel", wx + 16, wy, 1);
      burn.raid = true;
      burn.phase = "windup";
      burn.dirX = 1;
      run.enemies = [burn, control];
      run.survival.builds[survivalCellKey(x, y + 1)] = "brazier";
      run.exposeRaider(burn);
      const until = burn.thermal?.burnUntil;
      if (!(until > run.survival.age))
        throw new Error("The brazier did not ignite the raider");
      let centers: number[][] = [];
      let telegraphStrokes = 0;
      const stroke = ctx.stroke;
      const old = ctx.fillRect;
      ctx.fillRect = function (px: number, py: number, w: number, h: number) {
        if (this.fillStyle === "#ffe0a0" && w === 1 && h === 1)
          centers.push([px, py]);
        return old.call(this, px, py, w, h);
      };
      ctx.stroke = function () {
        if (this.strokeStyle === "#ff985f") telegraphStrokes++;
        return stroke.call(this);
      };
      run.frameDt = 0.03;
      run.draw();
      const active = centers.slice();
      const activeTelegraphs = telegraphStrokes;
      images[`burn-${name}`] = run.canvas.toDataURL();
      const camera = { ...run.camera };
      centers = [];
      telegraphStrokes = 0;
      run.survival.age = until;
      run.draw();
      const expired = centers.length;
      images[`burn-${name}-expired`] = run.canvas.toDataURL();
      ctx.fillRect = old;
      ctx.stroke = stroke;
      tests.push({
        name,
        active,
        expired,
        telegraphs: [activeTelegraphs, telegraphStrokes],
        camera,
        wx,
        wy,
      });
    }
    return { tests, images };
  });
  for (const entry of result.tests) {
    expect(entry.active).toHaveLength(2);
    expect(
      entry.active.every(([x, y]) => x === entry.wx && y < entry.wy - 16),
    ).toBe(true);
    expect(entry.expired).toBe(0);
    expect(entry.telegraphs).toEqual([1, 1]);
  }
  await saveImages(info, result.images);
  await writeFile(info.outputPath("burn.json"), JSON.stringify(result.tests));
});

test("the 12-pixel copper comparison only substitutes the pack stock icon", async ({
  page,
}, info) => {
  for (const variant of ["stock", "candidate"]) {
    await openWorld(page, variant === "candidate" ? "?copperIcon=study" : "");
    await page.evaluate(() => {
      const run = Reflect.get(window, "surfaceRun");
      run.survival.stock.copper = 1;
      run.survival.stock.iron = 1;
      run.openPack();
    });
    const pack = page.locator("#packStock");
    const rows = pack.locator(".stock-item");
    await expect(rows.filter({ hasText: /Copper Ore/i })).toHaveCount(1);
    const images = await page.evaluate(async () => {
      const results: Record<string, string> = {};
      for (const key of ["copper", "iron"]) {
        const host = [
          ...document.querySelectorAll("#packStock .stock-item"),
        ].find((x) => x.textContent?.toLowerCase().includes(`${key} ore`))!;
        const image = host.querySelector("img")!;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 12;
        const g = canvas.getContext("2d")!;
        g.imageSmoothingEnabled = false;
        g.drawImage(image, 0, 0, 12, 12);
        results[key] = canvas.toDataURL();
        g.clearRect(0, 0, 12, 12);
        g.filter = "grayscale(1)";
        g.drawImage(image, 0, 0, 12, 12);
        results[`${key}-mono`] = canvas.toDataURL();
        Reflect.set(window, `${key}IconUrl`, image.getAttribute("src"));
      }
      return results;
    });
    const isCandidate = await page.evaluate(() =>
      String(Reflect.get(window, "copperIconUrl")).includes(
        "copper-pack-candidate.png",
      ),
    );
    expect(isCandidate).toBe(variant === "candidate");
    await saveImages(
      info,
      Object.fromEntries(
        Object.entries(images).map(([k, v]) => [`${variant}-${k}`, v]),
      ),
    );
  }
});
