import { createHash } from "node:crypto";
import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure repaints the night mask without moving it inside the same camera tile", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      const overlay = this.scene.view?.scenery?.overlay;
      if (overlay?.grid) Reflect.set(window, "testNightOverlay", overlay);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "testNightOverlay"))),
    )
    .toBe(true);
  const result = await page.evaluate(() => {
    const overlay = Reflect.get(window, "testNightOverlay");
    const { image, texture, camera, grid } = overlay;
    const view = camera.worldView;
    const saved = [view.x, view.y, view.width, view.height];
    const darkness = overlay.darkness;
    const move = image.setPosition;
    const getContext = texture.getContext;
    let moves = 0;
    let paints = 0;
    image.setPosition = function (...args: unknown[]) {
      moves++;
      return move.apply(this, args);
    };
    texture.getContext = function (...args: unknown[]) {
      paints++;
      return getContext.apply(this, args);
    };
    const tile = grid.tileSize;
    const x = Math.floor(view.x / tile) * tile;
    const y = Math.floor(view.y / tile) * tile;
    const samples: unknown[] = [];
    const read = () => {
      const rgba = getContext
        .call(texture)
        .getImageData(0, 0, texture.width, texture.height).data;
      return {
        position: [image.x, image.y],
        alpha: image.alpha,
        size: [texture.width, texture.height],
        bytes: Array.from(rgba),
      };
    };
    try {
      view.setTo(x + 1, y + 1, 320, 192);
      overlay.darkness = 0.09;
      overlay.render();
      moves = 0;
      paints = 0;
      for (let i = 0; i < 24; i++) {
        overlay.darkness = 0.12 + i * 0.023;
        view.setTo(x + 1 + (i % 8), y + 2, 320, 192);
        overlay.render();
        samples.push(read());
      }
      const steady = { moves, paints, origin: [image.x - x, image.y - y] };
      view.setTo(x + tile + 1, y + 2, 320, 192);
      overlay.render();
      const shifted = { moves: moves - steady.moves, x: image.x - x, tile };
      samples.push(read());
      overlay.darkness = 0.63;
      overlay.render();
      const round = Math.round;
      const pan = { rounds: 0, paints: 0 };
      const beforePan = paints;
      Math.round = (value) => {
        pan.rounds++;
        return round(value);
      };
      try {
        for (let i = 0; i < 24; i++) {
          view.setTo(x + (i % 2 ? tile : 0) + 1, y + 2, 320, 192);
          overlay.render();
          samples.push(read());
        }
      } finally {
        Math.round = round;
      }
      pan.paints = paints - beforePan;
      overlay.darkness = 0;
      overlay.render();
      const hidden = !image.visible;
      return { steady, shifted, hidden, samples, pan };
    } finally {
      image.setPosition = move;
      texture.getContext = getContext;
      view.setTo(...saved);
      overlay.darkness = darkness;
    }
  });
  const signature = createHash("sha256")
    .update(JSON.stringify(result.samples))
    .digest("hex");
  console.log({ signature, steady: result.steady, pan: result.pan });
  expect(result.pan).toEqual({
    paints: 24,
    rounds:
      process.env.EMBERWOOD_NIGHT_TINT_BASELINE === "1" ||
      process.env.EMBERWOOD_NIGHT_ORIGIN_BASELINE === "1"
        ? 96
        : 24,
  });
  expect(result.steady).toEqual({
    moves: process.env.EMBERWOOD_NIGHT_ORIGIN_BASELINE === "1" ? 24 : 0,
    paints: 24,
    origin: [0, 0],
  });
  expect(result.shifted.x).toBe(result.shifted.tile);
  expect(result.shifted.moves).toBe(1);
  expect(result.hidden).toBe(true);
});
