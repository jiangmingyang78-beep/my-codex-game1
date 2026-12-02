import { writeFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";
import { openWorld } from "./survival-surface-fixture";

test("opt-in mining vibration pulses once on a real vein completion", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const pulses: number[] = [];
    Reflect.set(window, "miningPulses", pulses);
    Object.defineProperty(navigator, "vibrate", {
      writable: true,
      configurable: true,
      value: (ms: number) => {
        pulses.push(ms);
        return true;
      },
    });
  });
  await openWorld(page);
  await page.locator("#survivalSettings").click();
  await expect(page.locator("#miningHaptics")).not.toBeChecked();
  await page.locator("#miningHaptics").check();
  await page.locator("#closeSurvivalSettings").click();
  const mine = async (target = page) =>
    target.evaluate(() => {
      const run = Reflect.get(window, "surfaceRun");
      const pulses = Reflect.get(window, "miningPulses") as number[];
      run.survival.stock.copperPick = 0;
      let ore: { x: number; y: number } | undefined;
      for (let dx = -95; dx < 95 && !ore; dx++) {
        for (let dy = -25; dy < 50 && !ore; dy++) {
          const standX = dx * 16 + 8;
          const standY = dy * 16 + 28;
          if (
            run.terrainTile(dx, dy) !== 6 ||
            run.rockMaterial(dx, dy, 6) !== "copper" ||
            !run.clearAt(standX, standY, 4)
          )
            continue;
          const cell = { x: dx, y: dy };
          Object.assign(run.player, { x: standX, y: standY });
          if (run.canReachCell(cell)) ore = cell;
        }
      }
      if (!ore) throw new Error("No accessible copper vein.");
      const cues: string[] = [];
      const sparkColors: string[] = [];
      const sound = run.sound;
      const sparks = run.sparks;
      run.sound = (...args: [string]) => {
        cues.push(args[0]);
        sound(...args);
      };
      run.sparks = (
        x: number,
        y: number,
        color: string,
        n: number,
        kind: string,
      ) => {
        sparkColors.push(color);
        sparks(x, y, color, n, kind);
      };
      const hits = run.harvestResource(6).hits;
      const initial = pulses.length;
      const history = [];
      for (let i = 0; i < hits; i++) {
        run.actSurvival(ore, "axe");
        run.tick += 0.37;
        history.push(pulses.length - initial);
      }
      run.sparks = sparks;
      run.sound = sound;
      return {
        ore,
        hits,
        history,
        cues,
        sparkColors,
        completed: run.terrainTile(ore.x, ore.y) !== 6,
        pulses: pulses.slice(initial),
      };
    });
  const on = await mine();
  expect(on.completed).toBe(true);
  expect(on.history).toEqual([...Array(on.hits - 1).fill(0), 1]);
  expect(on.pulses).toEqual([24]);
  expect(on.cues.at(-1)).toBe("copperBreak");
  await page.locator("#survivalSettings").click();
  await page.locator("#miningHaptics").uncheck();
  await page.locator("#closeSurvivalSettings").click();
  const off = await mine();
  expect(off.completed).toBe(true);
  expect(off.pulses).toHaveLength(0);
  expect(off.cues).toEqual(on.cues);
  expect(off.sparkColors).toEqual(on.sparkColors);
  const unsupported = await page.context().newPage();
  try {
    await unsupported.addInitScript(() => {
      Reflect.set(window, "miningPulses", []);
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        writable: true,
        value: undefined,
      });
    });
    await openWorld(unsupported);
    await unsupported.locator("#survivalSettings").click();
    await expect(unsupported.locator("#miningHaptics")).toBeDisabled();
    await unsupported.locator("#closeSurvivalSettings").click();
    const none = await mine(unsupported);
    expect(none.completed).toBe(true);
    expect(none.pulses).toHaveLength(0);
    expect(none.cues).toEqual(on.cues);
    expect(none.sparkColors).toEqual(on.sparkColors);
    await writeFile(
      info.outputPath("mining.json"),
      JSON.stringify({ on, off, unsupported: none }),
    );
  } finally {
    await unsupported.close();
  }
});
