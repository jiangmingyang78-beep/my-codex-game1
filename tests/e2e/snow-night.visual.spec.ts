import { writeFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";
import {
  FRAME_MS,
  fixture,
  frame,
  nativeImage,
  region,
  setup,
} from "./snow-night-fixture";

test.use({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 1 });

test.beforeEach(async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Pinned to Chromium WebGL.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    // Each navigation starts the renderer and the run from the same inputs.
    localStorage.clear();
    let seed = 1011;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
});

test("Reproduces the same snow-night frame and shows cottage depth and the Ice Ram tell", async ({
  page,
}, info) => {
  await setup(page, "off");
  await frame(page);
  const baseline = await nativeImage(page, info, "baseline");
  const front = await fixture(page);
  expect(front.heroDepth).toBeGreaterThan(front.cottageDepth!);
  expect(front.flameDepth).toBeGreaterThan(front.cottageDepth!);
  expect(front.ramPhase).toBe("windup");

  const duplicate = await nativeImage(page, info, "baseline-repeat");
  expect(duplicate.data.equals(baseline.data)).toBe(true);

  await page.evaluate(() => {
    window.__EMBERWOOD_TEST__!.getAdventureScene!()!.registry.set(
      "snowQaDraw",
      true,
    );
  });
  const flakes = await nativeImage(page, info, "snow-enabled");
  expect(flakes.data.equals(baseline.data)).toBe(false);
  await page.evaluate(() => {
    window.__EMBERWOOD_TEST__!.getAdventureScene!()!.registry.set(
      "snowQaDraw",
      false,
    );
  });
  const restored = await nativeImage(page, info, "snow-off-again");
  expect(restored.data.equals(baseline.data)).toBe(true);

  await page.evaluate(() => {
    Reflect.get(window, "snowNightFixture").advanceCombat = true;
  });
  await page.clock.runFor(FRAME_MS);
  expect((await fixture(page)).ramPhase).toBe("attack");
  const active = await nativeImage(page, info, "ram-active");
  const rail = Buffer.from([246, 219, 172, 255]);
  expect(region(baseline, 130, 116, 72, 34).includes(rail)).toBe(true);
  expect(region(active, 130, 116, 72, 34).includes(rail)).toBe(false);

  await page.evaluate(() => {
    Reflect.get(window, "snowNightFixture").pose = "behind";
  });
  await page.clock.runFor(FRAME_MS);
  const behind = await fixture(page);
  expect(behind.heroDepth).toBeLessThan(front.cottageDepth!);
  expect(behind.flameDepth).toBeLessThan(front.cottageDepth!);
  await nativeImage(page, info, "cottage-behind");
});

test("Pans across the original snow and frozen-ground edge at integer offsets", async ({
  page,
}, info) => {
  await setup(page, "seams");
  await frame(page, 20);
  const seamX = 1088,
    seamY = 920;
  const capture = async (pan: number) => {
    await page.evaluate((pan) => {
      Reflect.get(window, "snowNightFixture").pan = pan;
    }, pan);
    await page.clock.runFor(FRAME_MS);
    const { cam } = await fixture(page);
    const image = await nativeImage(page, info, `seam-${pan}`);
    return region(
      image,
      seamX - Math.round(cam!.x),
      seamY - Math.round(cam!.y),
      64,
      16,
    );
  };
  const original = await capture(0);
  for (const shift of [1, 7, 15])
    expect(await capture(shift)).toEqual(original);
});

test("Profiles snowfall with the optional WebGL timer", async ({
  page,
}, info) => {
  const profiles = [];
  for (const mode of ["off", "on"] as const) {
    await setup(page, mode, true);
    await frame(page);
    const read = () =>
      page.evaluate(() => window.__EMBERWOOD_TEST__!.getSnowGpuProfile!()!);
    const first = await read();
    if (first.status === "measuring") {
      for (let i = 0; i < 90; i++) {
        await page.clock.runFor(FRAME_MS);
        // WebGL timer availability changes only after yielding back to the browser.
        await page.waitForTimeout(FRAME_MS);
      }
    }
    profiles.push({ mode, ...(await read()) });
  }
  expect(profiles[0].status).toBe(profiles[1].status);
  const path = info.outputPath("winter-gpu.json");
  await writeFile(path, JSON.stringify(profiles, null, 2));
  await info.attach("winter-gpu", { path, contentType: "application/json" });
  console.log(
    profiles.map(({ mode, status, samplesMs, discarded, renderer }) => ({
      mode,
      status,
      valid: samplesMs.length,
      discarded,
      renderer,
    })),
  );
});
