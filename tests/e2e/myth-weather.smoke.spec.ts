import { expect, test } from "./browser-fixture";

test("generation-six saves restore folklore weather in the live Survival HUD", async ({ page }) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = "emberwood-survival-1:g6-52";
  await page.evaluate((slot) => {
    const save = JSON.parse(localStorage.getItem(slot)!);
    if (save.survival.generationVersion !== 6) throw new Error("The world is not generation six.");
    save.survival.age = 3;
    save.survival.myth.activeWeather = { id: "kitsune_sunshower", endsAtAgeSec: 60 };
    localStorage.setItem(slot, JSON.stringify(save));
  }, key);
  await title.click();
  await expect(page.locator("#weatherLabel")).toHaveText("Fox Wedding Sunshower");
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!).survival, key);
  expect(saved.myth.activeWeather).toEqual({ id: "kitsune_sunshower", endsAtAgeSec: 60 });
});

test("the cold-wave hint leads to a snow visitor and clears after the claim", async ({ page }) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("73");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const slot = "emberwood-survival-1:g6-73";
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.age = 3 * 192 + 145;
    save.survival.fuel = 100;
    Object.assign(save.hero, { x: 104, y: 264 });
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  const hint = page.locator("#snowVisitorHint");
  await expect(hint).toHaveText(/^Snow visitor at \d+, \d+\./);
  const [, x, y] = (await hint.innerText()).match(/at (\d+), (\d+)\./)!;
  const box = (await page.locator("#game").boundingBox())!;
  await page.mouse.click(
    box.x + ((192 + (Number(x) - 6) * 16) * box.width) / 384,
    box.y + ((112 + (Number(y) - 16) * 16) * box.height) / 224,
  );
  await expect(page.locator("#message")).toHaveText("The snow visitor left Yuki Marrow.");
  await expect(hint).toBeHidden();
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 73");
  await expect(hint).toBeHidden();
});
