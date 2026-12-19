import { launchSurvival } from "./launch";
import { expect, test } from "./browser-fixture";

for (const blocked of [false, true]) {
  test(`F1 preserves the plant growth forecast (player on tile: ${blocked})`, async ({
    page,
  }) => {
    await launchSurvival(page);
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    const coords = page.locator("#mapCoordinates");
    await expect(coords).toHaveText("5, 16");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    await page.evaluate((blocked) => {
      const key = Object.keys(localStorage).find((key) =>
        /^emberwood-survival-1:g\d+-52$/.test(key),
      );
      if (!key) throw new Error("Seed 52 fixture is missing");
      const run = JSON.parse(localStorage.getItem(key)!);
      run.survival.weather = { weatherId: "clear", remainingSec: 90 };
      run.survival.plants.push([
        "frost_pine", 5, blocked ? 16 : 17, 1, 0, 4, false, 0, 0, 1, 0, 0, false,
      ]);
      localStorage.setItem(key, JSON.stringify(run));
    }, blocked);
    await page.goto("/survival.html");
    await expect(coords).toHaveText("5, 16");
    const box = (await page.locator("#game").boundingBox())!;
    await page.mouse.move(
      box.x + box.width / 2,
      box.y + ((blocked ? 112 : 128) * box.height) / 224,
    );
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details.getByRole("heading", { name: /Frost/ })).toBeVisible();
    await expect(
      details.getByText("Growth remaining", { exact: true }).locator("xpath=following-sibling::dd[1]"),
    ).toHaveText(blocked ? "Paused · needs clear space" : /^~\d+ s at current rate$/);
  });
}

test("A blocked seedling explains how to fertilize without wasting compost", async ({ page }) => {
  const compost = "cailiao-0036";
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  const coords = page.locator("#mapCoordinates");
  await expect(coords).toHaveText("5, 16");
  const save = page.locator("#saveFarm");
  await save.click();
  await page.goto("/env.json");
  const key = await page.evaluate((item) => {
    const slot = Object.keys(localStorage).find((entry) => /^emberwood-survival-1:g\d+-52$/.test(entry))!;
    const run = JSON.parse(localStorage.getItem(slot)!);
    run.survival.weather = { weatherId: "clear", remainingSec: 90 };
    run.survival.plants.push(["frost_pine", 5, 16, 1, 0, 4, false, 0, 0, 1, 0, 0, false]);
    run.survival.stock[item] = 2;
    run.survival.quickbar[1] = item;
    localStorage.setItem(slot, JSON.stringify(run));
    return slot;
  }, compost);
  await page.goto("/survival.html");
  await expect(coords).toHaveText("5, 16");
  const shortcut = page.locator("#quickSlots").getByRole("button", { name: /Ash Compost/ });
  await shortcut.click();
  await expect(shortcut).toHaveAttribute("aria-pressed", "true");
  const read = () => page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!), key);
  const fertilize = async () => {
    const { hero } = await read();
    const frame = (await page.locator("#game").boundingBox())!;
    await page.mouse.click(
      frame.x + (192 + 88 - hero.x) * frame.width / 384,
      frame.y + (112 + 264 - hero.y) * frame.height / 224,
      { button: "right" },
    );
  };
  await fertilize();
  await expect(page.locator("#message")).toHaveText(
    "Clear the seedling's tile before fertilizing. No fertilizer used.",
  );
  await save.click();
  expect((await read()).survival.stock[compost]).toBe(2);

  await page.keyboard.down("a");
  try {
    // Entering column 4 can still leave the player overlapping the seedling.
    await page.waitForFunction(() => {
      const label = document.querySelector("#mapCoordinates")?.textContent;
      return label && Number.parseInt(label, 10) <= 3;
    });
  } finally {
    await page.keyboard.up("a");
  }
  await save.click();
  await fertilize();
  await expect(page.locator("#message")).toContainText("Ash compost");
  await save.click();
  const treated = (await read()).survival;
  expect(treated.stock[compost]).toBe(1);
  expect(treated.plants.find(([id, x, y]: [string, number, number]) =>
    id === "frost_pine" && x === 5 && y === 16,
  )[8]).toBeGreaterThan(0);
});