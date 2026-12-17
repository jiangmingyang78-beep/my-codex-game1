import type { Page } from "@playwright/test";
import {
  deserializeWorld, packSparse, serializeWorld, unpackSparse,
} from "../../src/frontend/src/core/rleSaveCodec";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const daySeconds = 192;
const campWidth = 50;

async function seedCamp(page: Page) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  return readSave(page);
}

async function readSave(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
}

async function startFixture(page: Page, save: object) {
  await page.evaluate(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: slot, data: save,
  });
  await page.goto("/survival.html");
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

async function checkpoint(page: Page) {
  await page.locator("#saveFarm").click();
  return readSave(page);
}

test("a winter Kamakura warms the player and its embers survive reload", async ({ page }) => {
  const save = await seedCamp(page);
  const { survival } = save;
  expect(survival.generationVersion).toBe(6);
  survival.age = 3 * daySeconds + 10;
  survival.peacefulNight = true;
  Object.assign(survival.stock, { "cailiao-0001": 8, "cailiao-0003": 2, "shiwu-0002": 1 });
  survival.survivalCondition.temperature = 25;
  survival.survivalCondition.sanity = 48;
  const grid = deserializeWorld(save.worldGrid);
  grid.terrain = packSparse([[6, 17, 6]]);
  await startFixture(page, serializeWorld(save, grid));
  await page.keyboard.press("4");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="kamakura_dome"]').click();
  const box = (await page.locator("#game").boundingBox())!;
  const x = box.x + (208 * box.width) / 384;
  const y = box.y + (128 * box.height) / 224;
  await page.mouse.click(x, y, { button: "right" });
  await expect(page.locator("#message")).toHaveText("Built Kamakura Snow Shelter.");
  const before = (await checkpoint(page)).survival;
  const shelter = before.myth.facilitiesByTile["6,17"];
  expect(shelter.embersUntilAgeSec).toBeGreaterThan(before.age);
  await page.keyboard.press("1");
  await page.mouse.click(x, y);
  await expect(page.locator("#message")).toContainText("restored warmth and resolve");
  await page.reload();
  const restored = (await checkpoint(page)).survival;
  expect(restored.myth.facilitiesByTile["6,17"]).toMatchObject({
    id: "kamakura_dome", offeredDay: 4, embersUntilAgeSec: shelter.embersUntilAgeSec,
  });
  expect(restored.survivalCondition.temperature).toBeGreaterThan(before.survivalCondition.temperature + 12);
});

test("a vat quenches a dry lightning strike while a connected Agni Altar sends ash to the output chest", async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const save = await seedCamp(page);
  const { survival } = save;
  survival.age = daySeconds * (7 + 0.22) - 3;
  survival.weather = { weatherId: "clear", remainingSec: 90 };
  survival.peacefulNight = true;
  survival.fuel = 0;
  Object.assign(save.hero, { x: 312, y: 264 });
  Object.assign(survival.builds, {
    "854": "jianzhu-0012", "804": "jianzhu-0001",
    "754": "jianzhu-0020", "753": "jianzhu-0012",
  });
  survival.myth.facilitiesByTile = { "4,15": { id: "agni_altar" } };
  Object.assign(survival.facilityStates, {
    "854": { hp: 40, direction: "input", stock: { "cailiao-0049": 1 } },
    "753": { hp: 40, direction: "output", stock: {} },
  });
  const burningCells = (state: typeof save) =>
    [...unpackSparse(deserializeWorld(state.worldGrid).elements ?? [], 3)]
      .filter(([, , embers]) => embers > 0);
  await startFixture(page, save);
  await expect(page.locator("#weatherLabel")).toContainText(/Thunderstorm/);
  let strike: number[] | undefined;
  await expect.poll(async () => {
    [strike] = burningCells(await checkpoint(page));
    return strike;
  }, { timeout: 15_000 }).toBeDefined();
  const [x, y] = strike!;
  const vatX = x + 1;
  const key = `${vatX},${y}`;
  const cell = y * campWidth + vatX;
  expect(survival.builds[cell]).toBeUndefined();
  survival.builds[cell] = "jianzhu-0019";
  survival.myth.facilitiesByTile[key] = { id: "taiping_vat", water: 1 };
  await page.goto("/env.json");
  await startFixture(page, save);
  await expect.poll(async () => (await checkpoint(page)).survival.myth.facilitiesByTile[key].water, { timeout: 15_000 }).toBe(0);
  expect(burningCells(await readSave(page))).toEqual([]);
  // The altar's recipe takes 12 seconds of simulation time at any render rate.
  await page.clock.runFor(14_000);
  expect((await checkpoint(page)).survival.facilityStates["753"].stock["cailiao-0053"]).toBe(1);
  await page.reload();
  const restored = (await checkpoint(page)).survival;
  expect(restored.myth.facilitiesByTile[key].water).toBe(0);
  expect(restored.myth.facilitiesByTile["4,15"].id).toBe("agni_altar");
  expect(restored.facilityStates["854"].stock["cailiao-0049"]).toBeUndefined();
  expect(restored.facilityStates["753"].stock["cailiao-0053"]).toBe(1);
});

