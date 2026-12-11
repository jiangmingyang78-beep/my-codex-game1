import { expect, test } from "./browser-fixture";

test("A camp project counts donations and the pack before listing what's missing", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      /^emberwood-survival-1:g\d+-52$/.test(id),
    );
    if (!key) throw new Error("Missing test world");
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.campProjects = { windHearth: { stone: 4, wood: 1 } };
    save.survival.stock["cailiao-0001"] = 0;
    save.survival.stock["cailiao-0002"] = 1;
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  });
  await page.goto("/survival.html");
  const open = () => page.locator("#openTech").click();
  await open();
  const project = page.locator('[data-project="windHearth"]');
  const status = project.getByText("Need Stone ×1 · Wood ×1 to finish.", {
    exact: true,
  });
  const contribute = project.getByRole("button", {
    name: "Contribute available materials",
  });
  await expect(status).toBeVisible();
  await expect(page.locator('[data-project="kiln"]')).not.toContainText(
    "to finish.",
  );
  await contribute.click();
  await expect(status).toBeVisible();
  await expect(
    project.getByRole("button", { name: "Required materials missing" }),
  ).toBeDisabled();
  const saved = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).survival,
      key,
    );
  expect((await saved()).campProjects.windHearth).toEqual({
    stone: 5,
    wood: 1,
  });
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const file = JSON.parse(localStorage.getItem(key)!);
    file.survival.stock["cailiao-0001"] = 1;
    file.survival.stock["cailiao-0002"] = 1;
    localStorage.setItem(key, JSON.stringify(file));
  }, key);
  await page.goto("/survival.html");
  await open();
  await expect(status).toHaveCount(0);
  await contribute.click();
  await expect(
    project.getByRole("button", { name: "Completed" }),
  ).toBeDisabled();
  expect((await saved()).campProjects.windHearth).toEqual({
    stone: 6,
    wood: 2,
  });
});
