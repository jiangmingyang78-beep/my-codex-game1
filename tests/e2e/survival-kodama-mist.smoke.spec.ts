import { expect, test } from "./browser-fixture";

const berry = "shiwu-0004";
for (const berries of [0, 2]) {
  test(`Kodama mist interaction with ${berries} Wild Berries`, async ({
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
    const key = await page.evaluate(
      ({ berries, berry }) => {
        const key = Object.keys(localStorage).find((id) =>
          /^emberwood-survival-1:g\d+-52$/.test(id),
        );
        if (!key) throw new Error("Missing disposable seed 52");
        const file = JSON.parse(localStorage.getItem(key) ?? "null");
        file.hero = { x: 88, y: 248, hp: 6, dx: 1, dy: 0 };
        const { survival } = file;
        survival.age = 12;
        survival.winterDay = 1;
        survival.weather = { weatherId: "clear", remainingSec: 80 };
        survival.plants = [["kodama_cedar", 9, 15, 2]];
        survival.groundItems = {};
        survival.stock[berry] = berries;
        survival.myth.treesByTile = {
          "9,15": { mistUntilDay: 3, lastLoggingDay: 1, loggingCount: 3 },
        };
        localStorage.setItem(key, JSON.stringify(file));
        return key;
      },
      { berries, berry },
    );
    const enter = async () => {
      await title.click();
      await expect(page.locator("#mapCoordinates")).toHaveText("5, 15");
    };
    const visit = async () => {
      const box = await page.locator("#game").boundingBox();
      if (!box) throw new Error("Missing Survival canvas");
      await page.mouse.click(
        box.x + (256 * box.width) / 384,
        box.y + box.height / 2,
      );
    };
    const read = () =>
      page.evaluate(
        ({ key, berry }) => {
          const { survival } = JSON.parse(localStorage.getItem(key) ?? "null");
          return {
            berries: survival.stock[berry] ?? 0,
            tree: survival.myth.treesByTile["9,15"],
            drops: survival.groundItems,
          };
        },
        { key, berry },
      );
    await enter();
    const before = await read();
    const message = page.locator("#message");
    await visit();
    if (!berries) {
      await expect(message).toHaveText(
        "Offer 1 Wild Berry to clear the Kodama mist.",
      );
      await page.locator("#saveFarm").click();
      expect(await read()).toEqual(before);
      return;
    }
    await expect(message).toHaveText(
      "Offered 1 Wild Berry. The Kodama mist has cleared.",
    );
    const calmed = { berries: 1, tree: { mistUntilDay: 1 }, drops: {} };
    expect(await read()).toEqual(calmed);
    await page.goto("/");
    await enter();
    await visit();
    await expect(message).toHaveText(
      "Kodama Cedar has no offering to exchange right now.",
    );
    await page.locator("#saveFarm").click();
    expect(await read()).toEqual(calmed);
  });
}
