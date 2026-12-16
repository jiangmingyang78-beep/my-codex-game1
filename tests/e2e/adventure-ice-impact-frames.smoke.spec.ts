import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const reduced of [false, true]) {
  test(`ice impacts preserve visible frame and pool lifetime (reduced: ${reduced})`, async ({
    page,
  }) => {
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await page.goto("/");
    await launchAdventure(page);
    await expect
      .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
      .toBe(true);
    await page.evaluate(() => {
      const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
      const step = proto.step;
      proto.step = function (...args: unknown[]) {
        if (this.scene.view?.combat?.iceImpacts)
          Reflect.set(
            window,
            "iceImpactLayerForTest",
            this.scene.view.combat.iceImpacts,
          );
        return step.apply(this, args);
      };
    });
    await button(page, "New Game").click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          Boolean(Reflect.get(window, "iceImpactLayerForTest")),
        ),
      )
      .toBe(true);
    const result = await page.evaluate(() => {
      const layer = Reflect.get(window, "iceImpactLayerForTest");
      layer.clear();
      const emit = () =>
        layer.emit([{ type: "combat.ice_impact", x: 240, y: 328 }]);
      emit();
      const image = [...layer.active][0].image;
      const original = image.setFrame;
      let writes = 0;
      let frameReads = 0;
      let updating = false;
      let currentFrame = image.frame;
      const stored = Object.getOwnPropertyDescriptor(image, "frame");
      Object.defineProperty(image, "frame", {
        configurable: true,
        get() {
          if (updating) frameReads++;
          return currentFrame;
        },
        set(value) {
          currentFrame = value;
        },
      });
      image.setFrame = function (...args: unknown[]) {
        writes++;
        const prior = updating;
        updating = false;
        try {
          return original.apply(this, args);
        } finally {
          updating = prior;
        }
      };
      try {
        const frames: number[] = [];
        for (let i = 0; i < 24; i++) {
          if (!image.visible) break;
          updating = true;
          layer.update(0.008);
          updating = false;
          if (image.visible) frames.push(image.frame.name);
        }
        const steadyWrites = writes;
        layer.update(0.008);
        const expired = !image.visible;
        emit();
        const reused = [...layer.active][0].image === image;
        const replay = [
          image.visible,
          image.frame.name,
          image.alpha,
          image.x,
          image.y,
        ];
        return { steadyWrites, frameReads, frames, expired, reused, replay };
      } finally {
        image.setFrame = original;
        Object.defineProperty(image, "frame", { ...stored, value: currentFrame });
        layer.clear();
      }
    });
    expect(result.expired).toBe(true);
    expect(result.reused).toBe(true);
    expect(result.replay).toEqual([
      true,
      reduced ? 1 : 0,
      reduced ? 0.74 : 1,
      240,
      321,
    ]);
    expect(result.frames).toEqual(
      reduced
        ? Array(19).fill(1)
        : [
            ...Array(6).fill(0),
            ...Array(6).fill(1),
            ...Array(6).fill(2),
            ...Array(5).fill(3),
          ],
    );
    expect(result.frameReads).toBe(0);
    expect(result.steadyWrites).toBe(
      reduced ? 0 : process.env.EMBERWOOD_ICE_FRAME_BASELINE === "1" ? 23 : 3,
    );
  });
}
