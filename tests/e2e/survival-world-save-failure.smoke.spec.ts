import { expect, test } from "./browser-fixture";

test("A listed world with a damaged save leaves the active world open", async ({ page }) => {
  await page.goto("/survival.html");
  const world = page.locator("#worldSeed");
  async function createWorld(seed: string) {
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill(seed);
    await page.locator("#createWorld").click();
    await expect(world).toContainText(seed);
  }
  await createWorld("52");
  await createWorld("53");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) => entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing seed 52 checkpoint");
    localStorage.setItem(key, "{");
  });
  await page.reload();
  await expect(world).toContainText("53");
  await page.locator("#openWorld").click();
  await page.locator("#savedWorlds").selectOption("52");
  await page.locator("#loadWorld").click();
  await expect(page.locator("#worldFileStatus")).toHaveText("Could not read that saved world.");
  await expect(page.locator("#worldDialog")).toBeVisible();
  await expect(world).toContainText("53");
});

test("A failed checkpoint keeps the current world open and permits a later switch", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/");
  const start = page.locator('[data-ocid="title.survival_button"]');
  const world = page.locator("#worldSeed");
  const save = page.locator("#saveFarm");
  const openWorld = page.locator("#openWorld");
  const seed = page.locator("#seedInput");
  const create = page.locator("#createWorld");
  const message = page.locator("#message");
  await start.click();
  await openWorld.click();
  await seed.fill("52");
  await create.click();
  await expect(world).toContainText("52");
  await save.click();
  const setup = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing seed 52 checkpoint");
    const before = localStorage.getItem(key);
    const state = { block: true, attempts: [] as string[] };
    const nativeWrite = Storage.prototype.setItem;
    Storage.prototype.setItem = function (item, value) {
      if (this === localStorage && item === key && state.block) {
        state.attempts.push(value);
        throw new DOMException(
          "Test checkpoint write blocked",
          "QuotaExceededError",
        );
      }
      nativeWrite.call(this, item, value);
    };
    Reflect.set(window, "checkpointScout", state);
    return { key, before };
  });
  const read = () =>
    page.evaluate((key) => localStorage.getItem(key), setup.key);
  const readProbe = () =>
    page.evaluate(
      () => Reflect.get(window, "checkpointScout").attempts as string[],
    );
  await page.keyboard.down("s");
  await page.waitForTimeout(400);
  await page.keyboard.up("s");
  await save.click();
  await expect(message).toContainText("cannot write");
  expect(await read()).toBe(setup.before);
  const attempt = (await readProbe()).at(-1);
  expect(JSON.parse(attempt ?? "{}").hero.y).toBeGreaterThan(
    JSON.parse(setup.before ?? "{}").hero.y,
  );
  await page.locator("#modeMenu").click();
  await page.locator("#primary").click();
  await expect(page.locator("#overlayText")).toHaveText(
    "Couldn't save this camp. Keep playing Survival or try again.",
  );
  await expect(page.locator("#overlay")).toBeVisible();
  expect(await read()).toBe(setup.before);
  await page.locator("#survivalStart").click();

  await openWorld.click();
  await seed.fill("53");
  await create.click();
  const dialog = page.locator("#worldDialog");
  const status = page.locator("#worldFileStatus");
  await expect(dialog).toBeVisible({ timeout: 3000 });
  await expect(status).toContainText("World not switched.");
  await expect(status).toContainText("free up space");
  await expect(world).toContainText("52");
  await expect(seed).toHaveValue("53");
  await expect(create).toBeFocused();
  expect(await read()).toBe(setup.before);
  await page.evaluate(() => {
    Reflect.get(window, "checkpointScout").block = false;
  });
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(world).toContainText("53");
  await openWorld.click();
  await expect(status).toBeEmpty();
  await page.locator("#savedWorlds").selectOption("52");
  await page.locator("#loadWorld").click();
  await expect(world).toContainText("52");
  await page.evaluate(() => {
    Reflect.get(window, "checkpointScout").block = false;
  });
  await save.click();
  await expect(message).toHaveText("Survival progress saved.");
  const recovered = JSON.parse((await read()) ?? "{}");
  expect(recovered.hero.y).toBe(JSON.parse(attempt ?? "{}").hero.y);
  await page.goto("/");
  await start.click();
  await expect(world).toContainText("52");
  expect(JSON.parse((await read()) ?? "{}").hero.y).toBe(recovered.hero.y);
});
