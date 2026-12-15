import { expect, test } from "./browser-fixture";

test("Fishing explains the ongoing craft and becomes available after it completes", async ({
  page,
}) => {
  const epoch = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: epoch });
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((key) =>
      /^emberwood-survival-1:g\d+-52$/.test(key),
    );
    if (!key) throw new Error("Seed 52 fixture missing");
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.iceFishingLayout = {
      spots: [{ x: 4, y: 16, dx: -1, dy: 0 }],
    };
    save.survival.stock["cailiao-0006"] = 8;
    save.survival.fuel = 90;
    save.hero.hp = 6;
    localStorage.setItem(key, JSON.stringify(save));
  });
  // Pause on the inert document before the restored world schedules frames.
  await page.clock.pauseAt(epoch + 60_000);
  try {
    await page.goto("/survival.html");
    const action = page.locator("#iceFishingAction");
    await expect.poll(async () => {
      await page.clock.runFor(64);
      return action.textContent();
    }).toBe("E · Cast line");
    await expect(action).toHaveText("E · Cast line");
    const game = page.locator("#game");
    const box = (await game.boundingBox())!;
    await page.mouse.click(
      box.x + (208 * box.width) / 384,
      box.y + box.height / 2,
    );
    await page.clock.runFor(180);
    await expect(page.locator("#message")).toHaveText("Crafting Bread…");
    await expect(action).toBeDisabled();
    expect(await action.getAttribute("aria-keyshortcuts")).toBeNull();
    await expect(action).toHaveText("Finish crafting before fishing");
    await expect(action).toHaveAttribute("data-phase", "idle");
    await page.keyboard.down("e");
    await page.clock.runFor(65);
    await page.keyboard.up("e");
    await expect(action).toHaveAttribute("data-phase", "idle");
    await page.clock.runFor(1500);
    await expect(action).toBeEnabled();
    await expect(action).toHaveAttribute("aria-keyshortcuts", "E");
    await expect(action).toHaveText("E · Cast line");
    await action.click();
    await expect(action).toHaveAttribute("data-phase", "waiting");
  } finally {
    await page.clock.resume();
  }
});
