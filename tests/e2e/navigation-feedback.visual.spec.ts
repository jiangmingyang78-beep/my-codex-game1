import { writeFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";
import { openWorld, saveImages } from "./survival-surface-fixture";

test("basin fog follows the mud bank underneath enemy telegraphs", async ({
  page,
}, info) => {
  await openWorld(page);
  const result = await page.evaluate(async () => {
    const run = Reflect.get(window, "surfaceRun");
    const importDev = (p: string) => import(/* @vite-ignore */ p);
    const [
      { createSurvivalSeedEnemy },
      { deserializeWeather, getWeatherModifiers },
    ] = await Promise.all([
      importDev("/src/shared/monsterCatalog.js"),
      importDev("/src/systems/survival/weatherSystem.ts"),
    ]);
    run.weatherMods = getWeatherModifiers(
      deserializeWeather({ weatherId: "clear", remainingSec: 50 }, 42),
    );
    const { ctx } = run;
    const old = ctx.drawImage;
    const stroke = ctx.stroke;
    let commands: string[] = [];
    let cells: number[][] = [];
    let hideFog = false;
    ctx.drawImage = function (image: HTMLCanvasElement, ...args: number[]) {
      if (image.width === 80 && image.height === 12 && args.length === 8) {
        commands.push("fog");
        cells.push([args[4], args[5]]);
        if (hideFog) return;
      }
      return Reflect.apply(old, this, [image, ...args]);
    };
    ctx.stroke = function () {
      if (this.strokeStyle === "#ff985f") commands.push("tell");
      return stroke.call(this);
    };
    Object.assign(run.player, { x: 2112, y: -1536 });
    run.resetCamera();
    run.enemies = [];
    run.draw();
    if (cells.length < 3)
      throw new Error("The seed 42 test basin has no fog strip.");
    const [cellX, cellY] = cells[Math.floor(cells.length / 2)];
    const mob = createSurvivalSeedEnemy("snow_weasel", cellX + 8, cellY + 5, 0);
    Object.assign(mob, { phase: "windup", dirX: 1, dirY: 0 });
    run.enemies = [mob];
    Object.assign(run.player, { x: cellX - 16, y: cellY - 18 });
    run.resetCamera();
    commands = [];
    cells = [];
    const images: Record<string, string> = {};
    run.draw();
    images["fog-on"] = run.canvas.toDataURL();
    const initial = {
      cells: cells.slice(),
      camera: { ...run.camera },
      commands: commands.slice(),
    };
    hideFog = true;
    run.draw();
    images["fog-off"] = run.canvas.toDataURL();
    cells = [];
    hideFog = false;
    run.player.x += 28;
    run.resetCamera();
    run.draw();
    images["fog-pan"] = run.canvas.toDataURL();
    const panned = { cells, camera: { ...run.camera } };
    ctx.drawImage = old;
    ctx.stroke = stroke;
    return { initial, panned, images };
  });
  expect(result.initial.commands.indexOf("tell")).toBeGreaterThan(
    result.initial.commands.lastIndexOf("fog"),
  );
  expect(result.panned.camera.x - result.initial.camera.x).toBe(28);
  expect(result.panned.cells).toEqual(result.initial.cells);
  await saveImages(info, result.images);
  await writeFile(
    info.outputPath("fog.json"),
    JSON.stringify({ initial: result.initial, panned: result.panned }),
  );
});

test("only the approaching offscreen Ember Wisp warns with sound on or muted", async ({
  page,
}, info) => {
  await openWorld(page);
  const stage = async (muted: boolean) =>
    page.evaluate(async (muted) => {
      const run = Reflect.get(window, "surfaceRun");
      const path = "/src/shared/monsterCatalog.js";
      const { createSurvivalSeedEnemy } = await import(/* @vite-ignore */ path);
      const x = run.camp.x * 16 + 8;
      const y = run.camp.y * 16 + 8;
      Object.assign(run.player, { x, y });
      run.shakeEnabled = false;
      run.resetCamera();
      run.enemies = [];
      run.draw();
      let source:
        | { a: { x: number; y: number }; target: { x: number; y: number } }
        | undefined;
      for (const dx of [0, 16, -16, 32, -32, 48, -48, 64, -64, 80, -80]) {
        for (const edge of [run.camera.y, run.camera.y + 224]) {
          const outer = edge < y ? -1 : 1;
          const a = { x: x + dx, y: edge + outer * 10 };
          if (
            run.clearAt(a.x, a.y, 1) &&
            run.clearCombatPath(a, { x: a.x, y: edge - outer * 20 })
          ) {
            source = { a, target: { x: a.x, y: edge - outer * 20 } };
            break;
          }
        }
        if (source) break;
      }
      if (!source) throw new Error("No clear offscreen projectile approach.");
      const { a, target } = source;
      const mob = createSurvivalSeedEnemy("ember_wisp", a.x, a.y, 1);
      Object.assign(mob, {
        phase: "windup",
        phaseSec: 0.21,
        aimX: target.x,
        aimY: target.y,
        alerted: true,
      });
      const other = createSurvivalSeedEnemy("frost_crow", a.x, a.y, 2);
      Object.assign(other, {
        phase: "windup",
        phaseSec: 0.21,
        aimX: target.x,
        aimY: target.y,
        alerted: true,
      });
      run.enemies = [mob, other];
      const images: Record<string, string> = {};
      const old = run.ctx.fillRect;
      let glyphs: number[][] = [];
      run.ctx.fillRect = function (x: number, y: number, w: number, h: number) {
        if (this.fillStyle === "#ffd391" && w === 1 && h === 9)
          glyphs.push([x, y]);
        return old.call(this, x, y, w, h);
      };
      const capture = (name: string) => {
        glyphs = [];
        run.draw();
        images[name] = run.canvas.toDataURL();
        return glyphs;
      };
      const windup = capture(muted ? "edge-muted" : "edge-audio");
      mob.phase = "recover";
      const cancel = capture("edge-cancel");
      Object.assign(mob, { phase: "windup", phaseSec: 0.001 });
      run.enemyUpdate(mob, 0.01);
      const alive = run.enemyProjectiles.length;
      const flight = capture("edge-flight");
      for (const shot of run.enemyProjectiles) shot.life = 0.001;
      run.updateEnemyThreats(0.02);
      const expired = capture("edge-expired");
      const camera = { ...run.camera };
      run.ctx.fillRect = old;
      return {
        windup,
        cancel,
        alive,
        flight,
        expired,
        images,
        camera,
        source,
        muted: run.muted,
      };
    }, muted);
  const audible = await stage(false);
  await page.locator("#mute").click();
  const silent = await stage(true);
  expect(audible.muted).toBe(false);
  expect(silent.muted).toBe(true);
  expect(audible.windup).toHaveLength(2);
  expect(silent.windup).toEqual(audible.windup);
  expect(silent.cancel).toHaveLength(0);
  expect(silent.alive).toBe(1);
  expect(silent.flight).toEqual(silent.windup);
  expect(silent.expired).toHaveLength(0);
  await saveImages(info, {
    "edge-audio": audible.images["edge-audio"],
    ...silent.images,
  });
  await writeFile(
    info.outputPath("edge.json"),
    JSON.stringify({
      point: silent.windup,
      camera: silent.camera,
      source: silent.source,
    }),
  );
});
