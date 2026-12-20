import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const legacySlot = "emberwood-survival-1-52";
const worldChoice = "emberwood-world-choice:g6";
const world = (page: Page) => page.locator("#worldSeed");
const recovery = (page: Page) => page.locator("#worldDialog");

const read = (page: Page, key = slot) =>
  page.evaluate((key) => localStorage.getItem(key), key);
const put = (page: Page, key: string, value: string) =>
  page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key, value });

async function enterSeed(page: Page, seed: string) {
  await page.locator("#seedInput").fill(seed);
  await page.locator("#createWorld").click();
}

async function seed52(page: Page) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await enterSeed(page, "52");
  await expect(world(page)).toHaveText("Seeds 52");
  return (await read(page))!;
}

for (const { kind, key, bytes, feedback } of [
  { kind: "malformed current", key: slot, bytes: "{ invalid json", feedback: /could not read/i },
  { kind: "malformed legacy", key: legacySlot, bytes: "", feedback: /could not read/i },
  {
    kind: "future generation",
    key: slot,
    bytes: '{"version":8,"survival":{"generationVersion":7,"seed":52}}',
    feedback: /newer version/i,
  },
  {
    kind: "future schema",
    key: slot,
    bytes: '{"version":9,"survival":{"generationVersion":6,"seed":52}}',
    feedback: /newer version/i,
  },
]) {
  test(`Direct Survival preserves a ${kind} checkpoint during recovery and new-world creation`, async ({ page }) => {
    await page.goto("/");
    await put(page, key, bytes);
    await put(page, worldChoice, "52");

    await page.goto("/survival.html?seed=52");
    await expect(recovery(page)).toBeVisible();
    await expect(page.locator("#worldFileStatus")).toHaveText(feedback);
    await expect(world(page)).toBeEmpty();
    await expect(page.locator("#savedWorlds")).toHaveValue("52");
    await enterSeed(page, "52");
    await expect(recovery(page)).toBeVisible();
    await expect(page.locator("#worldFileStatus")).toHaveText(feedback);
    expect(await read(page, key)).toBe(bytes);

    const download = page.waitForEvent("download");
    await page.locator("#exportWorld").click();
    expect(await readFile(await (await download).path(), "utf8")).toBe(bytes);
    await page.getByRole("button", { name: "Main menu", exact: true }).click();
    await expect(page.locator('[data-ocid="title.actions"]')).toBeVisible();
    expect(await read(page, key)).toBe(bytes);

    await page.goto("/survival.html");
    await expect(recovery(page)).toBeVisible();
    await enterSeed(page, "53");
    await expect(world(page)).toHaveText("Seeds 53");
    expect(await read(page, key)).toBe(bytes);
    if (key === legacySlot) expect(await read(page)).toBeNull();
    await page.reload();
    await expect(world(page)).toHaveText("Seeds 53");
    expect(await read(page, key)).toBe(bytes);
  });
}

test("Survival preserves missing and invalid plant cursors through recovery and exit", async ({ page }) => {
  const saved = JSON.parse(await seed52(page));
  expect(saved.survival.plantLoot.rng).toEqual(expect.any(Number));
  await page.goto("/");
  for (const plantLoot of [undefined, { rng: -1 }]) {
    const bytes = JSON.stringify({
      ...saved,
      survival: { ...saved.survival, plantLoot },
    });
    await put(page, slot, bytes);
    await page.goto("/survival.html?seed=52");
    await expect(recovery(page)).toBeVisible();
    await expect(page.locator("#worldFileStatus")).toContainText("Could not read");
    await page.locator("#loadWorld").click();
    await expect(world(page)).toBeEmpty();
    expect(await read(page)).toBe(bytes);
    await page.getByRole("button", { name: "Main menu", exact: true }).click();
    await expect(page.locator('[data-ocid="title.actions"]')).toBeVisible();
    expect(await read(page)).toBe(bytes);
  }
});

test("A Survival checkpoint read failure can be retried without writing the existing slot", async ({ page }) => {
  const checkpoint = await seed52(page);
  await page.goto("/");
  await put(page, slot, checkpoint);
  await page.addInitScript((key) => {
    const read = Storage.prototype.getItem;
    // Expose the original read only to check what the protected slot contains.
    Reflect.set(window, "checkSurvivalSlot", () => read.call(localStorage, key));
    Reflect.set(window, "denySurvivalRead", true);
    Storage.prototype.getItem = function (name) {
      if (name === key && Reflect.get(window, "denySurvivalRead"))
        throw new DOMException("Checkpoint read blocked", "SecurityError");
      return read.call(this, name);
    };
  }, slot);

  await page.goto("/survival.html");
  await expect(page.locator("#worldFileStatus")).toContainText("Could not access browser storage");
  await page.locator("#loadWorld").click();
  await expect(world(page)).toBeEmpty();
  const unchanged = await page.evaluate(() => Reflect.get(window, "checkSurvivalSlot")());
  expect(unchanged).toBe(checkpoint);
  await page.evaluate(() => Reflect.set(window, "denySurvivalRead", false));
  await page.locator("#loadWorld").click();
  await expect(world(page)).toHaveText("Seeds 52");
  await expect(recovery(page)).toBeHidden();
});

