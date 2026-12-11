import { expect, test } from "./browser-fixture";

test("generation-six saves restore folklore weather in the live Survival HUD", async ({
  page,
}) => {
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
    if (save.survival.generationVersion !== 6)
      throw new Error("The world is not generation six.");
    save.survival.age = 3;
    save.survival.myth.activeWeather = {
      id: "kitsune_sunshower",
      endsAtAgeSec: 60,
    };
    localStorage.setItem(slot, JSON.stringify(save));
  }, key);
  await title.click();
  await expect(page.locator("#weatherLabel")).toHaveText(
    "Fox Wedding Sunshower",
  );
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate(
    (slot) => JSON.parse(localStorage.getItem(slot)!).survival,
    key,
  );
  expect(saved.myth.activeWeather).toEqual({
    id: "kitsune_sunshower",
    endsAtAgeSec: 60,
  });
});

for (const { fuel, ofuda, expected, remaining, marrow } of [
  {
    fuel: 100,
    ofuda: 2,
    expected:
      "The lit hearth protected you. The snow visitor left Yuki Marrow.",
    remaining: 2,
    marrow: 1,
  },
  {
    fuel: 11,
    ofuda: 2,
    expected: "Spent 1 Ofuda Talisman. The snow visitor left Yuki Marrow.",
    remaining: 1,
    marrow: 1,
  },
  {
    fuel: 0,
    ofuda: 0,
    expected: "The snow visitor turned the dark camp bitterly cold.",
    remaining: 0,
    marrow: 0,
  },
]) {
  test(`the snow visitor states the outcome (fuel ${fuel}, ofuda ${ofuda})`, async ({
    page,
  }) => {
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("73");
    await page.locator("#createWorld").click();
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    const slot = "emberwood-survival-1:g6-73";
    await page.evaluate(
      ({ slot, fuel, ofuda }) => {
        const save = JSON.parse(localStorage.getItem(slot)!);
        save.survival.age = 3 * 192 + 145;
        save.survival.fuel = fuel;
        save.survival.stock["cailiao-0055"] = ofuda;
        Object.assign(save.hero, { x: 104, y: 264 });
        localStorage.setItem(slot, JSON.stringify(save));
      },
      { slot, fuel, ofuda },
    );
    await page.goto("/survival.html");
    const hint = page.locator("#snowVisitorHint");
    await expect(hint).toHaveText(/^Snow visitor at \d+, \d+\./);
    const forecast = await hint.innerText();
    const [, x, y] = forecast.match(/at (\d+), (\d+)\./)!;
    const box = (await page.locator("#game").boundingBox())!;
    await page.mouse.click(
      box.x + ((192 + (Number(x) - 6) * 16) * box.width) / 384,
      box.y + ((112 + (Number(y) - 16) * 16) * box.height) / 224,
    );
    await expect(page.locator("#message")).toHaveText(expected);
    expect(forecast).toContain(
      fuel >= 12
        ? "The hearth protects you while it has at least 12 fuel."
        : ofuda
          ? "Visiting now spends 1 Ofuda Talisman."
          : "No Ofuda Talisman. Raise hearth fuel to at least 12 before visiting.",
    );
    await expect(hint).toBeHidden();
    const read = () =>
      page.evaluate((key) => {
        const { survival } = JSON.parse(localStorage.getItem(key)!);
        const piles = Object.values<{ items: Record<string, number> }>(
          survival.groundItems ?? {},
        );
        const stock = survival.stock;
        return {
          ofuda: stock["cailiao-0055"] ?? 0,
          marrow:
            (stock["cailiao-0052"] ?? 0) +
            piles.reduce(
              (sum, pile) => sum + (pile.items["cailiao-0052"] ?? 0),
              0,
            ),
          claimed: survival.myth.dailyClaims?.claims.yuki_knock,
        };
      }, slot);
    await expect
      .poll(read)
      .toEqual({ ofuda: remaining, marrow, claimed: true });
    await page.reload();
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 73");
    await expect(hint).toBeHidden();
    await expect
      .poll(read)
      .toEqual({ ofuda: remaining, marrow, claimed: true });
  });
}
