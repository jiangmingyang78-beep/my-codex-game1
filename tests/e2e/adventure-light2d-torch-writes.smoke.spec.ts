import { launchAdventure } from "./launch";
import { createHash } from "node:crypto";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const reduced of [true, false]) {
  test(`Adventure Light2D writes only changing torch values (reduced motion: ${reduced})`, async ({
    page,
  }) => {
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await page.goto("/?light2d=1");
    await launchAdventure(page);
    await expect
      .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
      .toBe(true);
    await page.evaluate(() => {
      const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
      const step = proto.step;
      proto.step = function (...args: unknown[]) {
        if (this.scene.view?.atmosphere?.playerTorch)
          Reflect.set(window, "adventureTorchTest", this.scene);
        return step.apply(this, args);
      };
    });
    await button(page, "New Game").click();
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(Reflect.get(window, "adventureTorchTest"))),
      )
      .toBe(true);

    const result = await page.evaluate(() => {
      const scene = Reflect.get(window, "adventureTorchTest");
      const { playerTorch } = scene.view.atmosphere;
      const { lights } = scene;
      const { light } = playerTorch;
      const counts = [0, 0, 0, 0];
      const restore: Array<() => void> = [];
      for (const [i, object, method] of [
        [0, lights, "setAmbientColor"],
        [1, light, "setPosition"],
        [2, light, "setRadius"],
        [3, light, "setIntensity"],
      ] as const) {
        const original = Reflect.get(object, method);
        Reflect.set(object, method, function (...args: unknown[]) {
          counts[i]++;
          return original.apply(this, args);
        });
        restore.push(() => Reflect.set(object, method, original));
      }
      const origin = { x: 255, y: 412 };
      const profile = { radius: 1, warmth: 1 };
      const read = () => [
        lights.ambientColor.r,
        lights.ambientColor.g,
        lights.ambientColor.b,
        light.x,
        light.y,
        light.radius,
        light.intensity,
      ];
      const update = (time: number, fuel = 0.75, dark = 0, block = 0) =>
        playerTorch.sync(origin, fuel, dark, block, time, profile);
      try {
        update(0);
        const day = read();
        counts.fill(0);
        const round = Math.round;
        let ambientRounds = 0;
        Math.round = (value) => {
          ambientRounds++;
          return round(value);
        };
        try {
          for (let i = 0; i < 24; i++) update(0);
        } finally {
          Math.round = round;
        }
        const steady = counts.slice();
        origin.x += 16;
        update(0);
        const moved = read();
        profile.radius = 1.4;
        profile.warmth = 0.9;
        update(0, 0.32, 0.8, 4);
        const night = read();
        // A real LightsManager edit must not defeat the next torch sync.
        lights.setAmbientColor(0x123456);
        update(0, 0.32, 0.8, 4);
        const restored = read();
        update(0.5, 0.32, 0.8, 4);
        const flicker = read();
        update(1, 0, 0.8, 4);
        const empty = read();
        return {
          steady,
          ambientRounds,
          values: { day, moved, night, restored, flicker, empty },
        };
      } finally {
        for (const undo of restore) undo();
      }
    });
    const { day, moved, night, restored, flicker, empty } = result.values;
    expect(moved[3]).toBe(day[3] + 16);
    expect(moved.slice(0, 3)).toEqual(day.slice(0, 3));
    expect(night).toEqual(restored);
    expect(night[5]).toBeGreaterThan(day[5]);
    expect(night.slice(0, 3)).not.toEqual(day.slice(0, 3));
    expect(empty[6]).toBe(0);
    if (reduced) expect(flicker).toEqual(night);
    else expect(flicker[5]).not.toBe(night[5]);
    const digest = createHash("sha256")
      .update(JSON.stringify(result.values))
      .digest("hex");
    console.log({
      reduced,
      digest,
      steady: result.steady,
      ambientRounds: result.ambientRounds,
    });
    expect(result.ambientRounds).toBe(
      process.env.EMBERWOOD_PLAYER_TORCH_BASELINE === "1" ||
        process.env.EMBERWOOD_AMBIENT_BASELINE === "1"
        ? 72
        : 0,
    );
    expect(result.steady).toEqual(
      process.env.EMBERWOOD_PLAYER_TORCH_BASELINE === "1"
        ? [24, 24, 24, 24]
        : [0, 0, 0, 0],
    );
  });
}
