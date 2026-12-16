import { expect, test } from "./browser-fixture";

test("Survival minimap avoids redundant terrain colors without changing pixels", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const layers = new Map<
      HTMLCanvasElement,
      { writes: number; cells: number }
    >();
    Reflect.set(window, "minimapColorPasses", layers);
    const proto = CanvasRenderingContext2D.prototype;
    const color = Object.getOwnPropertyDescriptor(proto, "fillStyle")!;
    const fill = proto.fillRect;
    function layer(canvas: HTMLCanvasElement) {
      if (canvas.isConnected || canvas.width !== 150 || canvas.height !== 96)
        return;
      let counts = layers.get(canvas);
      if (!counts) {
        counts = { writes: 0, cells: 0 };
        layers.set(canvas, counts);
      }
      return counts;
    }
    Object.defineProperty(proto, "fillStyle", {
      ...color,
      set(value) {
        const counts = layer(this.canvas);
        if (counts) counts.writes++;
        color.set!.call(this, value);
      },
    });
    proto.fillRect = function (x, y, width, height) {
      const counts = layer(this.canvas);
      if (counts) counts.cells++;
      return fill.call(this, x, y, width, height);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.evaluate(() => Reflect.get(window, "minimapColorPasses").clear());
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const result = await page.evaluate(() => {
    const entries = Reflect.get(window, "minimapColorPasses") as Map<
      HTMLCanvasElement,
      { writes: number; cells: number }
    >;
    const terrain = [...entries].find(([, counts]) => counts.cells >= 1600);
    if (!terrain) throw new Error("Missing terrain-only minimap canvas");
    const [canvas, counts] = terrain;
    const bytes = canvas.getContext("2d")!.getImageData(0, 0, 150, 96).data;
    let hash = 2166136261;
    for (const value of bytes) hash = Math.imul(hash ^ value, 16777619);
    return { ...counts, hash: hash >>> 0 };
  });
  console.log(JSON.stringify(result));
  expect(result.hash).toBe(3135814077);
  expect(result.writes).toBeLessThan(result.cells / 2);
});
