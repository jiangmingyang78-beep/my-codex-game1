import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4191";
const root = resolve(process.argv[2] ?? ".cache/terrain-cache-comparison");
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
const samples = [];
try {
  // Alternate the order to limit first-run and warming effects.
  for (const [pass, order] of [
    [1, [false, true]],
    [2, [true, false]],
    [3, [false, true]],
  ]) {
    for (const enabled of order) {
      const page = await browser.newPage({
        viewport: { width: 1024, height: 640 },
      });
      try {
        await page.route(
          "**/src/survival/survivalEntryLaunch.js",
          async (route) => {
            const response = await route.fetch();
            const code = await response.text();
            const loop = "requestAnimationFrame(run.frame);";
            if (!code.includes(loop))
              throw new Error("Survival frame entry changed.");
            await route.fulfill({
              response,
              body: code.replace(loop, "window.terrainProfileRun = run;"),
            });
          },
        );
        await page.goto(
          `${base}/survival.html?terrainCache=${Number(enabled)}`,
        );
        await page.locator("#openWorld").click();
        await page.locator("#seedInput").fill("42");
        await page.locator("#createWorld").click();
        await page.locator("#worldSeed").getByText("42").waitFor();
        const result = await page.evaluate(async () => {
          const run = window.terrainProfileRun;
          const { createRng } = await import("/src/core/rng.ts");
          const { deserializeWeather, getWeatherModifiers } = await import(
            "/src/systems/survival/weatherSystem.ts"
          );
          Math.random = createRng(2021);
          run.weatherMods = getWeatherModifiers(
            deserializeWeather({ weatherId: "clear", remainingSec: 120 }, 42),
          );
          run.shakeEnabled = false;
          run.enemies = [];

          const camp = { x: run.player.x, y: run.player.y };
          const bank = { x: 672, y: -304 };
          const ore = findOre();
          const ctx = run.ctx;
          const drawImage = CanvasRenderingContext2D.prototype.drawImage;
          const fillRect = CanvasRenderingContext2D.prototype.fillRect;
          let counter;

          // Count both the visible pass and rebuilding the single offscreen window.
          CanvasRenderingContext2D.prototype.drawImage = function (...args) {
            if (counter) {
              if (this === ctx) counter.images++;
              else if (this.canvas.width === 432 && this.canvas.height === 272)
                counter.rebuildImages++;
            }
            return drawImage.apply(this, args);
          };
          CanvasRenderingContext2D.prototype.fillRect = function (...args) {
            if (counter && this === ctx) counter.fills++;
            return fillRect.apply(this, args);
          };

          function stand(x, y) {
            Object.assign(run.player, { x, y });
            run.resetCamera();
          }
          function findOre() {
            for (let x = -95; x < 95; x++) {
              for (let y = -25; y < 50; y++) {
                if (
                  run.terrainTile(x, y) !== 6 ||
                  run.rockMaterial(x, y, 6) !== "copper"
                )
                  continue;
                const standX = x * 16 + 8;
                const standY = y * 16 + 28;
                if (!run.clearAt(standX, standY, 4)) continue;
                stand(standX, standY);
                if (run.canReachCell({ x, y })) return { x, y, standX, standY };
              }
            }
            throw new Error("No accessible copper vein in seed 42.");
          }
          function digest() {
            const pixels = ctx.getImageData(
              0,
              0,
              run.canvas.width,
              run.canvas.height,
            ).data;
            let hash = 2166136261;
            for (const value of pixels)
              hash = Math.imul(hash ^ value, 16777619);
            return (hash >>> 0).toString(16);
          }
          const raw = {};
          for (const scene of ["still", "shore", "mine"]) {
            const standAt =
              scene === "still"
                ? camp
                : scene === "shore"
                  ? bank
                  : { x: ore.standX, y: ore.standY };
            stand(standAt.x, standAt.y);
            run.frameDt = 1 / 60;
            for (let warm = 0; warm < 25; warm++) run.draw();
            const frames = [];
            const digests = {};
            let previous;
            let strikes = 0;
            const hits = run.harvestResource(6).hits;
            for (let index = 0; index < 120; index++) {
              const now = await new Promise((resolve) =>
                requestAnimationFrame(resolve),
              );
              const gapMs = previous === undefined ? null : now - previous;
              previous = now;
              if (scene === "shore")
                stand(bank.x + Math.round(index * 0.75), bank.y);
              if (
                scene === "mine" &&
                index >= 20 &&
                (index - 20) % 18 === 0 &&
                strikes < hits
              ) {
                strikes++;
                run.actSurvival(ore, "axe");
              }
              run.tick += run.frameDt;
              if (scene === "mine") run.effects(run.frameDt);
              counter = { images: 0, rebuildImages: 0, fills: 0 };
              const start = performance.now();
              run.draw();
              const drawMs = performance.now() - start;
              frames.push({ index, gapMs, drawMs, ...counter });
              counter = undefined;
              if ([0, 21, 57, 94, 119].includes(index))
                digests[index] = digest();
            }
            raw[scene] = {
              frames,
              digests,
              strikes,
              removed: scene === "mine" && run.terrainTile(ore.x, ore.y) !== 6,
            };
          }
          return {
            raw,
            camp,
            bank,
            ore,
            canvas: [run.canvas.width, run.canvas.height],
          };
        });
        samples.push({ pass, enabled, ...result });
        process.stdout.write(`Finished ${pass} / cache ${Number(enabled)}\n`);
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
const percentile = (values, fraction) => {
  const ordered = values.map(Number).sort((a, b) => a - b);
  return Number(ordered[Math.ceil(ordered.length * fraction) - 1].toFixed(2));
};
const summary = Object.fromEntries(
  ["still", "shore", "mine"].map((scene) => {
    const groups = [false, true].map((enabled) => {
      const runs = samples
        .filter((x) => x.enabled === enabled)
        .map((x) => x.raw[scene]);
      const frames = runs.flatMap((x) => x.frames);
      const count = frames.length;
      const mean = (key) =>
        Number((frames.reduce((sum, f) => sum + f[key], 0) / count).toFixed(1));
      const rawGaps = frames.map((x) => x.gapMs).filter((x) => x !== null);
      return {
        count,
        imageCallsPerFrame: mean("images"),
        rebuildCallsPerFrame: mean("rebuildImages"),
        visibleFillsPerFrame: mean("fills"),
        drawMsMedian: percentile(
          frames.map((x) => x.drawMs),
          0.5,
        ),
        drawMsP95: percentile(
          frames.map((x) => x.drawMs),
          0.95,
        ),
        frameGapMsP95: percentile(rawGaps, 0.95),
        frameGapsAbove35ms: rawGaps.filter((x) => x > 35).length,
        testedHashes: runs.map((x) => x.digests),
        mined: scene === "mine" ? runs.every((x) => x.removed) : undefined,
      };
    });
    return [scene, { baseline: groups[0], cached: groups[1] }];
  }),
);
await mkdir(root, { recursive: true });
await writeFile(
  resolve(root, "terrain-cache-samples.json"),
  JSON.stringify(samples),
);
await writeFile(
  resolve(root, "terrain-cache-summary.json"),
  JSON.stringify(summary, null, 2),
);
console.log(JSON.stringify(summary, null, 2));
