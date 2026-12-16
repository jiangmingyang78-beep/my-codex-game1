import { launchAdventure } from "./launch";
import { writeFile } from "node:fs/promises";
import type { GameSceneView } from "@/game/scenes/GameSceneView";
import type { RunSession } from "@/game/session/RunSession";
import type { Page, TestInfo } from "@playwright/test";
import { PNG } from "pngjs";
import { button } from "./adventure-save-fixture";
import { expect } from "./browser-fixture";

const WIDTH = 400;
const HEIGHT = 225;
export const FRAME_MS = 16;
const CAPTURE_FRAME = 96;

type Case = "off" | "on" | "seams";
type Fixture = {
  ready: boolean;
  frame: number;
  advanceCombat: boolean;
  pose?: "behind";
  pan?: number;
  cam?: { x: number; y: number };
  heroDepth?: number;
  flameDepth?: number;
  cottageDepth?: number;
  ramPhase?: string;
  capture?: number;
  screenshot?: string;
};

export async function setup(
  page: Page,
  mode: Case,
  profileGpu = false,
  extra: Record<string, string> = {},
) {
  await page.clock.resume();
  await page.goto(
    `/?${new URLSearchParams({
      snowQa: mode === "seams" ? "off" : mode,
      snowGpu: profileGpu ? "1" : "0",
      ...extra,
    })}`,
  );
  await launchAdventure(page);
  await page.waitForFunction(() =>
    Boolean(window.__EMBERWOOD_TEST__?.getAdventureScene?.()),
  );
  await button(page, "New Game").waitFor();

  // Leave room for browser scheduling between reading the clock and pausing it.
  const time = await page.evaluate(() => Date.now() + 2_000);
  await page.clock.pauseAt(time);
  await page.evaluate(
    async ({ mode, frameMs }) => {
      const importDev = (path: string) => import(/* @vite-ignore */ path);
      const [
        { acquireEnemy, releasePopulation },
        { deserializeWeather },
        { createRng },
        { createBossFsm },
      ] = await Promise.all([
        importDev("/src/systems/combat/spawnPopulation.ts"),
        importDev("/src/systems/survival/weatherSystem.ts"),
        importDev("/src/core/rng.ts"),
        importDev("/src/systems/combat/bossFsm.ts"),
      ]);
      const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
      const game = scene.sys.game;
      const fixture: Fixture = { ready: false, frame: 0, advanceCombat: false };
      Reflect.set(window, "snowNightFixture", fixture);
      game.loop.stop();

      let session: RunSession;
      let view: GameSceneView;
      let ramId: string;
      const beginCapture = (readyView: GameSceneView) => {
        session = Reflect.get(scene, "session");
        view = readyView;
        const { state, sys } = session;
        const camera = scene.cameras.main;
        Reflect.set(scene, "screen", "paused");
        state.seed = state.rngState = 1011;
        Math.random = createRng(1011);
        state.elapsedSec = 340;
        state.phase = "night";
        state.day = 1;
        state.weather = deserializeWeather(
          { weatherId: "light_snow", remainingSec: 90 },
          state.seed,
        );
        releasePopulation(state);
        const seams = mode === "seams";
        Object.assign(state.hero, {
          x: seams ? 1110 : 250,
          y: seams ? 944 : 347,
          light: 93,
          facingX: 1,
          facingY: 0,
        });
        camera.stopFollow().centerOn(seams ? 1128 : 247, seams ? 921.5 : 359.5);
        scene.scene.stop("Toast");
        if (!seams) {
          const ram = acquireEnemy(
            "visual-ice-ram",
            "ice_ram",
            "camp_edge_weasel",
            181,
            379,
            sys.data.enemies.get("ice_ram")!.maxHp,
            null,
          );
          Object.assign(ram, {
            phase: "windup",
            bossFsm: Object.assign(createBossFsm(), {
              phase: "windup",
              remainingSec: 0.32,
              durationSec: 0.75,
            }),
            targetId: "player",
            phaseSec: 0.32,
            dirX: 1,
            dirY: 0,
          });
          state.enemiesById[ram.id] = ram;
          ramId = ram.id;
        }
        const cottage = scene.children
          .getAll()
          .find(
            (obj) =>
              Reflect.get(obj, "texture")?.key === "adventure-winter-cottage",
          );
        fixture.cottageDepth = cottage && Reflect.get(cottage, "depth");
        fixture.ready = true;
      };

      window.setInterval(() => {
        if (!fixture.ready) {
          // Phaser CREATE can precede the asynchronous world texture bake.
          const readyView = Reflect.get(scene, "view") as GameSceneView | null;
          if (readyView) beginCapture(readyView);
          else game.step(100_000, frameMs);
          return;
        }
        const { state } = session;
        const still =
          fixture.pose === "behind" ||
          fixture.pan !== undefined ||
          fixture.capture;
        if (fixture.capture && --fixture.capture === 0) {
          game.renderer.snapshot((image) => {
            fixture.screenshot = (image as HTMLImageElement).src;
          });
        }
        const camera = scene.cameras.main;
        if (fixture.pose === "behind") state.hero.y = 308;
        if (fixture.pan !== undefined)
          camera.centerOn(1128 + fixture.pan, 921.5 + fixture.pan);
        if (fixture.advanceCombat) {
          state.enemiesById[ramId].bossFsm!.remainingSec = 0.001;
          Reflect.set(scene, "screen", "playing");
        }
        if (!still) fixture.frame++;
        const stepMs = still ? 0 : fixture.advanceCombat ? 1000 / 60 : frameMs;
        game.step(100_000 + fixture.frame * frameMs, stepMs);
        fixture.cam = { x: camera.scrollX, y: camera.scrollY };
        fixture.heroDepth = view.entities.hero.depth;
        const heroArt = Reflect.get(view.entities, "heroArt");
        fixture.flameDepth = Reflect.get(heroArt, "emissive")?.depth;
        fixture.ramPhase = state.enemiesById[ramId]?.phase;
        if (fixture.advanceCombat) {
          fixture.advanceCombat = false;
          Reflect.set(scene, "screen", "paused");
        }
      }, frameMs);

      document
        .querySelector<HTMLButtonElement>(
          '[data-ocid="title.new_game_button"]',
        )!
        .click();
    },
    { mode, frameMs: FRAME_MS },
  );

  await expect
    .poll(
      async () => {
        await page.clock.runFor(2 * FRAME_MS);
        return (await fixture(page)).ready;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  await expect(
    page.locator("canvas[data-test-webgl=ready]").first(),
  ).toBeVisible();
}

export const fixture = (page: Page): Promise<Fixture> =>
  page.evaluate(() => Reflect.get(window, "snowNightFixture"));

export async function frame(page: Page, target = CAPTURE_FRAME) {
  await page.clock.runFor((target - (await fixture(page)).frame) * FRAME_MS);
  expect((await fixture(page)).frame).toBe(target);
}

export async function nativeImage(
  page: Page,
  info: TestInfo,
  name: string,
): Promise<PNG> {
  await page.evaluate(() => {
    const scene: Fixture = Reflect.get(window, "snowNightFixture");
    scene.screenshot = undefined;
    scene.capture = 2;
  });
  await page.clock.runFor(2 * FRAME_MS);
  const screenshot = () =>
    page.evaluate(
      () => (Reflect.get(window, "snowNightFixture") as Fixture).screenshot,
    );
  await expect.poll(screenshot).toMatch(/^data:image\/png/);
  const bytes = Buffer.from((await screenshot())!.split(",", 2)[1], "base64");
  const image = PNG.sync.read(bytes);
  expect([image.width, image.height]).toEqual([WIDTH, HEIGHT]);
  const path = info.outputPath(`${name}.png`);
  await writeFile(path, bytes);
  await info.attach(name, { path, contentType: "image/png" });
  return image;
}

export function region(
  image: PNG,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  return Buffer.concat(
    Array.from({ length: height }, (_, row) => {
      const i = ((y + row) * WIDTH + x) * 4;
      return image.data.subarray(i, i + width * 4);
    }),
  );
}
