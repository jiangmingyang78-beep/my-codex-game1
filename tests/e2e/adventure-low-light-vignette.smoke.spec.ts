import { launchAdventure } from "./launch";
import { createHash } from "node:crypto";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("low-light edge skips idle setters and still follows viewport changes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await launchAdventure(page);
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.view?.atmosphere?.torchlight)
        Reflect.set(window, "vignetteTestScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "vignetteTestScene"))),
    )
    .toBe(true);
  const result = await page.evaluate(() => {
    const scene = Reflect.get(window, "vignetteTestScene");
    const layer = scene.view.atmosphere.torchlight;
    const { camera, edge } = layer;
    const { sys, state } = scene.session;
    const viewState = {
      ...state,
      hero: { ...state.hero, light: 0, inFire: false },
    };
    const methods = ["setVisible", "setAlpha", "setPosition"] as const;
    const originals = methods.map((method) => edge[method]);
    const counts = [0, 0, 0];
    for (const [i, method] of methods.entries()) {
      edge[method] = function (...args: unknown[]) {
        counts[i]++;
        return originals[i].apply(this, args);
      };
    }
    const prevZoom = camera.zoomX;
    const read = () => ({
      alpha: edge.alpha,
      visible: edge.visible,
      x: edge.x,
      y: edge.y,
      commands: edge.commandBuffer.slice(),
    });
    try {
      layer.sync(viewState, sys, 0.1, 0);
      layer.renderOverlays();
      const cold = read();
      counts.fill(0);
      for (let i = 0; i < 24; i++) {
        layer.sync(viewState, sys, 0, 0);
        layer.renderOverlays();
      }
      const steady = counts.slice();
      const repeated = read();
      camera.setZoom(prevZoom * 1.25);
      camera.preRender();
      layer.renderOverlays();
      const zoom = read();
      viewState.hero.inFire = true;
      layer.sync(viewState, sys, 2, 0);
      const warm = read();
      return { steady, cold, repeated, zoom, warm };
    } finally {
      camera.setZoom(prevZoom);
      camera.preRender();
      for (const [i, method] of methods.entries()) edge[method] = originals[i];
    }
  });
  const { steady, cold, repeated, zoom, warm } = result;
  expect(cold.visible).toBe(true);
  expect(cold.alpha).toBeGreaterThan(0);
  expect(cold.commands.length).toBeGreaterThan(0);
  expect(repeated).toEqual(cold);
  expect(zoom.commands).not.toEqual(cold.commands);
  expect(warm.visible).toBe(false);
  expect(warm.alpha).toBeLessThan(0.001);
  const digest = createHash("sha256")
    .update(JSON.stringify({ cold, zoom, warm }))
    .digest("hex");
  console.log({ steady, digest });
  expect(steady).toEqual(
    process.env.EMBERWOOD_VIGNETTE_BASELINE === "1" ? [24, 24, 24] : [0, 0, 0],
  );
});
