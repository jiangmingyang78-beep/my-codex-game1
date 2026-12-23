import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "./browser-fixture";

type Scene = "day" | "night" | "blizzard";
const seed = 42;
const structures = [
  [57, 5, "bed"],
  [59, 5, "brazier"],
  [61, 5, "chest"],
  [57, 3, "fence"],
  [58, 3, "fence"],
  [59, 3, "fence"],
  [60, 3, "fence"],
] as const;

async function openArtCamp(page: Page) {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:10Z"));
  await page.route("**/src/survival/main.js", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    const marker = "launchSurvivalEntry(run);";
    await route.fulfill({
      response,
      body: source.replace(
        marker,
        marker + ' Reflect.set(window, "artCamp", { run, entryImports });',
      ),
    });
  });
}

async function loadSeed(page: Page) {
  await page.goto("/survival.html?renderer=canvas");
  await expect
    .poll(() => page.evaluate(() => Reflect.has(window, "artCamp")))
    .toBe(true);
  await page.locator("#openWorld").dispatchEvent("click");
  await page.locator("#seedInput").fill(String(seed));
  await page.locator("#createWorld").dispatchEvent("click");
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
  await page.evaluate(() => {
    const { run } = Reflect.get(window, "artCamp");
    run.draw();
  });
}

async function buildArtCamp(page: Page) {
  await page.evaluate((layout) => {
    const { run, entryImports } = Reflect.get(window, "artCamp");
    if (run.survival.seed !== 42 || run.terrainTile(49, 6) !== 5)
      throw new Error("Seed or west shore changed");
    const x = 58 * 16 + 8;
    const y = 6 * 16 + 8;
    if (!run.clearAt(x, y, 4) || !run.clearAt(x, y + 16, 4))
      throw new Error("Camp entrance blocked");
    Object.assign(run.player, { x, y, dx: 1, dy: 0 });
    Object.assign(run.survival.stock, {
      wood: 30,
      wool: 2,
      stone: 4,
      coal: 1,
      clay: 1,
    });
    run.survival.research.push("keji-0007");
    run.setActiveQuickSlot(3);
    for (const [tx, ty, kind] of layout) {
      run.setChosenPlan(kind);
      run.tick += 1;
      run.actSurvival({ x: tx, y: ty }, "build");
      if (run.survival.builds[entryImports.cellKey(tx, ty)] !== kind)
        throw new Error(kind + " failed: " + run.$("message").textContent);
    }
    for (let frame = 0; frame < 90; frame++) {
      run.tick += 1 / 60;
      run.survivalViews.step(1000 / 60, true);
    }
    // Discard transient construction sparks before the steady-state study.
    run.clearParticles();
    if (run.survival.stock.wood !== 17 || run.survival.research.length !== 1)
      throw new Error("Unexpected camp construction receipt");
    run.setActiveQuickSlot(0);
    Object.assign(run.player, { dx: 1, dy: 0, moving: false, action: null });
    run.resetCamera();
    run.setMessage("");
    run.renderHud();
    run.survivalHud();
  }, structures);
}

export async function captureScene(
  page: Page,
  scene: Scene,
  info: TestInfo,
  round: number,
) {
  const result = await page.evaluate((scene) => {
    const { run, entryImports } = Reflect.get(window, "artCamp");
    const canvas = document.querySelector("#game");
    if (
      !(canvas instanceof HTMLCanvasElement) ||
      canvas !== run.canvas ||
      canvas.width !== 384 ||
      canvas.height !== 224
    )
      throw new Error("Missing or invalid Survival canvas");
    const storm = scene === "blizzard";
    const time =
      scene === "night"
        ? run.dailyClock.nightStart + 1
        : run.dailyClock.duskStart / 2 + 0.01;
    run.survival.age = run.dayTime = time;
    run.weatherState = entryImports.deserializeWeather(
      {
        weatherId: storm ? "blizzard" : "clear",
        remainingSec: 120,
      },
      42,
    );
    run.weatherMods = entryImports.getWeatherModifiers(run.weatherState);
    run.$("weatherLabel").textContent = run.weatherMods.name;
    run.updateTime();
    run.survivalHud();
    run.weatherRenderer.resetFog();
    // Seed only rendering. No simulation ticks or global random changes outside this block.
    const previous = Math.random;
    let random = 42;
    try {
      Math.random = () =>
        (random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 4294967296;
      for (let frame = 1; frame <= 60; frame++) {
        run.frameDt = 1 / 30;
        run.clock = run.tick = 10 + frame / 30;
        run.draw();
      }
    } finally {
      Math.random = previous;
    }
    return {
      raw: canvas.toDataURL(),
      meta: {
        scene,
        time,
        camera: { ...run.camera },
        light: run.lighting.name,
        weather: run.weatherMods.weatherId,
        particles: run.weatherMods.particleKind,
        count: run.weatherMods.particleCount,
        wind: run.weatherMods.windX,
        player: [run.player.x, run.player.y, run.player.dx, run.player.dy],
        clock: run.$("dayClock").textContent,
        phase: run.phase,
      },
    };
  }, scene);
  const { meta } = result;
  expect(meta.phase).toBe("play");
  expect(meta.camera).toEqual({ x: 744, y: -8 });
  expect(meta.player).toEqual([936, 104, 1, 0]);
  expect(meta.light).toBe(scene === "night" ? "Late night" : "Noon");
  expect(meta.weather).toBe(scene === "blizzard" ? "blizzard" : "clear");
  if (scene === "blizzard") {
    expect(meta.particles).toBe("blizzard");
    expect(meta.count).toBeGreaterThan(0);
  }
  const raw = Buffer.from(result.raw.split(",")[1], "base64");
  const hash = createHash("sha256").update(raw).digest("hex");
  const prefix = scene + "-" + round;
  await writeFile(info.outputPath(prefix + "-canvas.png"), raw);
  const hud = await page.screenshot({
    animations: "disabled",
    path: info.outputPath(prefix + "-hud.png"),
  });
  await writeFile(
    info.outputPath(prefix + ".json"),
    JSON.stringify(
      {
        ...meta,
        seed,
        structures,
        hash,
        frames: 60,
        dt: 1 / 30,
        viewport: page.viewportSize(),
        renderer: "canvas",
        browser: page.context().browser()?.version(),
      },
      null,
      2,
    ),
  );
  return { canvas: hash, hud: createHash("sha256").update(hud).digest("hex") };
}

export async function captureCamp(target: Page, round: number, info: TestInfo) {
  await openArtCamp(target);
  await loadSeed(target);
  if (round === 1)
    await target.screenshot({ path: info.outputPath("natural.png") });
  await buildArtCamp(target);
  const hashes = [];
  for (const scene of ["day", "night", "blizzard"] as const)
    hashes.push(await captureScene(target, scene, info, round));
  expect(new Set(hashes.map((item) => item.canvas)).size).toBe(3);
  return hashes;
}
