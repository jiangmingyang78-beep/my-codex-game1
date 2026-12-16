import { advanceSurvival, freezeBeforeLoad } from "./fixture-clock";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

for (const { hp, message } of [
  { hp: 5, message: "Ember Brazier: Health +1." },
  { hp: 5.7, message: "Ember Brazier: Health +0.3." },
  { hp: 5.9997, message: "Ember Brazier: Health gain <0.01." },
]) {
  test(`Ember Brazier reports the actual capped gain from ${hp} Health`, async ({
    page,
  }) => {
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    await page.locator("#saveFarm").click();
    await freezeBeforeLoad(page);
    await page.evaluate(
      ({ slot, hp }) => {
        const file = JSON.parse(localStorage.getItem(slot) ?? "null");
        file.hero.hp = hp;
        file.survival.age = 160;
        file.survival.dawnWeatherShift = 0;
        file.survival.peacefulNight = true;
        // This visit is complete. A new guest greeting would compete for #message.
        file.survival.peacefulVisit = { day: 1, visitors: [] };
        file.survival.builds[804] = "jianzhu-0010";
        localStorage.setItem(slot, JSON.stringify(file));
      },
      { slot, hp },
    );
    await page.goto("/survival.html");
    await expect.poll(async () => {
      await page.clock.runFor(64);
      return page.locator("#mapCoordinates").textContent();
    }).toBe("5, 16");
    // Cross the eight-second heal tick before the notification expires.
    await advanceSurvival(page, 8096);
    await expect(page.locator("#message")).toHaveText(message);
    await page.locator("#saveFarm").click();
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? "null").hero.hp,
        slot,
      ),
    ).toBe(6);
  });
}
