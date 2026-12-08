import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("Signs fieldbook distinguishes the surveyed tile from an existing stand", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();

  await page.goto("/env.json");
  await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) throw new Error("Missing temporary Survival save");
    const save = JSON.parse(raw);
    save.survival.omens.facilities.LeyLine = { x: 8, y: 15, level: 1 };
    Object.assign(save.hero, { x: 11 * 16 + 8, y: 16 * 16 + 8 });
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);

  await page.goto("/survival.html");
  await page.locator("#omenOpen").click();
  const book = page.locator("#omenBook");
  await expect(book).toBeVisible();
  await book
    .getByRole("combobox", { name: "Instrument" })
    .selectOption("LeyLine");
  await expect(book.getByText(/^Stand reading at 8, 15/)).toContainText(
    "3-tile range",
  );
  await book.getByRole("button", { name: "Show compass" }).click();
  const compass = book.getByText(/^Compass reading at 11, 16/);
  await expect(compass).toContainText("Stand at 8, 15");
  await expect(book.getByText(/^Stand reading/)).toHaveCount(0);
  const instrument = book.getByRole("combobox", { name: "Instrument" });
  await instrument.selectOption("CloudQi");
  await expect(book.getByText(/^Compass reading at 11, 16/)).toBeVisible();
  await expect(book.getByText(/Stand at 8, 15/)).toHaveCount(0);
  // Toggling a different instrument also avoids retrying the same debounced command.
  await book.getByRole("button", { name: "Hide compass" }).click();
  await expect(book.getByText(/^Site preview at 11, 16/)).toBeVisible();
  await instrument.selectOption("LeyLine");
  await expect(book.getByText(/^Stand reading at 8, 15/)).toBeVisible();

  await page.locator("#omenClose").click();
  await page.locator("#saveFarm").click();
  const stand = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) throw new Error("Missing temporary Survival save");
    return JSON.parse(raw).survival.omens.facilities.LeyLine;
  }, slot);
  expect(stand).toMatchObject({ x: 8, y: 15, level: 1 });
});
