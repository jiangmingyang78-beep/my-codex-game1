import { readFile, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { RunSession } from "../../src/frontend/src/game/session/RunSession";
import { startLiveRun } from "./hmr-fixture";

test("actual React HUD commits are isolated during idle, movement and an ink change", async ({ page }) => {
  await page.addInitScript(() => {
    type Fiber = {
      type?: { name?: string; type?: { name?: string } };
      flags: number;
      child?: Fiber;
      sibling?: Fiber;
    };
    const watched = ["Hud", "VitalsPanel", "InventoryReadout", "InkAbilityHud"];
    const counts: Record<string, number> = Object.fromEntries(watched.map((name) => [name, 0]));
    const seen: Record<string, Fiber> = {};
    const renderers = new Map<number, unknown>();
    Object.assign(window, {
      __HUD_COMMITS__: counts,
      __REACT_DEVTOOLS_GLOBAL_HOOK__: {
        supportsFiber: true,
        renderers,
        inject(renderer: unknown) {
          renderers.set(1, renderer);
          return 1;
        },
        onCommitFiberRoot: (_id: number, root: { current: Fiber }) => {
          const visit = (fiber?: Fiber) => {
            for (; fiber; fiber = fiber.sibling) {
              const name = fiber.type?.name ?? fiber.type?.type?.name;
              // React's PerformedWork flag tracks fibers rendered during this commit.
              if (name && name in counts) {
                if (seen[name] !== fiber && (fiber.flags & 1)) counts[name]++;
                seen[name] = fiber;
              }
              visit(fiber.child);
            }
          };
          visit(root.current);
        },
      },
    });
  });
  const sample = () => page.evaluate(async () => {
    const hudPath = "/src/core/ecs/hudTraits.ts";
    const inkPath = "/src/features/ink/sim/inkStatusTrait.ts";
    const { hudWorld, HUD_ENTITY } = await import(hudPath);
    const { InkStatusTrait } = await import(inkPath);
    await new Promise(requestAnimationFrame);
    const counts = (window as Window & {
      __HUD_COMMITS__: Record<string, number>;
    }).__HUD_COMMITS__;
    const ink = hudWorld.read(HUD_ENTITY, InkStatusTrait);
    return {
      counts,
      version: hudWorld.version(HUD_ENTITY, InkStatusTrait),
      wet: ink.wet,
      brittle: ink.brittle,
      caption: document.querySelector("[data-hud-ink]")!.textContent,
    };
  });
  type Sample = Awaited<ReturnType<typeof sample>>;
  function expectIsolated(before: Sample, after: Sample) {
    expect(after.counts.Hud).toBe(before.counts.Hud);
    expect(after.counts.InventoryReadout).toBe(before.counts.InventoryReadout);
    // Wet and brittle can change even at stage zero. Count real trait updates.
    expect(after.counts.InkAbilityHud - before.counts.InkAbilityHud)
      .toBe(after.version - before.version);
    expect(after.caption?.includes("Wet")).toBe(after.wet && !after.brittle);
    expect(after.caption?.includes("Brittle")).toBe(after.brittle);
  }
  const heroX = () => page.evaluate(() => (window.__EMBERWOOD_TEST__!.getAdventureScene!() as unknown as {
    session: RunSession;
  }).session.state.hero.x);
  await startLiveRun(page);
  const mounted = await sample();
  for (const n of Object.values(mounted.counts)) expect(n).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  const idle = await sample();
  expectIsolated(mounted, idle);

  const x = await heroX();
  await page.keyboard.down("KeyD");
  await expect.poll(heroX).toBeGreaterThan(x + 3);
  await page.waitForTimeout(400);
  await page.keyboard.up("KeyD");
  const moving = await sample();
  expectIsolated(idle, moving);

  await page.keyboard.down("KeyC");
  await expect(page.locator("[data-hud-ink]")).toContainText("1 · Faded Verdant");
  await page.keyboard.up("KeyC");
  const changed = await sample();
  expect(changed.counts.InkAbilityHud).toBeGreaterThan(moving.counts.InkAbilityHud);
  expectIsolated(moving, changed);
  console.log("HUD commits", JSON.stringify([mounted, idle, moving, changed].map(s => s.counts)));
});

test("A2 swaps the AI plan on the same living enemy and rejects an invalid opcode", async ({ page }) => {
  const file = "src/frontend/src/data/enemies.json";
  const original = await readFile(file, "utf8");
  await startLiveRun(page);
  await page.getByRole("button", { name: "Open the debug panel for DeV" }).click();
  const inspector = page.getByRole("region", { name: "Frame inspector" });
  await inspector.getByRole("button", { name: "Pause (F8)" }).click();
  await expect(inspector.getByRole("button", { name: "Resume (F8)" })).toBeVisible();
  const status = inspector.getByLabel("Hot reload status");

  const measure = () => page.evaluate(async () => {
    const { session } = window.__EMBERWOOD_TEST__!.getAdventureScene!() as unknown as { session: RunSession };
    const { clock } = session.tape!.simulation;
    const state = session.state;
    const debug = "/src/game/ui/commands.ts";
    const { commands } = await import(debug);
    if (!Object.values(state.enemiesById).some((actor) => actor.enemyId === "snow_weasel"))
      commands.dev.spawnEnemy("snow_weasel");
    const actor = Object.values(state.enemiesById).find((row) => row.enemyId === "snow_weasel")!;
    const runner = "/src/core/ai/aiRunner.ts";
    const { runEnemyAi } = await import(runner);
    const compiler = "/src/core/ai/compileEnemyAi.ts";
    const { enemyAiPrograms } = await import(compiler);
    const { enemies, tileSize } = session.sys.data;
    const before = { ...actor };
    runEnemyAi(enemyAiPrograms(session.sys.data).get(actor.enemyId), Object.assign(actor, { phase: "chase" }), 1 / 60, state.hero, {
      config: enemies.get(actor.enemyId),
      distance: 0,
      tileSize,
      emitEvent() {},
    });
    const duration = actor.phaseSec;
    Object.assign(actor, before);
    return { duration, run: state.runId, enemy: actor.id, hp: actor.hp, tick: clock.ticks };
  });

  const baseline = await measure();
  const edit = async (cue: Record<string, unknown>) => {
    const json = JSON.parse(original);
    const row = json.enemies.find(({ id }: { id: string }) => id === "snow_weasel");
    row.ai = { chase: { engage: { actions: { cue } } } };
    await page.waitForTimeout(160);
    await writeFile(file, JSON.stringify(json, null, 2));
  };
  try {
    await edit({ duration: 0.88 });
    await expect(status).toContainText("Hot reloaded enemies.json");
    expect(await measure()).toEqual({ ...baseline, duration: 0.88 });
    await edit({ op: "UnknownNode" });
    await expect(status).toContainText("Reload rejected enemies.json");
    await expect(inspector.locator("pre")).toContainText("ai.chase.engage.actions.cue.op: unknown variant UnknownNode");
    expect(await measure()).toEqual({ ...baseline, duration: 0.88 });
  } finally {
    await page.waitForTimeout(160);
    await writeFile(file, original);
  }
  await expect(status).toContainText("Hot reloaded enemies.json");
  expect(await measure()).toEqual(baseline);
});
