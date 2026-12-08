import { readFile, writeFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import type { InkWorldPostFX } from "../../src/frontend/src/features/ink/view/lighting/InkWorldPostFX";
import type { RunSession } from "../../src/frontend/src/game/session/RunSession";

const path = (file: string) => `src/frontend/src/${file}`;
const ink = path("data/inkAbility.json");
const logic = path("core/run.ts");
const simulation = path("core/simulation.ts");
const shader = path("features/ink/view/lighting/inkImpactStage.ts");

async function openInspector(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.locator('[data-ocid="title.new_game_button"]').click();
  await expect(page.getByRole("button", { name: "Open the debug panel for DeV" })).toBeVisible();
  await page.keyboard.press("Backquote");
  const inspector = page.getByRole("region", { name: "Frame inspector" });
  await expect(inspector.getByRole("button", { name: "Pause (F8)" })).toBeEnabled();
  return inspector;
}

test("A2 preserves the live run through data, simulation and GLSL updates", async ({ page }) => {
  const original = new Map(
    await Promise.all(
      [ink, logic, simulation, shader].map(async (file) => [file, await readFile(file, "utf8")] as const),
    ),
  );
  const edit = async (file: string, mutate: (text: string) => string) => {
    // Chokidar coalesces writes close together on the same path.
    await new Promise((resolve) => setTimeout(resolve, 125));
    await writeFile(file, mutate(original.get(file)!));
  };
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  try {
    const inspector = await openInspector(page);
    const live = inspector.getByLabel("Live run");
    const tick = async () => Number((await live.innerText()).match(/Tick (\d+)/)?.[1]);
    await test.step("F8 freezes the actual Phaser loop, F9 steps once, F8 resumes", async () => {
      const elapsed = () =>
        page.evaluate(() => {
          const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
          const session: RunSession = Reflect.get(scene, "session");
          return session.state.elapsedSec;
        });
      await page.keyboard.press("F8");
      await expect(inspector.getByRole("button", { name: "Resume (F8)" })).toBeVisible();
      const before = await tick();
      const beforeSec = await elapsed();
      await page.waitForTimeout(250);
      expect(await tick()).toBe(before);
      expect(await elapsed()).toBe(beforeSec);
      await page.keyboard.press("F9");
      await expect.poll(tick).toBe(before + 1);
      expect((await elapsed()) - beforeSec).toBeCloseTo(1 / 60, 8);
      await expect(page.getByText("Texture and Lighting Showcase", { exact: true })).toHaveCount(0);
      await page.waitForTimeout(250);
      expect(await tick()).toBe(before + 1);
      await page.keyboard.press("F8");
      await expect.poll(tick).toBeGreaterThan(before + 1);
      await page.keyboard.press("F8");
      await expect(inspector.getByRole("button", { name: "Resume (F8)" })).toBeVisible();
      await page.keyboard.press("KeyC");
      await page.keyboard.press("F9");
      await expect(live).toContainText("Ink 1");
    });

    const status = inspector.getByLabel("Hot reload status");
    await page.evaluate(() => {
      const game = window.__EMBERWOOD_TEST__!.getAdventureScene!()!.game;
      game.canvas.dataset.a2Run = "same";
    });
    const cameraPosition = () =>
      page.evaluate(() => {
        const camera = window.__EMBERWOOD_TEST__!.getAdventureScene!()!.cameras.main;
        return { x: camera.scrollX, y: camera.scrollY };
      });
    const mark = await cameraPosition();
    const frameState = async () => (await live.innerText()).split(" · GPU")[0];
    const held = await frameState();
    const dataSnapshot = () =>
      page.evaluate(async () => {
        const url = "/src/features/ink/sim/inkAbilityConfig.ts";
        const { INK_STAGES } = await import(url);
        return INK_STAGES[1].moveMult;
      });
    const oldSpeed = await dataSnapshot();

    await test.step("Valid JSON publishes, invalid fields and JSON syntax retain the last valid values", async () => {
      await edit(ink, (raw) => raw.replace('"moveMult": 1.03', '"moveMult": 1.08'));
      await expect(status).toContainText("Hot reloaded inkAbility.json");
      expect(await dataSnapshot()).toBe(1.08);
      await edit(ink, (raw) => raw.replace('"moveMult": 1.03', '"moveMult": -1'));
      await expect(status).toContainText("Reload rejected inkAbility.json");
      await expect(inspector.locator("pre")).toContainText("inkAbility.json.stages.1.moveMult");
      expect(await dataSnapshot()).toBe(1.08);
      await edit(ink, () => "{");
      await expect(inspector.locator("pre")).toContainText("inkAbility.json:");
      expect(await dataSnapshot()).toBe(1.08);
      await edit(ink, (raw) => raw);
      await expect(status).toContainText("Hot reloaded inkAbility.json");
      expect(await dataSnapshot()).toBe(oldSpeed);
      expect(await frameState()).toBe(held);
    });

    await test.step("Simulation HMR applies valid code and rejects a throwing candidate", async () => {
      await edit(simulation, (raw) =>
        raw.replace(
          "    const tick = this.clock.ticks + 1;",
          '    throw new Error("A2 simulation probe failure");\n    const tick = this.clock.ticks + 1;',
        ),
      );
      await expect(inspector.locator("pre")).toContainText("A2 simulation probe failure");
      expect(await frameState()).toBe(held);
      await edit(simulation, (raw) => raw);
      await expect(status).toContainText("Hot reloaded core/simulation.ts");

      await edit(logic, (raw) =>
        raw.replace(
          "  const events: GameEvent[] = [];",
          "  const events: GameEvent[] = [];\n  state.hero.hp -= 1;",
        ),
      );
      await expect(status).toContainText("Hot reloaded core/run.ts");
      const hp = async () =>
        page.evaluate(() => {
          const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
          return Reflect.get(scene, "session").state.hero.hp as number;
        });
      expect(await cameraPosition()).toEqual(mark);
      const priorHp = await hp();
      await page.keyboard.press("F9");
      await expect.poll(hp).toBeCloseTo(priorHp - 1, 3);
      await edit(logic, (raw) => raw);
      await expect(status).toContainText("Hot reloaded core/run.ts");
    });

    await test.step("Replace the linked WebGLProgram on the same drawing pipeline and retain it on bad GLSL", async () => {
      const pipeline = await page.evaluateHandle(() => {
        const camera = window.__EMBERWOOD_TEST__!.getAdventureScene!()!.cameras.main;
        const pass = camera.getPostPipeline("InkWorldPostFX");
        if (!pass || Array.isArray(pass)) throw new Error("The WebGL ink pipeline is inactive");
        return pass as InkWorldPostFX;
      });
      const originalProgram = await pipeline.evaluateHandle(
        (pass) => pass.currentShader.program.webGLProgram!,
      );
      const originalSource = await pipeline.evaluate((pass) => pass.currentShader.fragSrc);
      const draws = () =>
        page.evaluate(() => window.__EMBERWOOD_TEST__!.getSnowGpuProfile!()?.inkPostFxDraws ?? 0);
      const shaderCamera = await cameraPosition();
      const before = await draws();
      expect(before).toBeGreaterThan(0);

      await edit(shader, (raw) =>
        raw.replace("gl_FragColor = vec4(col, base.a);", "gl_FragColor = vec4(col * 0.875, base.a);"),
      );
      await expect(status).toContainText("Hot reloaded features/ink/view/lighting/inkImpactStage.ts");
      await expect.poll(draws).toBeGreaterThan(before);
      const replaced = await pipeline.evaluate((pass, original) => {
        const camera = window.__EMBERWOOD_TEST__!.getAdventureScene!()!.cameras.main;
        const program = pass.currentShader.program.webGLProgram!;
        return {
          samePipeline: camera.getPostPipeline("InkWorldPostFX") === pass,
          newProgram: program !== original,
          released: !pass.gl.isProgram(original),
          linked: Boolean(pass.gl.getProgramParameter(program, pass.gl.LINK_STATUS)),
          source: pass.currentShader.fragSrc.includes("col * 0.875"),
        };
      }, originalProgram);
      expect(replaced).toEqual({
        samePipeline: true,
        newProgram: true,
        released: true,
        linked: true,
        source: true,
      });
      const goodProgram = await pipeline.evaluateHandle((pass) => pass.currentShader.program.webGLProgram);
      const goodDraws = await draws();

      await edit(shader, (raw) =>
        raw.replace("gl_FragColor = vec4(col, base.a);", "gl_FragColor = nonexistent_glsl_symbol;"),
      );
      await expect(status).toContainText("Reload rejected features/ink/view/lighting/inkImpactStage.ts");
      await expect(inspector.locator("pre")).toContainText("nonexistent_glsl_symbol");
      expect(
        await pipeline.evaluate(
          (pass, good) => pass.currentShader.program.webGLProgram === good,
          goodProgram,
        ),
      ).toBe(true);
      await expect.poll(draws).toBeGreaterThan(goodDraws);

      await edit(shader, (raw) => raw);
      await expect(status).toContainText("Hot reloaded features/ink/view/lighting/inkImpactStage.ts");
      expect(await pipeline.evaluate((pass) => pass.currentShader.fragSrc)).toBe(originalSource);
      expect(await cameraPosition()).toEqual(shaderCamera);
    });

    await expect(page.locator('canvas[data-a2-run="same"]')).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    for (const [file, text] of original)
      if ((await readFile(file, "utf8")) !== text) await writeFile(file, text);
  }
});

test("Ink tuning copies the current JSON to Chromium and offers selectable text when writes are denied", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openInspector(page);
  await page.getByRole("button", { name: "Ink Tuning", exact: true }).click();
  const slider = page.getByRole("slider", { name: /Ink Edge Width/ });
  const copy = page.getByRole("button", { name: "Copy Current Parameters JSON" });
  const settings = {
    impactFlashMs: 48,
    edgeWidth: 1.35,
    paperWorldScale: 1,
    kasureThreshold: 0.66,
    vermilionStrength: 1,
  };
  await test.step("Real Clipboard API contains the updated settings", async () => {
    await slider.fill("1.35");
    await copy.click();
    await expect(page.getByText("Copied", { exact: true })).toBeVisible();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(JSON.parse(clipboard)).toEqual(settings);
  });

  await test.step("Denied clipboard write exposes the complete selectable JSON", async () => {
    await page.evaluate(() => {
      Object.defineProperty(navigator.clipboard, "writeText", {
        value: () => Promise.reject(new DOMException("Clipboard denied", "NotAllowedError")),
      });
    });
    await slider.fill("1.55");
    await copy.click();
    const fallback = page.getByRole("textbox", { name: "Current tuning JSON" });
    await expect(fallback).toBeVisible();
    const json = await fallback.inputValue();
    expect(JSON.parse(json)).toEqual({ ...settings, edgeWidth: 1.55 });
    await fallback.focus();
    const selection = await fallback.evaluate((node: HTMLTextAreaElement) =>
      node.value.slice(node.selectionStart, node.selectionEnd),
    );
    expect(selection).toBe(json);
  });
  await test.step("Shift+F9 still toggles the texture showcase", async () => {
    const showcase = page.getByText("Texture and Lighting Showcase", { exact: true });
    await page.keyboard.press("Shift+F9");
    await expect(showcase).toBeVisible();
    await page.keyboard.press("Shift+F9");
    await expect(showcase).toHaveCount(0);
  });
});
