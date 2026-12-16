import { expect, test } from "./browser-fixture";

test("Forest Edge paints outdoor deer and wolf tracks in saved order", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  const map = page.locator(".forest-map canvas");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.addInitScript(() => {
    const trace: (string | number)[][] = [];
    Reflect.set(window, "outdoorTrackTrace", trace);
    const image = CanvasRenderingContext2D.prototype.drawImage;
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      if (this.canvas.parentElement?.classList.contains("forest-map")) {
        if (
          args[0] instanceof HTMLCanvasElement &&
          args[0].width === this.canvas.width
        ) {
          trace.length = 0;
        }
      }
      return Reflect.apply(image, this, args);
    };
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (
        this.canvas.parentElement?.classList.contains("forest-map") &&
        (this.fillStyle === "#cfac70" || this.fillStyle === "#9faf9f") &&
        h === 2 &&
        (w === 1 || w === 2)
      ) {
        trace.push([this.fillStyle, x, y, w, h]);
      }
      return fill.call(this, x, y, w, h);
    };
  });

  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const tracks = [
    { x: 9, y: 4, kind: "deer" },
    { x: 9, y: 4, kind: "wolf" },
    { x: 10, y: 4, kind: "wolf" },
    { x: 11, y: 4, kind: "deer" },
    { x: 8, y: 3, kind: "deer" },
    { x: 10, y: 3, kind: "wolf" },
  ];
  const trace = () =>
    page.evaluate(() => Reflect.get(window, "outdoorTrackTrace"));
  async function show(prints: typeof tracks) {
    await page.goto("/env.json");
    const saved = await page.evaluate(
      ({ key, prints }) => {
        const raw = localStorage.getItem(key);
        if (!raw) throw new Error("Expected disposable expedition");
        const next = JSON.stringify({
          ...JSON.parse(raw),
          day: 2,
          minute: 600,
          night: null,
          player: { x: 30, y: 8 },
          tracks: prints,
        });
        localStorage.setItem(key, next);
        return next;
      },
      { key, prints },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    await check(prints);
    return saved;
  }

  async function check(prints: typeof tracks) {
    const expected = prints.flatMap(({ x, y, kind }) => {
      const color = kind === "deer" ? "#cfac70" : "#9faf9f";
      return [
        [color, x * 16 + 6, y * 16 + 9, 2, 2],
        [color, x * 16 + 10, y * 16 + 6, 1, 2],
      ];
    });
    await expect.poll(trace).toEqual(expected);
  }

  const pixel = () =>
    map.evaluate((canvas: HTMLCanvasElement) =>
      Array.from(canvas.getContext("2d")!.getImageData(150, 73, 1, 1).data),
    );

  const saved = await show(tracks);
  expect(await pixel()).toEqual([159, 175, 159, 255]);
  await page.clock.runFor(2400);
  await check(tracks);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    saved,
  );
  await page.reload();
  await check(tracks);
  const reversed = tracks.toReversed();
  await show(reversed);
  expect(await pixel()).toEqual([207, 172, 112, 255]);
  await show([]);
  expect(await pixel()).not.toEqual([207, 172, 112, 255]);
});
