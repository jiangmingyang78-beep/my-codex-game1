import { readFile, writeFile } from "node:fs/promises";
import { type Page, expect, test } from "@playwright/test";
import type { RunSession } from "../../src/frontend/src/game/session/RunSession";

async function start(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.locator('[data-ocid="title.new_game_button"]').click();
  await expect(page.locator("[data-hud-ink]")).toContainText("0 · Natural");
}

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
  const counts = () => page.evaluate(() => (window as Window & {
    __HUD_COMMITS__: Record<string, number>;
  }).__HUD_COMMITS__);
  const heroX = () => page.evaluate(() => (window.__EMBERWOOD_TEST__!.getAdventureScene!() as unknown as {
    session: RunSession;
  }).session.state.hero.x);
  await start(page);
  const mounted = await counts();
  for (const n of Object.values(mounted)) expect(n).toBeGreaterThan(0);
  const unrelated = ({ Hud, InventoryReadout, InkAbilityHud }: Record<string, number>) =>
    ({ Hud, InventoryReadout, InkAbilityHud });
  await page.waitForTimeout(500);
  const idle = await counts();
  expect(unrelated(idle)).toEqual(unrelated(mounted));

  const x = await heroX();
  await page.keyboard.down("KeyD");
  await expect.poll(heroX).toBeGreaterThan(x + 3);
  await page.waitForTimeout(400);
  await page.keyboard.up("KeyD");
  const moving = await counts();
  expect(unrelated(moving)).toEqual(unrelated(idle));

  await page.keyboard.down("KeyC");
  await expect(page.locator("[data-hud-ink]")).toContainText("1 · Faded Verdant");
  await page.keyboard.up("KeyC");
  const changed = await counts();
  expect(changed.InkAbilityHud).toBeGreaterThan(moving.InkAbilityHud);
  expect(changed.Hud).toBe(moving.Hud);
  expect(changed.InventoryReadout).toBe(moving.InventoryReadout);
  console.log("HUD commits", JSON.stringify({ mounted, idle, moving, changed }));
});

test("A2 swaps the AI plan on the same living enemy and rejects an invalid opcode", async ({ page }) => {
  const file = "src/frontend/src/data/enemies.json";
  const original = await readFile(file, "utf8");
  await start(page);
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
