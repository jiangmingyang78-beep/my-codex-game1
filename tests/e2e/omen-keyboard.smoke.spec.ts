import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

async function createWorld(page: Page) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

test("Omen fieldbook keeps keyboard focus through instrument changes and compass toggles", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await createWorld(page);

  await page.keyboard.press("o");
  const dialog = page.locator("#omenBook");
  await expect(dialog).toBeVisible();
  const instrument = dialog.getByRole("combobox", { name: "Instrument" });
  const original = await instrument.inputValue();
  await instrument.focus();
  await page.keyboard.press("ArrowDown");
  await expect(instrument).not.toHaveValue(original);
  await expect(instrument).toBeFocused();

  await page.keyboard.press("Tab");
  const show = dialog.getByRole("button", { name: "Show compass" });
  await expect(show).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    dialog.getByRole("button", { name: "Hide compass" }),
  ).toBeFocused();
  await expect(page.locator("#omenStatus")).toContainText(
    "Squares mark useful cells",
  );
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: /Build here/ }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
});

test("Omen fieldbook focuses the instrument if gathering removes its button", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await createWorld(page);
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    const journal = save.survival.omens;
    const site = journal.sites[0];
    journal.looseStoneDay = journal.day;
    journal.ledger.stoneTaken = false;
    save.hero.x = 16 * site.x + 8;
    save.hero.y = 16 * site.y + 8;
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.keyboard.press("o");
  const dialog = page.locator("#omenBook");
  const gather = dialog.getByRole("button", { name: "Gather loose stone" });
  await gather.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#omenStatus")).toHaveText(
    "Loose quarry stone collected.",
  );
  await expect(gather).toHaveCount(0);
  await expect(
    dialog.getByRole("combobox", { name: "Instrument" }),
  ).toBeFocused();
  expect(
    await page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key)!).survival.omens.ledger.stoneTaken,
      slot,
    ),
  ).toBe(true);
});
