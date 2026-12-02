import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "@playwright/test";
import { attachPreviewScene } from "./verifyVariants.mjs";

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl"],
});
const results = [];
try {
  for (const reduced of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 1001, height: 613 }, reducedMotion: reduced ? "reduce" : "no-preference" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(process.env.TERRAIN_PREVIEW_URL ?? "http://127.0.0.1:4193");
    await page.locator('[data-ocid="title.adventure_button"]').waitFor();
    await page.evaluate(async () => {
      const path = "/src/core/index.ts";
      const { createRun, saveRun, getSystems } = await import(path);
      const state = createRun({ seed: 52, runId: "batch7-visual-probe" });
      state.trailSnow = 0.7;
      state.weather.weatherId = "light_snow";
      if (!saveRun(localStorage, state, getSystems()).ok) throw Error("Fixture save failed");
    });
    await page.reload();
    await attachPreviewScene(page);
    const result = await page.evaluate(async reduced => {
      const check = (condition, message) => { if (!condition) throw Error(message); };
      const scene = window.terrainPreviewScene;
      const { state, sys } = scene.session;
      const view = scene.view;
      view.render("paused", 1, 0.05, 0);
      const trail = view.scenery.trailSnow.layer;
      check(trail.visible && Math.abs(trail.alpha - 0.574) < 1e-6, "Saved trail coverage must drive its layer");
      // The overlay must remain visual-only; the core unit test checks unchanged terrain IDs.
      check(trail.layer.data.flat().some(tile => tile.index >= 0), "Trail snow must contain painted cells");
      const pulse = view.torchStancePulse;
      for (const stance of ["flare", "dim"]) {
        pulse.start(stance, state.hero.x, state.hero.y);
        pulse.update(0.08);
        check(pulse.ring.visible && pulse.ring.commandBuffer.length > 0, "Stance pulse must paint its expansion");
        pulse.update(0.05);
        check(pulse.ring.visible, "Stance pulse must hold");
        pulse.update(0.18);
        check(!pulse.ring.visible, "Stance pulse must expire");
      }
      const motion = view.combatMotion;
      let highlights = 0;
      const draw = motion.drawSlash;
      motion.drawSlash = function (highlight) { if (highlight) highlights++; return draw.call(this, highlight); };
      motion.triggerHeroSlash(state, sys);
      for (const ms of [33, 33, 0, 16, 40]) motion.update(0, ms);
      check(highlights === (reduced ? 0 : 1), "Slash must highlight once, except reduced motion");
      motion.triggerCounterThrust(state.hero.x, state.hero.y, 1, 0, 24);
      state.hero.attackAnimSec = 0.2;
      motion.syncHeroSlash(state, sys);
      check(motion.elapsedMs >= 115, "Legacy timer sync must not paint a riposte slash");
      state.hero.attackAnimSec = 0;
      motion.syncHeroSlash(state, sys);
      state.hero.attackAnimSec = 0.2;
      motion.syncHeroSlash(state, sys);
      check(motion.elapsedMs === 0, "Legacy slash entry point must remain usable after riposte");
      // Exercise the actual Phaser texture uploads, not just the simulation objects.
      for (let i = 0; i < 100; i++) {
        view.scenery.fx.update(0.05);
        scene.game.step(10000 + i * 50, 0);
      }
      const snow = scene.children.list.find(child => child.texture?.key.endsWith(":snow"));
      if (reduced) check(!snow, "Reduced motion must not allocate a parallax layer");
      else {
        check(snow?.visible && snow.depth < 0, "Falling snow must render below entities");
        const source = snow.texture.getSourceImage();
        const pixels = source.getContext("2d").getImageData(0, 0, source.width, source.height).data;
        check(pixels.some((channel, i) => i % 4 === 3 && channel > 0), "Snow texture must contain visible pixels");
      }
      const simulationPath = "/src/vfx/particleSimulation.js";
      const { createParticleSimulation } = await import(simulationPath);
      const simulate = parallax => {
        let seed = 52, draws = 0;
        const random = () => { draws++; seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
        const simulation = createParticleSimulation({ random, snowParallax: parallax });
        for (let i = 0; i < 60; i++) simulation.update(0.05, { view: { x: 0, y: 0, width: 400, height: 225 }, ambientAt: () => 4 });
        return { draws, particles: simulation.particles.map(p => [p.x, p.y, p.z, p.life]), groups: [...new Set(simulation.particles.map(p => p.snowDepth))].sort() };
      };
      const plain = simulate(false), parallax = simulate(true);
      check(plain.draws === parallax.draws && JSON.stringify(plain.particles) === JSON.stringify(parallax.particles), "Parallax must not change RNG or simulated positions");
      check(JSON.stringify(parallax.groups) === "[1,2]", "Both snow distance groups must spawn");
      const orePath = "/src/game/textures/survivalRockArt.ts";
      const { loadQuarryVeins } = await import(orePath);
      const sheet = await loadQuarryVeins();
      check(sheet?.naturalWidth === 64 && sheet.naturalHeight === 16, "Quarry sprite sheet must decode");
      const chestPath = "/src/game/textures/encounterProps.ts";
      const { drawEncounterProp } = await import(chestPath);
      for (const state of ["open", "closed"]) {
        const path = `/src/game/textures/assets/ice-chest-${state}.png?import`;
        const { default: url } = await import(path);
        const image = new Image();
        image.src = url;
        await image.decode();
      }
      const chest = spent => {
        const canvas = document.createElement("canvas"); canvas.width = canvas.height = 32;
        const ctx = canvas.getContext("2d");
        drawEncounterProp(ctx, 16, 16, "ice_chest", "#ffffff", true, spent);
        return [...ctx.getImageData(0, 0, 32, 32).data];
      };
      const closed = chest(false), open = chest(true);
      check(closed.some((channel, i) => i % 4 === 3 && channel > 0) && JSON.stringify(closed) !== JSON.stringify(open), "Chest open and closed art must differ");
      return { reduced, highlights, snowLayer: !!snow, trailAlpha: trail.alpha, rngDraws: parallax.draws, snowGroups: parallax.groups, oreSheet: [sheet.naturalWidth, sheet.naturalHeight], chestStatesDiffer: true };
    }, reduced);
    assert.deepEqual(errors, []);
    results.push(result);
    console.log(JSON.stringify(result));
    await context.close();
  }
  fs.mkdirSync(".cache/terrain-art/batch7", { recursive: true });
  fs.writeFileSync(".cache/terrain-art/batch7/features.json", JSON.stringify(results, null, 2) + "\n");
} finally {
  await browser.close();
}
