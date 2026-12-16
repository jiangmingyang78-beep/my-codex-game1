import { expect, test } from "./browser-fixture";

test("seed 42 riverside basin draws the same ordered fog strip", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const strips = new Map<string, string>();
    Reflect.set(window, "basinFogStrips", strips);
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    Object.defineProperty(CanvasRenderingContext2D.prototype, "drawImage", {
      value(
        this: CanvasRenderingContext2D,
        image: CanvasImageSource,
        ...args: number[]
      ) {
        if (
          this.canvas.id === "game" &&
          image instanceof HTMLCanvasElement &&
          image.width === 80 &&
          image.height === 12 &&
          args.length === 8
        ) {
          const key = args.join(",");
          if (!strips.has(key)) strips.set(key, image.toDataURL());
        }
        return Reflect.apply(draw, this, [image, ...args]);
      },
    });
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (k) => k.startsWith("emberwood-survival-1") && k.endsWith("-42"),
    );
    if (!key) throw new Error("Missing test world");
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.hero, { x: 133 * 16 + 8, y: -100 * 16 + 8 });
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("133, -100");
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Array.from(Reflect.get(window, "basinFogStrips").keys()),
        ),
      {
        timeout: 12_000,
      },
    )
    .toEqual([
      "32,0,16,12,2160,-1548,16,12",
      "48,0,16,12,2176,-1548,16,12",
      "64,0,16,12,2192,-1548,16,12",
    ]);
  const hashes = await page.evaluate(async () => {
    const images = new Set<string>(
      Reflect.get(window, "basinFogStrips").values(),
    );
    return Promise.all(
      [...images].map(async (image) => {
        const bitmap = await createImageBitmap(
          await (await fetch(image)).blob(),
        );
        const canvas = new OffscreenCanvas(80, 12);
        // Keep alpha rounding stable when reading decoded pixels on GPU runners.
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(bitmap, 0, 0);
        const bytes = await crypto.subtle.digest(
          "SHA-256",
          ctx.getImageData(0, 0, 80, 12).data,
        );
        return Array.from(new Uint8Array(bytes), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
      }),
    );
  });
  expect(hashes).toEqual([
    "f92e1291532abe3d3c9649195413ad32bda1d63328ddcee2d9e9b8de17cc4bd9",
  ]);
});
