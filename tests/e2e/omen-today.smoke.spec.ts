import { expect, test } from "./browser-fixture";

test("camp reading is available without a stand and opens separately from offerings", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Today's omen" }).click();
    const body = page.locator("#omenBody");
    await expect(body).toContainText("Clear skies are not guaranteed");
    await expect(body).toContainText("Gather berries");
    await expect(body.locator("button")).toHaveCount(0);
    await page.locator("#omenClose").click();
    await expect(page.locator("#omenBook")).not.toBeVisible();
  }
  await page.locator("#omenOpen").click();
  await expect(
    page.getByRole("combobox", { name: "Instrument" }),
  ).toBeVisible();
});
