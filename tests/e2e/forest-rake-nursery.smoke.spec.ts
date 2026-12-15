import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

for (const destructive of [false, true]) {
  test(`The rake previews the nursery trade-off; ${destructive ? "raking removes it" : "gentle gathering keeps it"}`, async ({
    page,
  }) => {
    await page.goto("/forest-edge.html");
    await expect(
      page.getByRole("region", { name: "Expedition map" }),
    ).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(
      page.getByText("Progress saved on this device."),
    ).toBeVisible();
    await page.evaluate((key) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      Object.assign(save, {
        day: 17,
        minute: 510,
        player: { x: 34, y: 5 },
        wood: 2,
      });
      save.water.pools.north.stock = 4;
      localStorage.setItem(key, JSON.stringify(save));
    }, key);
    await page.reload();

    const rake = page.getByRole("button", { name: /Rake the shoal bare/ });
    const legacy = page.getByRole("button", {
      name: "Leave a landmark and start the next expedition",
    });
    const verifyLegacy = async () => {
      await legacy.click();
      const prompt = page.getByRole("dialog");
      await expect(
        prompt.getByRole("combobox", { name: "Landmark", exact: true }),
      ).toHaveValue("nursery-north");
      await prompt
        .getByRole("button", { name: "Keep current expedition" })
        .click();
    };
    await expect(rake).toHaveAccessibleName(
      "Rake the shoal bare · 5 food · Natural refill skips 2 submerged dawns",
    );
    await page.getByRole("button", { name: /Weave a reed nursery/ }).click();
    await expect(rake).toHaveAccessibleName(
      "Rake the shoal bare · 5 food · Natural refill skips 2 submerged dawns · Removes reed nursery",
    );
    await verifyLegacy();
    const read = () =>
      page.evaluate((key) => {
        const save = JSON.parse(localStorage.getItem(key)!);
        return { food: save.food, wood: save.wood, ...save.water.pools.north };
      }, key);
    const before = await read();
    if (destructive) await rake.click();
    else
      await page
        .getByRole("button", { name: "Gather snails gently · 2 food" })
        .click();
    await page.reload();
    expect(await read()).toMatchObject({
      food: before.food + (destructive ? 5 : 2),
      wood: 0,
      nursery: !destructive,
      stock: destructive ? 0 : 3,
      rested: destructive ? 2 : 0,
    });
    if (destructive) await expect(legacy).toHaveCount(0);
    else await verifyLegacy();
  });
}
