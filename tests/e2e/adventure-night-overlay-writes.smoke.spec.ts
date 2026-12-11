import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const baseline = process.env.E2E_NIGHT_OVERLAY_BASELINE === "1";

for (const [description, elapsed, enabled] of [
  ["daylight", 100, false],
  ["steady night", 392, true],
] as const) {
  test(`Adventure night overlay avoids redundant writes in ${description}`, async ({
    page,
  }) => {
    await restore(
      page,
      {
        elapsed,
        weather: "clear",
        hero: { light: 100, invulnerableSec: 20 },
      },
      false,
    );
    await page.evaluate(() => {
      const factory = Reflect.get(window, "Phaser").GameObjects
        .GameObjectFactory.prototype;
      const make = factory.image;
      factory.image = function (...args: unknown[]) {
        const image = make.apply(this, args);
        if (args[2] !== "emberwood-night-overlay") return image;
        let frames = 0;
        let visibility = 0;
        let alpha = 0;
        const setVisible = image.setVisible;
        const setAlpha = image.setAlpha;
        image.setVisible = function (value: boolean) {
          if (frames > 12 && frames <= 36 && this.visible === value)
            visibility++;
          return setVisible.call(this, value);
        };
        image.setAlpha = function (value: number) {
          if (frames > 12 && frames <= 36 && this.alpha === value) alpha++;
          return setAlpha.call(this, value);
        };
        image.scene.events.on("postupdate", () => {
          if (++frames !== 37) return;
          const canvas = image.texture.getSourceImage() as HTMLCanvasElement;
          const ctx = canvas.getContext("2d")!;
          let signature = 0;
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          for (const byte of pixels)
            signature = (Math.imul(signature, 31) + byte) >>> 0;
          Reflect.set(window, "nightOverlayProbe", {
            frames: frames - 13,
            visibility,
            alpha,
            visible: image.visible,
            opacity: image.alpha,
            signature,
          });
        });
        return image;
      };
    });
    await button(page, "Continue Game").click();
    const read = () => page.evaluate(() => Reflect.get(window, "nightOverlayProbe"));
    await expect.poll(read, { timeout: 15_000 }).toBeTruthy();
    const result = await read();
    expect(result.frames).toBe(24);
    expect(result.visible).toBe(enabled);
    expect(result.opacity).toBe(1);
    expect(result.signature !== 0).toBe(enabled);
    expect(result.visibility).toBe(baseline ? 24 : 0);
    expect(result.alpha).toBe(baseline && enabled ? 24 : 0);
    console.log(description, result);
  });
}
