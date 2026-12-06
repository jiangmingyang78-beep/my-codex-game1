import { expect, test } from "./browser-fixture";

test("the weather charm shows a rain bias, not a guaranteed forecast", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const slot = "emberwood-survival-1:g6-52";
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.age = 20;
    save.survival.stock["gongju-0012"] = 1;
    save.survival.quickbar[1] = "gongju-0012";
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#survivalDay")).toHaveText("Day 1");
  await page.keyboard.press("2");
  const press = () => page.locator("#game").click({ button: "right" });
  const message = page.locator("#message");
  const read = () =>
    page.evaluate((key) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      return {
        count: save.survival.stock["gongju-0012"],
        bias: save.survival.myth.weatherBias,
      };
    }, slot);
  for (const [value, copy] of [
    [1, "From tomorrow, the charm makes rain less likely."],
    [-1, "From tomorrow, the inverted charm makes rain more likely."],
    [0, "Normal rain chances return tomorrow."],
    [1, "From tomorrow, the charm makes rain less likely."],
  ] as const) {
    await press();
    await expect(message).toHaveText(copy);
    await expect.poll(read).toEqual({
      count: 1,
      bias: { current: 0, pending: { day: 2, value } },
    });
  }
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.age = 191.8;
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#survivalDay")).toHaveText("Day 2", {
    timeout: 20_000,
  });
  await expect
    .poll(async () => {
      await page.locator("#saveFarm").click();
      return read();
    })
    .toEqual({ count: 1, bias: { current: 1 } });
});
