import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

test("entering a world restores the survival viewport and keyboard focus", async ({
  page,
}) => {
  for (const [width, height] of [[1024, 640], [1280, 720], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.locator("#createWorld").click();
    await expect(page.locator("#quickbar")).toBeVisible();
    await expect(page.locator("#game")).toBeFocused();
    await expect(page.locator("#dayClock")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#pause")).toBeInViewport({ ratio: 1 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    if (width === 1024) {
      // Reproduce the taller day-two sidebar with the tech button below the fold.
      await page.setViewportSize({ width, height: 490 });
      await expect(page.locator("#openTech")).not.toBeInViewport();
      await page.keyboard.press("t");
      await page.locator('button[data-fuel="wood"]').click();
      await page.keyboard.press("t");
      await expect(page.locator("#techDialog")).toBeHidden();
      await expect(page.locator("#openTech")).toBeFocused();
      await expect(page.locator("#dayClock")).toBeInViewport({ ratio: 1 });
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    }
  }
});

async function survival(page: Page, search = "") {
  await page.clock.install();
  await page.route("**/src/survival/main.js", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        "launchSurvivalEntry(run);",
        'launchSurvivalEntry(run); Reflect.set(window, "winterDetailRun", run);',
      ),
    });
  });
  await page.goto(`/survival.html${search}`);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
}

test("the existing ice-fishing bite plays one short splash on ice and in rain", async ({
  page,
}, info) => {
  await survival(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2_000));
  const captures = await page.evaluate(async () => {
    const path = "/src/systems/survival/weatherSystem.ts";
    const { deserializeWeather, getWeatherModifiers } = await import(
      /* @vite-ignore */ path
    );
    const run = Reflect.get(window, "winterDetailRun");
    const { fishing, fishingSpots } = run.getFishingState();
    const spot = fishingSpots[0];
    const x = spot.x * 16 + 8;
    const y = spot.y * 16 + 8;
    Object.assign(run.player, { x: x - spot.dx * 17, y: y - spot.dy * 17 });
    run.enemies = [];
    run.hitStop = 0;
    run.frameDt = 0;
    const initialTick = run.tick;
    const splash = run.fishingSplash;
    const play = splash.trigger;
    const before = () => {
      run.clearParticles();
      splash.clear();
      run.tick = initialTick;
      fishing.phase = "idle";
      run.fishAt(spot);
      const justBefore = fishing.remaining;
      if (fishing.phase !== "waiting")
        throw new Error("Fishing cast did not start.");
      return justBefore;
    };

    const result = [];
    for (const weatherId of ["clear", "ember_rain"]) {
      run.weatherMods = getWeatherModifiers(
        deserializeWeather({ weatherId, remainingSec: 120 }, 42),
      );
      for (const enabled of [false, true]) {
        let cues = 0;
        let sheet = false;
        splash.trigger = (...args: unknown[]) => {
          cues++;
          sheet = enabled && play(...args);
          return sheet;
        };
        const wait = before();
        run.updateIceFishing(wait);
        run.updateIceFishing(0.03);
        run.tick += 0.1;
        run.stepParticles(0.1);
        run.frameDt = 0;
        run.draw();
        result.push({
          enabled,
          weatherId,
          phase: fishing.phase,
          secondsLeft: fishing.remaining,
          cues,
          sheet,
          x: x - run.camera.x,
          y: y - run.camera.y,
          data: run.canvas.toDataURL(),
        });
      }
    }
    splash.trigger = play;
    return result;
  });
  expect(captures.map((v) => v.phase)).toEqual([
    "bite",
    "bite",
    "bite",
    "bite",
  ]);
  expect(captures.map((v) => v.sheet)).toEqual([false, true, false, true]);
  for (const capture of captures) {
    expect(capture.cues).toBe(1);
    expect(capture.secondsLeft).toBeCloseTo(1.17, 3);
    const suffix = capture.enabled ? "splash" : "bobber";
    const name = `fishing-${capture.weatherId}-${suffix}`;
    await writeFile(
      info.outputPath(`${name}.png`),
      Buffer.from(capture.data.split(",", 2)[1], "base64"),
    );
    await writeFile(
      info.outputPath(`${name}.json`),
      JSON.stringify({ x: capture.x, y: capture.y }),
    );
  }
});

test("the pine wind comparison uses a real cedar biome and the existing shelter gain", async ({
  page,
}, info) => {
  await survival(page, "?pineWind=1");
  const route = await page.evaluate(async () => {
    const path = "/src/systems/survival/weatherSystem.ts";
    const { deserializeWeather, getWeatherModifiers } = await import(
      /* @vite-ignore */ path
    );
    const run = Reflect.get(window, "winterDetailRun");
    run.unlockAudio();
    run.weatherState = deserializeWeather(
      { weatherId: "light_snow", remainingSec: 120 },
      42,
    );
    run.weatherMods = getWeatherModifiers(run.weatherState);
    for (let y = -65; y < 66; y++)
      for (let x = -65; x < 66; x++) {
        if (
          !Array.from(
            { length: 3 },
            (_, i) =>
              run.biomeAt(x + i, y)?.plant === "pinecone" &&
              run.clearAt((x + i) * 16 + 8, y * 16 + 8, 4),
          ).every(Boolean)
        )
          continue;
        Object.assign(run.player, { x: x * 16 + 8, y: y * 16 + 8 });
        run.enemies = [];
        return { x, y };
      }
    throw new Error("Deep cedars route missing.");
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const wind = Reflect.get(window, "winterDetailRun").survivalWind;
        return Reflect.get(wind, "inPines");
      }),
    )
    .toBe(true);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2_000));
  const levels = await page.evaluate(async () => {
    const path = "/src/systems/survival/weatherSystem.ts";
    const { shelterWindLevel } = await import(/* @vite-ignore */ path);
    const run = Reflect.get(window, "winterDetailRun");
    const wind = run.survivalWind;
    const master = Reflect.get(wind, "gain").gain as AudioParam;
    const target = master.setTargetAtTime;
    const seen: number[] = [];
    master.setTargetAtTime = function (value, when, tau) {
      seen.push(value);
      return target.call(this, value, when, tau);
    };
    wind.sync(run.getContext(), run.getMix(), shelterWindLevel(135, 0), true);
    wind.sync(run.getContext(), run.getMix(), shelterWindLevel(135, 1), true);
    wind.sync(run.getContext(), run.getMix(), 0, true);
    master.setTargetAtTime = target;
    return seen;
  });
  expect(levels[0]).toBeCloseTo(0.11, 4);
  expect(levels[1]).toBeCloseTo(0.033, 4);
  expect(levels[2]).toBe(0);
  await writeFile(
    info.outputPath("pine-wind.json"),
    JSON.stringify({ route, levels }),
  );
});
