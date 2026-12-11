import { expect, test } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

for (const canvas of [false, true]) {
  test(`combat glyphs share a static atlas for 120 frames (${canvas ? "Canvas" : "WebGL"})`, async ({ page }) => {
    if (canvas) {
      await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
          apply(method, target, args) {
            return /webgl/.test(args[0]) ? null : Reflect.apply(method, target, args);
          },
        });
      });
    }
    await openRun(page);
    const report = await page.evaluate(() => {
      const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
      const { game } = scene;
      game.loop.stop();
      scene.scene.stop("Toast");
      const { combatFeel } = Reflect.get(scene, "view");
      const { sys, state } = Reflect.get(scene, "session");
      const vfx = Reflect.get(window, "inkViewFixture").vfx;
      type Slot = { text: ReturnType<typeof scene.add.bitmapText> };
      const pool: Slot[] = combatFeel.floatingText.pool;
      const { renderer } = game;
      const gl = "gl" in renderer ? renderer.gl : null;
      const counter = { uploads: 0, scans: 0 };
      const replace = (owner: object, name: string, key: keyof typeof counter) => {
        const original = Reflect.get(owner, name);
        Reflect.set(owner, name, function(this: object, ...args: unknown[]) {
          counter[key]++;
          return Reflect.apply(original, this, args);
        });
        return () => Reflect.set(owner, name, original);
      };
      const stops = [replace(CanvasRenderingContext2D.prototype, "getImageData", "scans")];
      if (gl) {
        stops.push(replace(gl, "texImage2D", "uploads"));
        stops.push(replace(gl, "texSubImage2D", "uploads"));
      }
      const kinds = ["normal", "crit", "heal", "heroHurt", "block"] as const;
      const used = new Set<string>();
      const widths = new Set<number>();
      try {
        for (let i = 0; i < 120; i++) {
          combatFeel.floatingText.update(16);
          combatFeel.spawnFloatingNumber(state.hero.x, state.hero.y - 10,
            i % 2 ? `+${i} Fire` : `-${i}!*.`, kinds[i % kinds.length]);
          for (const { text } of pool) if (text.visible) {
            used.add(text.font);
            widths.add(text.width);
          }
          vfx.update(state, sys, 0, 0);
          renderer.preRender();
          scene.sys.render(renderer);
          renderer.postRender();
        }
      } finally {
        for (const stop of stops) stop();
      }
      const overlay = scene.cameras.getCamera("inkOverlay")!;
      return {
        ...counter,
        webgl: !!gl,
        glError: gl?.getError() ?? 0,
        fonts: used.size,
        widths: widths.size,
        pool: pool.length,
        textures: [...new Set(pool.map(({ text }) => text.texture.key))],
        native: pool.every(({ text }) => (text.cameraFilter & overlay.id) === 0),
      };
    });
    expect(report).toMatchObject({
      scans: 0, uploads: 0, webgl: !canvas, glError: 0, fonts: 5, pool: 28,
      textures: ["combat-text-atlas"], native: !canvas,
    });
    expect(report.widths).toBeGreaterThan(3);
  });
}

test("normal and emissive particle quads match the opaque ADD reference in one batch", async ({ page }) => {
  await openRun(page);
  const report = await page.evaluate(async () => {
    const module = "/src/vfx/particleQuadLayer.js";
    const { createParticleQuadLayers } = await import(/* @vite-ignore */ module);
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { game } = scene;
    game.loop.stop();
    scene.scene.stop("Toast");
    const { renderer } = game;
    if (!("gl" in renderer)) throw new Error("Expected the WebGL renderer.");
    const { gl } = renderer;
    const camera = scene.cameras.main.stopFollow().removeBounds().setScroll(0, 0).setZoom(1);
    const at = 60;
    const depth = 8000;
    const floor = scene.add.rectangle(at, at, 32, 32, 0x394758).setDepth(depth).setOrigin(0);
    const body = scene.add.image(at, at, "__WHITE").setOrigin(0).setDisplaySize(24, 24)
      .setDepth(depth + 1).setTint(0x6685a4).setAlpha(0.8);
    const glow = scene.add.image(at, at, "__WHITE").setOrigin(0).setDisplaySize(24, 24)
      .setDepth(depth + 2).setTint(0xc44c22).setAlpha(0.35).setBlendMode(1);
    const layers = createParticleQuadLayers(scene, camera, "phase3-fixture", depth + 1, depth + 2, {
      campHalo: depth + 3, fallingSnow: depth + 4, ambientParticles: depth + 5, ambientGlow: depth + 6,
    });
    const originalDraw = gl.drawArrays.bind(gl);
    const originalBlend = gl.blendFunc.bind(gl);
    let draws = 0;
    let adds = 0;
    gl.drawArrays = (...args) => { draws++; originalDraw(...args); };
    gl.blendFunc = (src, dst) => { if (dst === gl.DST_ALPHA) adds++; originalBlend(src, dst); };
    const render = () => {
      draws = adds = 0;
      renderer.preRender();
      scene.sys.render(renderer);
      renderer.postRender();
      const rgba = new Uint8Array(4);
      gl.readPixels(at + 8, renderer.height - at - 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      return { rgba: [...rgba], draws, adds };
    };
    try {
      const old = render();
      body.destroy();
      glow.destroy();
      layers.body.rect(at, at, 24, 24, 0x6685a4, 0.8);
      layers.glow.rect(at, at, 24, 24, 0xc44c22, 0.35);
      layers.finish();
      return { old, merged: render(), glError: gl.getError() };
    } finally {
      gl.drawArrays = originalDraw;
      gl.blendFunc = originalBlend;
      layers.destroy();
      floor.destroy();
    }
  });
  expect(report.glError).toBe(0);
  expect(report.old.adds - report.merged.adds).toBe(1);
  expect(report.old.draws - report.merged.draws).toBeGreaterThanOrEqual(1);
  for (const [i, channel] of report.old.rgba.entries())
    expect(Math.abs(report.merged.rgba[i] - channel), JSON.stringify(report)).toBeLessThanOrEqual(1);
});

test("terrain and hero share Light2D with the hero's flipped normal map", async ({ page }) => {
  await openRun(page);
  const report = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { renderer } = scene.game;
    if (!("gl" in renderer)) throw new Error("Expected the WebGL renderer.");
    const { hero } = Reflect.get(scene, "view").entities;
    const pipeline = renderer.pipelines.get("Light2D");
    const getNormalMap = Reflect.get(pipeline, "getNormalMap");
    const sources = hero.texture.dataSource;
    hero.setFlipX(false);
    const facingRight = getNormalMap.call(pipeline, hero);
    hero.setFlipX(true);
    const facingLeft = getNormalMap.call(pipeline, hero);
    const tile = scene.children.list.find((object) =>
      object.type === "TilemapLayer" && Reflect.get(object, "pipeline") === pipeline,
    );
    return {
      shared: !!tile && hero.pipeline === pipeline,
      original: facingRight === sources[0]?.glTexture,
      mirrored: !!facingLeft && facingLeft === sources[1]?.glTexture && facingLeft !== facingRight,
      separatePipeline: renderer.pipelines.has("HeroLight2D"),
    };
  });
  expect(report).toEqual({ shared: true, original: true, mirrored: true, separatePipeline: false });
});
