import { expect, test } from "./browser-fixture";
import { atIceFishingHole } from "./survival-fishing-fixture";

for (const reduced of [false, true]) {
  test("The real fishing splash draws the same six-frame sheet (reduced=" +
    reduced +
    ")", async ({ page }) => {
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await page.addInitScript(() => {
      const points = new Set<number>();
      let atlas: HTMLImageElement | undefined;
      let sample: number[] = [];
      const original = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (
        image,
        ...args: number[]
      ) {
        if (
          this.canvas.id === "game" &&
          image instanceof HTMLImageElement &&
          image.naturalWidth === 120 &&
          image.naturalHeight === 12 &&
          args.length === 8
        ) {
          points.add(args[0]);
          atlas = image;
          sample = args;
        }
        Reflect.apply(original, this, [image, ...args]);
      };
      Reflect.set(window, "readFishingSheet", async () => {
        if (!atlas) return null;
        const canvas = document.createElement("canvas");
        canvas.width = 120;
        canvas.height = 12;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(atlas, 0, 0);
        const pixels = ctx.getImageData(0, 0, 120, 12).data;
        const sum = await crypto.subtle.digest("SHA-256", pixels);
        return {
          frames: [...points].sort((a, b) => a - b),
          sample,
          sha: Array.from(new Uint8Array(sum), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join(""),
        };
      });
    });
    const { action, stock } = await atIceFishingHole(page);
    const before = await stock();
    await action.click();
    await expect(action).toHaveAttribute("data-phase", "bite", {
      timeout: 20_000,
    });
    const read = () =>
      page.evaluate(() => Reflect.get(window, "readFishingSheet")());
    await expect
      .poll(async () => (await read())?.frames.length ?? 0)
      .toBeGreaterThanOrEqual(reduced ? 1 : 3);
    const output = await read();
    expect(output.sample.slice(1, 4)).toEqual([0, 20, 12]);
    expect(output.sample.slice(-2)).toEqual([20, 12]);
    expect(
      output.frames.every((x: number) => x >= 0 && x <= 100 && x % 20 === 0),
    ).toBe(true);
    if (reduced) expect(output.frames).toEqual([80]);
    else expect(output.frames).toContain(0);
    expect(output.sha).toBe(
      "4f2c45450f412f8ae74525b795b64b090f86074235a7615631817aaeaf79a8ff",
    );
    expect(await stock()).toEqual(before);
  });
}
