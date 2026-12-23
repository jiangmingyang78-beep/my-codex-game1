import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { captureCamp, captureScene } from "./art-camp.fixture";

const survivalEntry = "/src/survival";

async function exposeSurvival(page: Page) {
  await page.clock.install();
  await page.route(`**${survivalEntry}/main.js`, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({
      response,
      body: body.replace(
        "launchSurvivalEntry(run);",
        'launchSurvivalEntry(run); Reflect.set(window, "winterRun", run);',
      ),
    });
  });
  await page.route(
    `**${survivalEntry}/survivalEntryWorld.js`,
    async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({
        response,
        body: body.replace(
          "ambientScale: () => run.ambientQuality,",
          'ambientScale: () => run.ambientQuality, observeSpawn: (...args) => Reflect.get(window, "winterParticleProbe")?.(...args),',
        ),
      });
    },
  );
  await page.addInitScript(() => {
    const decoded = new Set<AudioBuffer>();
    const cues: number[] = [];
    Reflect.set(window, "winterAudio", { decoded, cues });
    const originalDecode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (bytes) {
      const clip = await originalDecode.call(this, bytes);
      decoded.add(clip);
      return clip;
    };
    const originalStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && decoded.has(this.buffer))
        cues.push(this.buffer.length);
      originalStart.apply(this, args);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.evaluate(() => Reflect.get(window, "winterRun").unlockAudio());
  await expect
    .poll(() =>
      page.evaluate(() => Reflect.get(window, "winterAudio").decoded.size),
    )
    .toBe(2);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2_000));
}

test("Survival steps cross wet snow to bare stone and respect mute", async ({
  page,
}, info) => {
  await exposeSurvival(page);
  const result = await page.evaluate(() => {
    const run = Reflect.get(window, "winterRun");
    const { cues } = Reflect.get(window, "winterAudio");
    const surfaceAt = (x: number, y: number) => {
      const tile = run.tileAt(x, y);
      const meta = run.seededWorld.getTileMeta(
        Math.floor(x / 16),
        Math.floor(y / 16),
      );
      if (meta.snowDepth >= 0.18 && tile !== 4) return "snow";
      return tile === 3 || tile === 7 || meta.material === "stone"
        ? "stone"
        : "other";
    };
    let route: { x: number; y: number } | undefined;
    for (let ty = 1; ty < 76 && !route; ty++) {
      const y = ty * 16 + 8;
      for (let x = 12; x < 1216; x += 4) {
        if (
          [20, 40, 60, 80].map((i) => surfaceAt(x + i, y)).join() !==
          "snow,snow,stone,stone"
        )
          continue;
        if (
          !Array.from({ length: 43 }, (_, i) =>
            run.clearAt(x + i * 2, y, 4),
          ).every(Boolean)
        )
          continue;
        route = { x, y };
        break;
      }
    }
    if (!route)
      throw new Error("Seed 42 has no clear 80 px snow-to-stone route.");
    Object.assign(run.player, { ...route, walk: 0, action: null });
    run.footTravel = 0;
    run.enemies = [];
    run.autoAttackEnabled = false;
    const sequence: { cue: string; x: number; y: number }[] = [];
    const play = run.sound;
    run.sound = (cue: string) => {
      if (/^(wetSnow|stepStone)/.test(cue))
        sequence.push({ cue, x: run.player.x, y: run.player.y });
      play(cue);
    };
    const before = cues.length;
    const fixedStep = 1 / 120;
    run.keys.add("d");
    for (let i = 0; i < 360 && sequence.length < 4; i++) run.update(fixedStep);
    run.keys.clear();
    const walked = sequence.slice();
    for (let i = 0; i < 30; i++) run.update(fixedStep);
    const idle = sequence.length - walked.length;
    const decodedVoices = cues.slice(before);
    run.muted = true;
    run.setMuted(true);
    play("wetSnowLeft");
    return {
      route,
      walked,
      idle,
      decodedVoices,
      mutedVoices: cues.slice(before).length,
    };
  });
  expect(result.walked.map(({ cue }) => cue)).toEqual([
    "wetSnowRight",
    "wetSnowLeft",
    "stepStone",
    "stepStone",
  ]);
  expect(result.idle).toBe(0);
  expect(new Set(result.decodedVoices).size).toBe(2);
  expect(result.mutedVoices).toBe(2);
  await writeFile(
    info.outputPath("footsteps.json"),
    JSON.stringify(result, null, 2),
  );
});

