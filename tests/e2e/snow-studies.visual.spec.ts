import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { frame, nativeImage, region, setup } from "./snow-night-fixture";

async function frameOpenSnow(page: Page) {
  await page.evaluate(async () => {
    const path = "/src/systems/combat/spawnPopulation.ts";
    const { releasePopulation } = await import(/* @vite-ignore */ path);
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { state, sys } = Reflect.get(scene, "session");
    const { tiles, widthTiles, tileSize, campfire } = sys.world;
    const campX = Math.floor(campfire.x / tileSize);
    const campY = Math.floor(campfire.y / tileSize);
    const choices: { x: number; y: number; score: number }[] = [];
    for (let ty = campY - 5; ty <= campY + 7; ty++) {
      for (let tx = campX + 4; tx <= campX + 12; tx++) {
        if (tiles[ty * widthTiles + tx] !== 0) continue;
        let snow = 0;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -4; dx <= 4; dx++)
            if (tiles[(ty + dy) * widthTiles + tx + dx] === 0) snow++;
        choices.push({
          x: (tx + 0.5) * tileSize,
          y: (ty + 0.5) * tileSize,
          score: snow - (Math.abs(ty - campY) + tx - campX) * 0.12,
        });
      }
    }
    const site = choices.sort((a, b) => b.score - a.score)[0];
    releasePopulation(state);
    Object.assign(state.hero, {
      x: site.x - 14,
      y: site.y + 8,
      facingX: 1,
      facingY: 0,
    });
    scene.cameras.main.stopFollow().centerOn(site.x, site.y);
  });
  await frame(page);
}

test("compares graded torchlight and three snow bands in the same Adventure frame", async ({
  page,
}, info) => {
  await setup(page, "on", false, { snowTorchStudy: "bands" });
  await frameOpenSnow(page);
  const patch = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const view = Reflect.get(scene, "view");
    const { x, y } = view.entities.torchOrigin;
    const paint = Reflect.get(Reflect.get(view, "snowTorchStudy"), "paint");
    paint.setVisible(false);
    const cam = scene.cameras.main;
    const grid = Reflect.get(view.scenery.overlay, "grid");
    return {
      x: Math.round(x - cam.scrollX),
      y: Math.round(y - cam.scrollY),
      logicalLight: grid.getLightLevel(x, y),
      painted: paint.commandBuffer.length,
    };
  });
  const graded = await nativeImage(page, info, "torch-graded");
  const logicalLight = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const view = Reflect.get(scene, "view");
    Reflect.get(Reflect.get(view, "snowTorchStudy"), "paint").setVisible(true);
    const { x, y } = view.entities.torchOrigin;
    return view.scenery.overlay.grid.getLightLevel(x, y);
  });
  const bands = await nativeImage(page, info, "torch-bands");
  expect(logicalLight).toEqual(patch.logicalLight);
  expect(patch.painted).toBeGreaterThan(0);
  expect(
    region(graded, patch.x - 42, patch.y - 42, 84, 84).equals(
      region(bands, patch.x - 42, patch.y - 42, 84, 84),
    ),
  ).toBe(false);
  expect(region(graded, 0, 0, 32, 32).equals(region(bands, 0, 0, 32, 32))).toBe(
    true,
  );
  await writeFile(
    info.outputPath("torch-location.json"),
    JSON.stringify(patch),
  );
});

test("renders the two transparent ice-lance outlines over the same Adventure path", async ({
  page,
}, info) => {
  await setup(page, "off");
  await frameOpenSnow(page);
  const variants = ["navy", "white"];
  const images = await Promise.all(
    variants.map(async (variant) => {
      const bytes = await readFile(
        resolve(
          "tools/map-viewer/previews/ice-lance",
          `ice-lance-${variant}.png`,
        ),
      );
      return `data:image/png;base64,${bytes.toString("base64")}`;
    }),
  );
  const bare = await nativeImage(page, info, "lance-background");
  await page.evaluate(async (sources) => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    await Promise.all(
      sources.map(async (source, i) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        scene.textures.addSpriteSheet(`ice-lance-study-${i}`, image, {
          frameWidth: 176,
          frameHeight: 64,
        });
      }),
    );
    const camera = scene.cameras.main;
    const sprite = scene.add
      .image(camera.scrollX + 225, camera.scrollY + 105, "ice-lance-study-0", 8)
      .setOrigin(146 / 176, 0.5)
      .setDepth(3005);
    Reflect.set(window, "lanceStudySprite", sprite);
  }, images);
  const navy = await nativeImage(page, info, "lance-navy");
  await page.evaluate(() => {
    Reflect.get(window, "lanceStudySprite").setTexture("ice-lance-study-1", 8);
  });
  const white = await nativeImage(page, info, "lance-white");
  const tip = (im: typeof bare) => region(im, 210, 91, 34, 29);
  expect(tip(navy).equals(tip(white))).toBe(false);
  expect(tip(navy).equals(tip(bare))).toBe(false);
  expect(tip(white).equals(tip(bare))).toBe(false);
  await page.evaluate(() => {
    const sprite = Reflect.get(window, "lanceStudySprite");
    sprite.setTexture("ice-lance-study-0", 16).setX(sprite.x + 40);
  });
  const later = await nativeImage(page, info, "lance-later");
  expect(
    region(later, 250, 91, 34, 29).equals(region(bare, 250, 91, 34, 29)),
  ).toBe(false);
});

