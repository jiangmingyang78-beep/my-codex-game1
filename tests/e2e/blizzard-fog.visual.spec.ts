import { writeFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";

test("Survival mixes edge fog over two seconds using the original storm modifiers", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.route("**/src/survival/main.js", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        "launchSurvivalEntry(run);",
        'launchSurvivalEntry(run); Reflect.set(window, "fogStudyRun", run);',
      ),
    });
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2_000));
  const { idle, samples, images } = await page.evaluate(async () => {
    const path = "/src/systems/survival/weatherSystem.ts";
    const { deserializeWeather, tickWeather, getWeatherModifiers } =
      await import(/* @vite-ignore */ path);
    const run = Reflect.get(window, "fogStudyRun");
    const canvas = run.canvas as HTMLCanvasElement;
    const ctx = run.ctx as CanvasRenderingContext2D;
    let fog: CanvasGradient | undefined;
    let alpha = -1;
    const originalGradient = ctx.createRadialGradient;
    ctx.createRadialGradient = function (...args) {
      const result = originalGradient.apply(this, args);
      if (
        args[0] === canvas.width / 2 &&
        args[1] === canvas.height / 2 &&
        args[2] === Math.min(canvas.width, canvas.height) * 0.18
      )
        fog = result;
      return result;
    };
    const originalFill = ctx.fillRect;
    ctx.fillRect = function (...args) {
      if (this.fillStyle === fog) alpha = this.globalAlpha;
      originalFill.apply(this, args);
    };
    const probe = document.createElement("canvas");
    probe.width = 100;
    probe.height = 80;
    const probeCtx = probe.getContext("2d")!;
    const clear = getWeatherModifiers(
      deserializeWeather({ weatherId: "clear", remainingSec: 120 }, 42),
    );
    const counters = { save: 0, restore: 0 };
    for (const key of ["save", "restore"] as const) {
      const original = probeCtx[key].bind(probeCtx);
      probeCtx[key] = () => {
        counters[key]++;
        original();
      };
    }
    const before = probe.toDataURL();
    for (let frame = 0; frame < 24; frame++) {
      run.weatherRenderer.updateAndDraw(
        probeCtx, 100, 80, 1 / 60, clear, false, undefined,
        { x: 130, y: 40, radius: 20, strength: 1 },
      );
    }
    const idle = { ...counters, identicalPixels: before === probe.toDataURL() };
    run.weatherRenderer.resetFog();
    const snow = deserializeWeather(
      { weatherId: "light_snow", remainingSec: 120 },
      42,
    );
    run.weatherMods = getWeatherModifiers(snow);
    run.frameDt = 0;
    run.draw();
    const storm = deserializeWeather(
      {
        weatherId: "blizzard",
        previousWeatherId: "light_snow",
        transitionAlpha: 0,
        remainingSec: 120,
      },
      42,
    );
    const samples = [];
    const images: string[] = [];
    for (let f = 0; f <= 120; f++) {
      const dt = f === 0 ? 0 : 1 / 60;
      tickWeather(storm, dt, 2);
      run.weatherMods = getWeatherModifiers(storm);
      run.frameDt = dt;
      run.draw();
      if (f % 60 !== 0) continue;
      const mods = run.weatherMods;
      samples.push({
        sec: f / 60,
        fog: alpha,
        fogRule: mods.fogAlpha,
        lightRadius: mods.lightRadiusMult,
        particleCount: mods.particleCount,
        particleKind: mods.particleKind,
        wind: mods.windX,
      });
      images.push(canvas.toDataURL());
    }
    return { idle, samples, images };
  });
  expect(idle).toEqual({ save: 0, restore: 0, identicalPixels: true });
  expect(samples).toHaveLength(3);
  for (const [i, value] of [0.04, 0.15, 0.26].entries())
    expect(samples[i].fog).toBeCloseTo(value, 3);
  expect(samples[2].fogRule).toBeCloseTo(0.095, 3);
  expect(samples.map((sample) => sample.particleKind)).toEqual([
    "snow",
    "snow",
    "snow",
  ]);
  expect(samples.map((sample) => sample.particleCount)).toEqual([55, 41, 28]);
  for (const sample of samples) {
    const progress = sample.sec / 8;
    expect(sample.lightRadius).toBeCloseTo(0.96 - 0.18 * progress, 5);
    expect(sample.wind).toBeCloseTo(
      (-18 - 117 * progress) * (1 + 0.18 * Math.sin(0.8 * sample.sec)),
      5,
    );
  }
  await writeFile(
    info.outputPath("fog-study.json"),
    JSON.stringify(samples, null, 2),
  );
  await Promise.all(
    images.map((image, i) =>
      writeFile(
        info.outputPath(`fog-${i}s.png`),
        Buffer.from(image.split(",", 2)[1], "base64"),
      ),
    ),
  );
});
