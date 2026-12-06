import { expect, test } from "./browser-fixture";

test("The Cloud Qi reading matches the live weather and labels tomorrow's severe forecast", async ({
  page,
}) => {
  test.setTimeout(115_000);
  const title = page.locator('[data-ocid="title.survival_button"]');
  const slot = "emberwood-survival-1:g6-52";
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const original = await page.evaluate(
    (slot) => localStorage.getItem(slot)!,
    slot,
  );

  for (const fixture of [
    { day: 3, id: "light_snow", weather: "Light Snow", tomorrow: "Cold wave" },
    {
      day: 6,
      id: "freezing_fog",
      weather: "Black Fog",
      tomorrow: "no scheduled severe front",
    },
  ]) {
    await page.evaluate(
      ({ slot, original, fixture }) => {
        const save = JSON.parse(original);
        save.survival.age = (fixture.day - 1) * 192 + 5;
        save.survival.weather.weatherId = fixture.id;
        save.survival.weather.transitionAlpha = 1;
        save.survival.weather.remainingSec = 60;
        save.survival.omens.facilities.CloudQi = { x: 6, y: 16, level: 1 };
        Object.assign(save.hero, { x: 5 * 16 + 8, y: 16 * 16 + 8 });
        localStorage.setItem(slot, JSON.stringify(save));
      },
      { slot, original, fixture },
    );
    await title.click();
    await expect(page.locator("#weatherLabel")).toHaveText(fixture.weather);
    await page.locator("#omenOpen").click();
    const panel = page.locator("#omenBook");
    await panel
      .getByRole("combobox", { name: "Instrument" })
      .selectOption("CloudQi");
    await expect(
      panel.getByText(
        `Weather now: ${fixture.weather} · Tomorrow: ${fixture.tomorrow}`,
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Read field clue" }),
    ).toBeVisible();
    await page.goto("/");
  }
});