test("Survival Canvas pool measures mixed mining and combat and a saturated burst", async ({
  page,
}, info) => {
  await exposeSurvival(page);
  const result = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const [
      { createRng },
      { createSurvivalSeedEnemy, getSharedSurvivalEnemies },
    ] = await Promise.all([
      load("/src/core/rng.ts"),
      load("/src/shared/monsterCatalog.js"),
    ]);
    const run = Reflect.get(window, "winterRun");
    const oreCells: { x: number; y: number; standX: number; standY: number }[] =
      [];
    for (let y = -96; y < 96 && oreCells.length < 12; y++) {
      for (let x = -96; x < 96 && oreCells.length < 12; x++) {
        if (
          run.terrainTile(x, y) !== 6 ||
          run.rockMaterial(x, y, 6) !== "copper"
        )
          continue;
        const standX = x * 16 + 8;
        const standY = [y * 16 + 28, y * 16 - 12].find(
          (py) => run.clearAt(standX, py, 4) && run.clearAt(standX + 12, py, 4),
        );
        if (standY !== undefined) oreCells.push({ x, y, standX, standY });
      }
    }
    const results = [];
    const enemyId = getSharedSurvivalEnemies()[0].id;
    for (const seed of [1213, 42, 937]) {
      Math.random = createRng(seed);
      run.clearParticles();
      const metrics = {
        seed,
        peak: 0,
        spawned: 0,
        rejected: 0,
        replaced: 0,
        copper: 0,
        hits: 0,
        rings: 0,
      };
      Reflect.set(
        window,
        "winterParticleProbe",
        (live: number, evicted: unknown) => {
          metrics.peak = Math.max(metrics.peak, live);
          metrics.spawned++;
          if (evicted !== undefined) metrics.replaced++;
        },
      );
      const play = run.sound;
      run.sound = (cue: string) => {
        if (cue === "copperBreak") metrics.copper++;
        if (["hit", "finisher", "boss"].includes(cue)) metrics.hits++;
        play(cue);
      };
      // For each seed, process four untouched veins at the normal 350 ms strike cadence.
      for (const { x, y, standX, standY } of oreCells.slice(
        results.length * 4,
        results.length * 4 + 4,
      )) {
        Object.assign(run.player, { x: standX, y: standY });
        run.camera.x = standX - 190;
        run.camera.y = standY - 100;
        for (let i = 0; i < run.harvestResource(6).hits; i++) {
          run.actSurvival({ x, y }, "axe");
          if (run.player.cooldown <= 0) {
            run.enemies = [6, 9, 12].map((dx, index) =>
              createSurvivalSeedEnemy(enemyId, standX + dx, standY, index),
            );
            run.attack(1, 0);
          }
          metrics.rings += run.impactRings.length;
          for (let f = 0; f < 21; f++) {
            run.tick += 1 / 60;
            run.effects(1 / 60);
            run.player.cooldown -= 1 / 60;
          }
        }
      }
      run.sound = play;
      results.push(metrics);
    }
    run.clearParticles();
    const saturation = { peak: 0, spawned: 0, replaced: 0 };
    Reflect.set(
      window,
      "winterParticleProbe",
      (live: number, evicted: unknown) => {
        saturation.peak = Math.max(saturation.peak, live);
        saturation.spawned++;
        if (evicted !== undefined) saturation.replaced++;
      },
    );
    for (let i = 0; i < 25; i++)
      run.sparks(run.player.x, run.player.y, "#c89873", 48, "stone");
    return { oreCellsFound: oreCells.length, results, saturation };
  });
  await writeFile(
    info.outputPath("particle-stress.json"),
    JSON.stringify(result, null, 2),
  );
  expect(result.results.map((r) => r.copper)).toEqual([4, 4, 4]);
  expect(
    result.results.every((r) => r.hits > 0 && r.rings > 0 && r.replaced === 0),
  ).toBe(true);
  expect(result.saturation.peak).toBe(600);
  expect(result.saturation.replaced).toBeGreaterThan(0);
});

test("River camp baseline repeats daylight, night and blizzard on one camera", async ({
  page,
  browser,
  baseURL,
}, info) => {
  const viewport = { width: 1280, height: 720 };
  await page.setViewportSize(viewport);
  const first = await captureCamp(page, 1, info);
  // A navigation saves the world. A fresh context prevents a previous camp
  // from satisfying the placement checks without spending any materials.
  const repeat = await browser.newPage({ baseURL, viewport });
  const errors: string[] = [];
  repeat.on("pageerror", (error) => errors.push(error.message));
  repeat.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  try {
    expect(await captureCamp(repeat, 2, info)).toEqual(first);
    expect(errors).toEqual([]);
  } finally {
    await repeat.close();
  }
  await page.locator("#game").evaluate((canvas) => canvas.remove());
  await expect(captureScene(page, "day", info, 3)).rejects.toThrow(
    "Missing or invalid Survival canvas",
  );
});