test("F9 finds mythology assets, previews lighting or diffuse fallback, and audits all 48 entries", async ({ page, browserName }) => {
  await page.addInitScript(() => {
    const gl = WebGLRenderingContext.prototype;
    Reflect.set(window, "atlasUploads", 0);
    gl.texImage2D = new Proxy(gl.texImage2D, {
      apply(target, context, args) {
        const pixels = args.at(-1);
        if (pixels instanceof HTMLCanvasElement && pixels.width === 600 && pixels.height === 288) {
          Reflect.set(window, "atlasUploads", Reflect.get(window, "atlasUploads") + 1);
        }
        return Reflect.apply(target, context, args);
      },
    });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/survival.html");
  // The shortcut is installed after asynchronous Survival startup.
  await expect(page.locator("#worldSeed")).toHaveText(/\S/);
  await page.keyboard.press("F9");
  const atlas = page.getByRole("dialog", { name: "Texture and Lighting Showcase" });
  await expect(atlas).toBeVisible();
  await atlas.getByRole("combobox", { name: "Asset category" }).selectOption("Mythology");
  const status = atlas.getByRole("status");
  await expect(status).toHaveText("1/3");
  const search = atlas.getByRole("searchbox", { name: "Filter asset names" });
  for (const name of ["ASHVATTHA BANYAN", "BAOLI STEPWELL", "INDRA'S DOWNPOUR", "SACRED ASH", "VAJRA ROD"]) {
    await search.fill(name);
    await expect(status).toHaveText("1/1");
  }
  await search.clear();
  await expect(status).toHaveText("1/3");
  await search.fill("VAJRA ROD");
  await expect(status).toHaveText("1/1");
  const mode = atlas.getByRole("combobox", { name: "Display mode" });
  const canvas = atlas.getByLabel("Texture and point light preview");
  const sample = () => canvas.evaluate((node: HTMLCanvasElement) =>
    Array.from(node.getContext("2d")!.getImageData(34, 14, 30, 50).data).reduce((sum, channel) => sum + channel, 0),
  );
  const diffuse = await sample();
  await mode.selectOption("Normals");
  await expect.poll(sample).not.toBe(diffuse);
  await mode.selectOption("Point light");
  if (browserName === "firefox") {
    await expect(status).toContainText("WebGL unavailable · diffuse fallback");
    await expect.poll(sample).toBe(diffuse);
  } else {
    await expect(status).toContainText("Phaser Light2D");
    const uploads = () => page.evaluate(() => Reflect.get(window, "atlasUploads"));
    const initialUploads = await uploads();
    expect(initialUploads).toBeGreaterThanOrEqual(2);
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.7);
    const unlit = await sample();
    await page.mouse.move(box.x + box.width * 0.08, box.y + box.height * 0.12);
    await expect.poll(sample).toBeGreaterThan(unlit);
    expect(await uploads()).toBe(initialUploads);
  }
  await atlas.getByRole("button", { name: "Check all" }).click();
  await expect(status).toHaveText(/pairs (\d+)\/\1, missing 0 · Mythology 48\/48/, { timeout: 35_000 });
});
