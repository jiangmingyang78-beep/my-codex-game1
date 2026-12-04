import { readFileSync } from "node:fs";
import { expect, test } from "./browser-fixture";

const atlases = ["rock", "structure", "tree"].map((name) => ({
  name,
  url:
    "data:image/png;base64," +
    readFileSync(
      `src/frontend/src/assets/survival/${name}-sprites.png`,
    ).toString("base64"),
}));

test("built camp props draw their atlas cells and fences meet both gate orientations", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  const tiles = {
    bed: [4, 16],
    chest: [5, 17],
    wall: [4, 15],
    northFence: [7, 15],
    verticalGate: [7, 16],
    southFence: [7, 17],
    horizontalGate: [12, 17],
  } as const;
  await page.addInitScript(
    ({ tiles, atlases }) => {
      const watched = new Set(
        Object.values(tiles).map(([x, y]) => `${x * 16},${y * 16}`),
      );
      const atlasCells = new WeakMap<HTMLCanvasElement, number>();
      const atlasSources = new WeakMap<HTMLCanvasElement, string>();
      const renderedAtlases = new Set<string>();
      type Sample = { atlasCell: number | null; edges: number[] };
      const canvasSamples = new WeakMap<HTMLCanvasElement, Sample>();
      const samples = new Map<string, Sample>();
      Object.defineProperty(window, "structureSamples", { value: samples });
      Object.defineProperty(window, "renderedAtlases", {
        value: renderedAtlases,
      });
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = new Proxy(drawImage, {
        apply(target, ctx: CanvasRenderingContext2D, args: unknown[]) {
          const [source, x, y] = args;
          if (source instanceof HTMLImageElement && args.length === 9) {
            const atlas = atlases.find(
              ({ name, url }) =>
                source.src === url || source.src.includes(`${name}-sprites`),
            );
            if (atlas) atlasSources.set(ctx.canvas, atlas.name);
            if (atlas?.name === "structure") {
              atlasCells.set(ctx.canvas, Number(x) / 16 + (Number(y) / 16) * 8);
            }
          }
          if (source instanceof HTMLCanvasElement && ctx.canvas.id === "game") {
            const atlas = atlasSources.get(source);
            if (atlas) renderedAtlases.add(atlas);
          }
          const key = `${x},${y}`;
          if (
            args.length === 3 &&
            ctx.canvas.id === "game" &&
            ctx.globalAlpha === 1 &&
            watched.has(key) &&
            source instanceof HTMLCanvasElement &&
            source.width === 16 &&
            source.height === 16
          ) {
            let sample = canvasSamples.get(source);
            if (!sample) {
              const pixels = source
                .getContext("2d")!
                .getImageData(0, 0, 16, 16).data;
              const opaque = (x: number, y: number) =>
                Number(pixels[(y * 16 + x) * 4 + 3] > 0);
              const edges = [0, 0, 0, 0];
              for (let i = 0; i < 16; i++) {
                edges[0] += opaque(i, 0);
                edges[1] += opaque(15, i);
                edges[2] += opaque(i, 15);
                edges[3] += opaque(0, i);
              }
              sample = { atlasCell: atlasCells.get(source) ?? null, edges };
              canvasSamples.set(source, sample);
            }
            samples.set(key, sample);
          }
          return Reflect.apply(target, ctx, args);
        },
      });
    },
    { tiles, atlases },
  );
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { renderedAtlases } = window as Window & {
          renderedAtlases: Set<string>;
        };
        return [...renderedAtlases].sort();
      }),
    )
    .toEqual(["rock", "structure", "tree"]);
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const { key, hero } = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-52"),
    )!;
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.survival.stock, {
      "cailiao-0001": 20,
      "cailiao-0007": 2,
    });
    localStorage.setItem(key, JSON.stringify(save));
    return { key, hero: save.hero };
  });
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const canvas = page.locator("#game");
  const box = (await canvas.boundingBox())!;
  const clickTile = ([x, y]: readonly number[], button: "left" | "right") =>
    page.mouse.click(
      box.x + ((192 + (x + 0.5) * 16 - hero.x) * box.width) / 384,
      box.y + ((112 + (y + 0.5) * 16 - hero.y) * box.height) / 224,
      { button },
    );
  const build = async (plan: string, tile: readonly number[], name: string) => {
    await page.locator("#blueprintBtn").click();
    await page.locator(`#blueprintList [data-plan="${plan}"]`).click();
    await clickTile(tile, "right");
    await expect(page.locator("#message")).toHaveText(`Built ${name}.`);
  };
  await page.keyboard.press("4");
  await build("bed", tiles.bed, "Bed");
  await build("chest", tiles.chest, "Storage Chest");
  await build("wall", tiles.wall, "Wood Wall");
  await build("fence", tiles.northFence, "Fence");
  await build("gate", tiles.verticalGate, "Wooden Gate");
  await build("fence", tiles.southFence, "Fence");

  const read = ([x, y]: readonly number[]) =>
    page.evaluate(
      ([x, y]) => {
        const { structureSamples } = window as Window & {
          structureSamples: Map<
            string,
            { atlasCell: number | null; edges: number[] }
          >;
        };
        return structureSamples.get(`${x * 16},${y * 16}`);
      },
      [x, y] as const,
    );
  await expect
    .poll(() => read(tiles.verticalGate))
    .toEqual({ atlasCell: null, edges: [5, 0, 5, 0] });
  await expect
    .poll(() => read(tiles.northFence))
    .toEqual({ atlasCell: 18, edges: [0, 0, 4, 0] });
  await expect
    .poll(() => read(tiles.southFence))
    .toEqual({ atlasCell: 16, edges: [4, 0, 0, 0] });
  for (const [tile, cell] of [
    [tiles.horizontalGate, 11],
    [tiles.bed, 13],
    [tiles.chest, 14],
    [tiles.wall, 15],
  ] as const) {
    await expect.poll(async () => (await read(tile))?.atlasCell).toBe(cell);
  }
  await page.keyboard.press("1");
  await clickTile(tiles.verticalGate, "left");
  await expect(page.locator("#message")).toHaveText("The gate is open.");
  await expect
    .poll(async () => (await read(tiles.verticalGate))?.edges)
    .toEqual([3, 0, 3, 0]);
  await page.locator("#saveFarm").click();
  await page.goto("/");
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).survival,
    key,
  );
  expect(saved.builds).toMatchObject({
    804: "jianzhu-0007",
    855: "jianzhu-0012",
    754: "jianzhu-0002",
  });
  expect(saved.open["807"]).toBe(true);
  await canvas.screenshot({ path: testInfo.outputPath("camp.png") });
});
