import { expect, test } from "./browser-fixture";

const stone = "cailiao-0002";
const wheat = "cailiao-0006";
const seeds = "cailiao-0004";
const bead = "cailiao-0048";
const scenarios = [
  {
    day: 1,
    age: 12,
    offered: stone,
    cost: "Stone",
    reward: seeds,
    label: "Seeds",
    seededStock: 0,
  },
  {
    day: 2,
    age: 212,
    offered: wheat,
    cost: "Wheat",
    reward: bead,
    label: "Rudraksha Bead",
    seededStock: 5,
  },
];

for (const scenario of scenarios) {
  test(`Banyan day ${scenario.day} names the material and the actual ground reward`, async ({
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
    const key = await page.evaluate((fixture) => {
      const key = Object.keys(localStorage).find((id) =>
        /^emberwood-survival-1:g\d+-52$/.test(id),
      );
      if (!key) throw new Error("Missing disposable seed 52");
      const file = JSON.parse(localStorage.getItem(key) ?? "null");
      file.hero = { x: 88, y: 248, hp: 6, dx: 1, dy: 0 };
      const { survival } = file;
      survival.age = fixture.age;
      survival.winterDay = fixture.day;
      survival.weather = { weatherId: "clear", remainingSec: 80 };
      survival.plants = [["ashvattha_banyan", 9, 15, 2]];
      survival.groundItems = {};
      Object.assign(survival.stock, {
        "cailiao-0001": 0,
        "cailiao-0002": 0,
        "cailiao-0006": 0,
        "cailiao-0004": fixture.seededStock,
        "cailiao-0014": 0,
        "cailiao-0048": 0,
        [fixture.offered]: 2,
      });
      localStorage.setItem(key, JSON.stringify(file));
      return key;
    }, scenario);

    const enter = async () => {
      await title.click();
      await expect(page.locator("#mapCoordinates")).toHaveText("5, 15");
      await expect(page.locator("#survivalDay")).toHaveText(
        `Day ${scenario.day}`,
      );
    };
    const wish = async () => {
      const box = await page.locator("#game").boundingBox();
      if (!box) throw new Error("Missing Survival canvas");
      await page.mouse.click(
        box.x + ((192 + 64) * box.width) / 384,
        box.y + box.height / 2,
      );
    };
    const save = () => page.locator("#saveFarm").click();
    const read = () =>
      page.evaluate(
        ({ key, offered, reward }) => {
          const { survival } = JSON.parse(localStorage.getItem(key) ?? "null");
          return {
            offered: survival.stock[offered],
            reward: survival.stock[reward],
            day: survival.myth.treesByTile?.["9,15"]?.lastWishDay ?? null,
            dropped: survival.groundItems["759"]?.items ?? {},
          };
        },
        { key, offered: scenario.offered, reward: scenario.reward },
      );

    await enter();
    await wish();
    await expect(page.locator("#message")).toHaveText(
      `Offered 1 ${scenario.cost}. ${scenario.label} ×1 dropped at the tree.`,
    );
    const accepted = {
      offered: 1,
      reward: 0,
      day: scenario.day,
      dropped: { [scenario.reward]: 1 },
    };
    expect(await read()).toEqual(accepted);
    await page.goto("/");
    await enter();
    await wish();
    // Standalone main has a shared refusal; historic Batch 38 has a more specific one.
    await expect(page.locator("#message")).toHaveText(
      /^Ashvattha Banyan (has no offering to exchange right now\.|has answered today\. Return tomorrow\.)$/,
    );
    await save();
    expect(await read()).toEqual(accepted);

    await page.keyboard.down("d");
    try {
      await expect(page.locator("#pickupList")).toContainText(scenario.label);
    } finally {
      await page.keyboard.up("d");
    }
    await save();
    expect(await read()).toEqual({ ...accepted, reward: 1, dropped: {} });
  });
}