test("compares a riposte with zero and 50 ms of actor pose hold", async ({
  page,
}, info) => {
  const runs = [];
  for (const duration of [0, 50]) {
    await setup(page, "on", false, { poseStudy: String(duration) });
    const sample = await page.evaluate(async () => {
      const load = (name: string) =>
        import(/* @vite-ignore */ `/src/systems/combat/${name}.ts`);
      const [
        { heroAttack },
        { runtimeFor },
        { acquireEnemy, releasePopulation },
      ] = await Promise.all([
        load("heroAttack"),
        load("riposteState"),
        load("spawnPopulation"),
      ]);
      const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
      const view = Reflect.get(scene, "view");
      const { state, sys } = Reflect.get(scene, "session");
      releasePopulation(state);
      state.hero.attackCooldownSec = 0;
      const place = (id: string, offset: number) =>
        acquireEnemy(
          id,
          "ash_wolf",
          "study",
          state.hero.x + offset,
          state.hero.y,
          30,
          null,
        );
      const target = place("study-target", 42);
      const bystander = place("study-bystander", 80);
      state.enemiesById[target.id] = target;
      state.enemiesById[bystander.id] = bystander;
      runtimeFor(state).armedSec = 1;
      const events: { type: string; payload: { hitCount?: number } }[] = [];
      heroAttack(state, sys, events);
      const hitCount = events.find((e) => e.type === "combat.riposte_strike")
        ?.payload.hitCount;
      Reflect.get(scene, "present").call(scene, {
        events: [
          {
            type: "combat.hit",
            x: null,
            y: null,
            payload: { kind: "strike", targetId: bystander.id },
          },
          ...events,
        ],
        unlockedNotes: [],
        unlockedHeroes: [],
        unlockedCrossMode: [],
        autosaved: false,
      });
      const hp = target.hp;
      const snowfall: number[] = [];
      const fx = view.scenery.fx;
      const tickSnow = fx.update;
      fx.update = (dt: number) => {
        snowfall.push(dt);
        tickSnow.call(fx, dt);
      };
      const start = state.elapsedSec;
      scene.sys.game.step(103000, 10);
      const snapshots = [];
      Reflect.set(scene, "screen", "playing");
      for (const ms of [10, 20, 30, 40, 50, 60]) {
        scene.sys.game.step(103000 + ms, 10);
        const floating = Reflect.get(
          Reflect.get(view.combatFeel, "floatingText"),
          "active",
        );
        snapshots.push({
          ms,
          held: Reflect.get(view, "poseStudy")?.target === target.id,
          heroPaused: view.entities.hero.anims.isPaused,
          textAge: Math.max(
            ...Array.from(floating as Set<{ ageMs: number }>, (s) => s.ageMs),
          ),
        });
      }
      return {
        hitCount,
        hp,
        elapsed: Number((state.elapsedSec - start).toFixed(6)),
        snowfall,
        snapshots,
      };
    });
    runs.push(sample);
  }
  expect(runs.map((r) => r.hitCount)).toEqual([1, 1]);
  expect(runs[0].hp).toBeLessThan(30);
  expect(runs[1].hp).toBe(runs[0].hp);
  expect(runs.map((r) => r.elapsed)).toEqual([0.06, 0.06]);
  expect(runs[1].snowfall).toEqual(runs[0].snowfall);
  expect(runs[1].snapshots.map((s) => s.textAge)).toEqual(
    runs[0].snapshots.map((s) => s.textAge),
  );
  expect(runs[0].snapshots.some((s) => s.held || s.heroPaused)).toBe(false);
  expect(runs[1].snapshots.filter((s) => s.held).map((s) => s.ms)).toEqual([
    10, 20, 30, 40,
  ]);
  expect(runs[1].snapshots.map((s) => s.heroPaused)).toEqual([
    true,
    true,
    true,
    true,
    false,
    false,
  ]);
  await writeFile(
    info.outputPath("pose-study.json"),
    JSON.stringify(runs, null, 2),
  );
});
