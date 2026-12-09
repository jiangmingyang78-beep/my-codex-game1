import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const ids = ["cailiao-0050", "cailiao-0051"];

test("Fox Wedding Lanterns names both ground rewards and pays them once after reload", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const save = page.locator("#saveFarm");
  await save.click();
  await page.goto("/env.json");
  await page.evaluate((slot) => {
    const checkpoint = JSON.parse(localStorage.getItem(slot)!);
    const state = checkpoint.survival;
    state.age = 165;
    state.peacefulNight = true;
    state.weather = { weatherId: "clear", remainingSec: 90 };
    state.myth.dailyClaims = { day: 1, claims: { kitsune_sunshower: true } };
    // Seed 52's genuine day-one lantern is at (15, 21).
    checkpoint.hero.x = 15 * 16 + 8;
    checkpoint.hero.y = 16 * 16 + 8;
    localStorage.setItem(slot, JSON.stringify(checkpoint));
  }, slot);

  const read = () =>
    page.evaluate(
      ({ slot, ids }) => {
        const { survival: state } = JSON.parse(localStorage.getItem(slot)!);
        const piles = Object.values<{ items: Record<string, number> }>(
          state.groundItems ?? {},
        );
        return {
          claim: state.myth.dailyClaims?.claims.kitsune_parade === true,
          pack: ids.map((id) => state.stock[id] ?? 0),
          ground: ids.map((id) =>
            piles.reduce((sum, pile) => sum + (pile.items[id] ?? 0), 0),
          ),
        };
      },
      { slot, ids },
    );
  const clickLantern = async () => {
    const box = (await page.locator("#game").boundingBox())!;
    await page.mouse.click(
      box.x + box.width / 2,
      box.y + (192 * box.height) / 224,
    );
  };
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("15, 16");
  await page.keyboard.press("1");
  expect(await read()).toEqual({ claim: false, pack: [0, 0], ground: [0, 0] });
  await clickLantern();
  await expect(page.locator("#message")).toHaveText(
    "The true fox procession left 1 Kitsunebi Dust and 1 Washi Paper on the ground.",
  );
  expect(await read()).toEqual({ claim: true, pack: [0, 0], ground: [1, 1] });
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("15, 16");
  await page.keyboard.press("1");
  expect(await read()).toEqual({ claim: true, pack: [0, 0], ground: [1, 1] });
  await clickLantern();
  await save.click();
  expect(await read()).toEqual({ claim: true, pack: [0, 0], ground: [1, 1] });
});
