import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { PNG } from "pngjs";
import sharp from "sharp";
import { attachPreviewScene, verifySnowVariants } from "./verifyVariants.mjs";

const stage = process.argv[2] ?? "after";
const baseURL = process.env.TERRAIN_PREVIEW_URL ?? "http://127.0.0.1:4193";
const output = path.resolve(".cache/terrain-art", stage);
fs.mkdirSync(output, { recursive: true });
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
  ["C:/Program Files/Google/Chrome/Application/chrome.exe", chromium.executablePath()].find(fs.existsSync);
const browser = await chromium.launch({ executablePath, args: [
  "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl",
] });
const results = [];
try {
  const defaults = ["webgl", "light2d-off", "canvas", ...(stage === "before" ? [] : ["missing-png"])];
  const modes = process.env.TERRAIN_PREVIEW_MODES?.split(",") ?? defaults;
  for (const mode of modes) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 640 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    if (stage === "single") await page.route("**/src/game/textures/snowVariants.ts*", async (route) => {
      const response = await route.fetch();
      const original = await response.text();
      const body = original.replace(/function snowVariantAt\([^)]*\)\s*\{[\s\S]*?\n\}/, "function snowVariantAt() { return 0;\n}");
      assert.notEqual(body, original, "Single-tile baseline must disable the variant selection");
      await route.fulfill({ response, body });
    });
    if (stage === "before") await page.route("**/src/game/scenes/BootScene.ts*", async (route) => {
      const response = await route.fetch();
      const original = await response.text();
      const body = original.replace(/snow:\s*\{\s*diffuse:\s*"snow.png"\s*\},?/, "");
      assert.notEqual(body, original, "Baseline must disable the PNG in the test response");
      await route.fulfill({ response, body });
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      const expected404 = mode === "missing-png" && message.location().url.endsWith("/assets/tiles/snow.png")
        && message.text().startsWith("Failed to load resource:") && message.text().includes("404");
      if (message.type() === "error" && !expected404) errors.push(message.text());
    });
    let missingRequests = 0;
    if (mode === "missing-png") await page.route("**/assets/tiles/snow.png", async (route) => {
      missingRequests++;
      await route.fulfill({ status: 404, body: "Intentional missing terrain fixture" });
    });
    if (mode === "canvas") await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind.includes("webgl") ? null : original.call(this, kind, ...args);
      };
    });
    const url = baseURL + (mode === "light2d-off" ? "/?light2d=0" : "/");
    await page.goto(url);
    await page.locator('[data-ocid="title.adventure_button"]').waitFor();
    await page.evaluate(async () => {
      const corePath = "/src/core/index.ts";
      const { createRun, getSystems, saveRun } = await import(corePath);
      const state = createRun({ seed: 42, runId: "terrain-art-preview" });
      state.elapsedSec = 120;
      const result = await saveRun(localStorage, state, getSystems());
      if (!result.ok) throw new Error("Could not save isolated terrain fixture");
    });
    await page.reload();
    await attachPreviewScene(page).catch(async (error) => {
      throw new Error([error.message, ...errors, await page.locator("body").innerText()].join("\n"));
    });
    const details = await page.evaluate(() => {
      const scene = window.terrainPreviewScene;
      scene.screen = "paused";
      scene.game.loop.sleep();
      const { state, sys } = scene.session;
      const candidates = Array.from(sys.world.tiles).flatMap((tile, i) => {
        const x = ((i % sys.world.widthTiles) + 0.5) * 16;
        const y = (Math.floor(i / sys.world.widthTiles) + 0.5) * 16;
        return tile === 0 && Math.hypot(x - sys.world.campfire.x, y - sys.world.campfire.y) > 200
          ? [{ x, y, distance: Math.hypot(x - 440, y - 600) }] : [];
      }).sort((a, b) => a.distance - b.distance);
      if (!candidates.length) throw new Error("No snow tile for terrain preview");
      state.hero.x = candidates[0].x;
      state.hero.y = candidates[0].y;
      state.hero.facingX = 1;
      state.hero.facingY = 0;
      state.hero.inFire = false;
      scene.cameras.main.stopFollow();
      scene.cameras.main.centerOn(state.hero.x, state.hero.y);
      const texture = scene.textures.get("terrain-snow");
      const source = texture.getSourceImage();
      const normal = texture.dataSource[0]?.source;
      const pixels = [...source.getContext("2d").getImageData(0, 0, 16, 16).data];
      return {
        seed: state.seed, hero: { x: state.hero.x, y: state.hero.y },
        viewport: { width: scene.scale.width, height: scene.scale.height },
        renderer: scene.game.renderer.type, pixels,
        normal: normal ? { width: normal.width, height: normal.height,
          pixels: [...normal.getContext("2d").getImageData(0, 0, 16, 16).data] } : null,
        inputRemoved: !scene.textures.exists("terrain-input:snow:diffuse"),
      };
    });
    assert.equal(details.seed, 42);
    assert.equal(details.renderer, mode === "canvas" ? 1 : 2);
    assert.equal(Boolean(details.normal), mode === "webgl" || mode === "missing-png");
    assert.ok(details.inputRemoved);
    if (details.normal) {
      assert.equal(details.normal.width, 16);
      assert.equal(details.normal.height, 16);
      assert.ok(details.normal.pixels.some((channel, i) => i % 4 < 2 && channel !== 128));
    }
    if (mode === "missing-png") {
      assert.ok(missingRequests > 0, "Missing PNG route must actually be exercised");
      const generated = await page.evaluate(async () => {
        const modulePath = "/src/game/textures/terrainBasePaint.ts";
        const { paintTerrainBase } = await import(modulePath);
        return [...paintTerrainBase("snow")];
      });
      assert.deepEqual(details.pixels, generated);
    } else if (stage !== "before") {
      const authored = PNG.sync.read(fs.readFileSync("src/frontend/public/assets/tiles/snow.png"));
      assert.deepEqual(Buffer.from(details.pixels), authored.data);
    }
    delete details.pixels;
    if (details.normal) delete details.normal.pixels;
    const frames = [];
    for (const [label, elapsed, fueled] of [["day", 120, true], ["night", 390, true], ["night-unlit", 390, false]]) {
      const camera = await page.evaluate(({ elapsed, fueled }) => {
        const scene = window.terrainPreviewScene;
        const { state, sys } = scene.session;
        state.elapsedSec = elapsed;
        state.phase = elapsed > 300 ? "night" : "day";
        state.hero.light = fueled ? sys.data.balance.stats.light.max : 0;
        // Settle the existing visual smoothing while core time stays frozen.
        scene.view.render("paused", 10, 2, 0);
        scene.game.step(10000, 0);
        scene.game.step(10000, 0);
        scene.pushHud();
        const cam = scene.cameras.main;
        return { scrollX: cam.scrollX, scrollY: cam.scrollY, zoom: cam.zoom };
      }, { elapsed, fueled });
      await page.locator("canvas").first().screenshot({ path: path.join(output, `${mode}-${label}.png`) });
      frames.push({ label, elapsed, fueled, camera });
    }
    const sample = (phase) => {
      const png = PNG.sync.read(fs.readFileSync(path.join(output, `${mode}-${phase}.png`)));
      const sum = [0, 0, 0];
      const factor = png.width / details.viewport.width * frames[0].camera.zoom;
      const x0 = Math.floor(png.width / 2 + 13 * factor), x1 = Math.floor(png.width / 2 + 29 * factor);
      const y0 = Math.floor(png.height / 2 - 13 * factor), y1 = Math.floor(png.height / 2 - 3 * factor);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const p = (y * png.width + x) * 4;
        for (let c = 0; c < 3; c++) sum[c] += png.data[p + c];
      }
      return sum.map((n) => n / ((x1 - x0) * (y1 - y0)));
    };
    const day = sample("day"), night = sample("night"), unlit = sample("night-unlit");
    assert.ok(day[0] > night[0], "Day must be brighter than night at the fixed snow patch");
    assert.ok(night[0] > unlit[0], "The fueled torch must brighten the fixed snow patch");
    assert.ok(night[0] - night[2] > unlit[0] - unlit[2], "Torchlight must shift the snow patch warmer");
    const variants = await verifySnowVariants(page, mode, stage);
    assert.deepEqual(errors, []);
    results.push({ mode, ...details, frames, sampledRgb: { day, night, unlit }, variants });
    console.log(`${stage}/${mode}: seed 42, diffuse/normal and day/night/unlit screenshots passed`);
    await context.close();
  }
  fs.writeFileSync(path.join(output, "results.json"), JSON.stringify(results, null, 2) + "\n");
  const canonical = results.find(({ mode }) => mode === "webgl")?.variants.placementSample;
  if (canonical) for (const result of results)
    assert.deepEqual(result.variants.placementSample, canonical, "All renderers must use the same seeded placements");
  if (["before", "after", "single", "variants"].includes(stage) && results.some(({ mode }) => mode === "webgl")) {
    const baselineStage = ["single", "variants"].includes(stage) ? "single" : "before";
    const currentStage = baselineStage === "single" ? "variants" : "after";
    const before = path.resolve(`.cache/terrain-art/${baselineStage}/results.json`);
    const after = path.resolve(`.cache/terrain-art/${currentStage}/results.json`);
    if (fs.existsSync(before) && fs.existsSync(after)) {
      const baseline = JSON.parse(fs.readFileSync(before, "utf8")).find(({ mode }) => mode === "webgl");
      const current = JSON.parse(fs.readFileSync(after, "utf8")).find(({ mode }) => mode === "webgl");
      assert.deepEqual(current.hero, baseline.hero);
      assert.deepEqual(current.frames, baseline.frames);
      const panels = [];
      for (const [i, [version, phase]] of [[baselineStage, "day"], [currentStage, "day"], [baselineStage, "night"], [currentStage, "night"]].entries()) {
        const left = (i % 2) * 1024;
        const top = Math.floor(i / 2) * 680;
        const label = `<svg width="1024" height="40"><rect width="1024" height="40" fill="#141824"/><text x="16" y="27" font-size="20" fill="#DCE7F5" font-family="sans-serif">${version} / ${phase} / seed 42</text></svg>`;
        panels.push({ input: Buffer.from(label), left, top });
        panels.push({ input: path.resolve(`.cache/terrain-art/${version}/webgl-${phase}.png`), left, top: top + 40 });
      }
      await sharp({ create: { width: 2048, height: 1360, channels: 4, background: "#141824" } })
        .composite(panels).png().toFile(path.resolve(`.cache/terrain-art/${currentStage === "variants" ? "variants-comparison" : "day-night-comparison"}.png`));
    }
  }
} finally {
  await browser.close();
}