test("Survival does not overwrite an external checkpoint through save, exit or pagehide", async ({ page }) => {
  const original = JSON.parse(await seed52(page));
  const malformedHero = JSON.stringify({ ...original, hero: {} });
  await put(page, slot, malformedHero);
  await page.locator("#saveFarm").click();
  await expect(page.locator("#message")).toContainText("cannot write");
  await page.locator("#modeMenu").click();
  await page.getByRole("button", { name: "Return to title", exact: true }).click();
  await expect(page.locator("#overlayText")).toContainText("Couldn't save this camp");
  expect(await read(page)).toBe(malformedHero);

  await page.goto("/");
  expect(await read(page)).toBe(malformedHero);
  await page.goto("/survival.html");
  await expect(page.locator("#worldFileStatus")).toContainText("Could not read that saved world");
  expect(await read(page)).toBe(malformedHero);

  await page.locator("#worldImport").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(original)),
  });
  await expect(page.locator("#worldImportPrompt")).toContainText("This overwrites its saved progress.");
  expect(await read(page)).toBe(malformedHero);
  await page.getByRole("button", { name: "Replace World", exact: true }).click();
  await expect(world(page)).toHaveText("Seeds 52");
  expect(JSON.parse((await read(page))!).hero.x).toBe(original.hero.x);
});

test("A random standalone start never claims an uncatalogued occupied seed", async ({ page }) => {
  await page.goto("/");
  const archive = "occupied seed outside the catalog";
  await put(page, slot, archive);
  await page.addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (values) => {
      if (values instanceof Uint32Array && values.length === 1) {
        values[0] = 52;
        return values;
      }
      return original(values);
    };
  });
  await page.goto("/survival.html");
  await expect(recovery(page)).toBeVisible();
  await expect(world(page)).toBeEmpty();
  expect(await read(page)).toBe(archive);
  await enterSeed(page, "53");
  await expect(world(page)).toHaveText("Seeds 53");
  expect(await read(page)).toBe(archive);
});

test("Retired generation four can only create a current slot by explicitly entering the seed", async ({ page }) => {
  await page.goto("/");
  const old = '{"version":8,"survival":{"generationVersion":4,"seed":52}}';
  await put(page, legacySlot, old);
  await put(page, worldChoice, "52");

  await page.goto("/survival.html");
  await expect(page.locator("#worldFileStatus")).toContainText("retired map format");
  await page.locator("#loadWorld").click();
  expect(await read(page)).toBeNull();
  expect(await read(page, legacySlot)).toBe(old);

  await enterSeed(page, "52");
  await expect(world(page)).toHaveText("Seeds 52");
  expect(JSON.parse((await read(page))!).survival.generationVersion).toBe(6);
  expect(await read(page, legacySlot)).toBe(old);
});

test("A new camp with a failed first write becomes the recent world after saving again", async ({ page }) => {
  await page.goto("/survival.html");
  const prior = await read(page, worldChoice);
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Reflect.set(window, "denyNewCamp", true);
    Storage.prototype.setItem = function (name, value) {
      if (name === key && Reflect.get(window, "denyNewCamp"))
        throw new DOMException("Test checkpoint storage full", "QuotaExceededError");
      return write.call(this, name, value);
    };
  }, slot);

  await page.locator("#openWorld").click();
  await enterSeed(page, "52");
  await expect(world(page)).toHaveText("Seeds 52");
  expect(await read(page)).toBeNull();
  expect(await read(page, worldChoice)).toBe(prior);

  await page.evaluate(() => Reflect.set(window, "denyNewCamp", false));
  await page.locator("#saveFarm").click();
  await expect(page.locator("#message")).toHaveText("Survival progress saved.");
  expect(await read(page, worldChoice)).toBe("52");
  await page.reload();
  await expect(world(page)).toHaveText("Seeds 52");
});

test("Stale tabs retain camps registered in other catalog entries", async ({ page, context }) => {
  await seed52(page);
  const other = await context.newPage();
  // Open a different current slot so the catalog is stale but neither camp is.
  await put(page, worldChoice, "55");
  await other.goto("/survival.html");
  await other.locator("#openWorld").click();
  await enterSeed(other, "54");
  await expect(world(other)).toHaveText("Seeds 54");
  await page.locator("#openWorld").click();
  await enterSeed(page, "53");
  await expect(world(page)).toHaveText("Seeds 53");
  const ids = JSON.parse((await read(page, "emberwood-worlds:g6"))!);
  expect(ids).toEqual(expect.arrayContaining(["52", "53", "54"]));
});

test("A damaged inventory cannot replace a camp on cold start or reload", async ({ page }) => {
  const bad = JSON.parse(await seed52(page));
  bad.survival.stock[Object.keys(bad.survival.stock)[0]] = -1;
  const raw = JSON.stringify(bad);
  await page.goto("/env.json");
  await put(page, slot, raw);
  await put(page, worldChoice, "52");
  await page.goto("/survival.html");
  await expect(recovery(page)).toBeVisible();
  await page.reload();
  await expect(recovery(page)).toBeVisible();
  expect(await read(page)).toBe(raw);
});
