import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const runKey = "emberwood-torch:run:v1";
const backupKey = `${runKey}:backup`;
test.use({ reducedMotion: "reduce" });

function slots(page: Page) {
  return page.evaluate(
    ([primary, backup]) => ({
      primary: localStorage.getItem(primary),
      backup: localStorage.getItem(backup),
    }),
    [runKey, backupKey],
  );
}

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

async function openAdventureMenu(page: Page) {
  await launchAdventure(page);
}

async function pauseAdventure(page: Page) {
  await page.bringToFront();
  await button(page, "Pause").click();
  await expect(page.getByRole("region", { name: "Pause menu" })).toBeVisible({ timeout: 15_000 });
}

test("An older Adventure tab explains why it cannot overwrite a newer save", async ({
  page,
  context,
}) => {
  test.setTimeout(75_000);
  await context.addInitScript(() => {
    // Only the explicit Save progress clicks should update the revision.
    window.addEventListener(
      "blur",
      (event) => event.stopImmediatePropagation(),
      true,
    );
    document.addEventListener(
      "visibilitychange",
      (event) => event.stopImmediatePropagation(),
      true,
    );
  });
  const pauseStatus = (tab: Page) =>
    tab.getByRole("region", { name: "Pause menu" }).getByRole("status");
  const save = async (tab: Page) => {
    const control = button(tab, "Save progress");
    await expect(control).toBeEnabled({ timeout: 15_000 });
    await control.evaluate((element) => element.click());
  };

  await page.goto("/");
  await openAdventureMenu(page);
  await button(page, "New Game").click();
  await pauseAdventure(page);
  await save(page);
  await expect(pauseStatus(page)).toHaveText("Progress saved.");
  const original = await slots(page);

  const olderTab = await context.newPage();
  await olderTab.goto("/");
  await openAdventureMenu(olderTab);
  await button(olderTab, "Continue Game").click();
  await pauseAdventure(olderTab);

  await save(page);
  await expect.poll(() => slots(page), { timeout: 15_000 }).not.toEqual(original);
  const latest = await slots(page);
  expect(latest.primary).not.toBe(original.primary);
  expect(latest.backup).toBe(original.primary);

  const status = pauseStatus(olderTab);
  await save(olderTab);
  await expect(status).toContainText("Progress could not be saved.");
  const firstMessage = await status.textContent();
  expect(await slots(olderTab)).toEqual(latest);
  await save(olderTab);
  await olderTab.evaluate(
    (key) => navigator.locks.request(key, () => {}),
    runKey,
  );
  await expect(button(olderTab, "Save progress")).toBeEnabled();
  expect(await slots(olderTab)).toEqual(latest);
  expect(await slots(page)).toEqual(latest);
  expect(firstMessage).toContain(
    "The Adventure save changed in another tab. Return to the title and continue from the latest save.",
  );
  await expect(status).toHaveText(firstMessage ?? "");
  await expect(status).not.toContainText("free up space");
});

test("An active Adventure cannot replace a save from a newer game version", async ({
  page,
}) => {
  await page.goto("/");
  await openAdventureMenu(page);
  await button(page, "New Game").click();
  await pauseAdventure(page);
  await button(page, "Save progress").click();
  const status = page
    .getByRole("region", { name: "Pause menu" })
    .getByRole("status");
  await expect(status).toHaveText("Progress saved.");
  await page.evaluate((key) => {
    const original = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!original) throw new Error("Expected the newly saved Adventure run");
    localStorage.setItem(
      key,
      JSON.stringify({
        ...original,
        schemaVersion: original.schemaVersion + 1,
      }),
    );
  }, runKey);
  const before = await slots(page);
  await button(page, "Save progress").click();
  await expect(status).toHaveText(
    "Progress could not be saved. This Adventure save requires a newer game version.",
  );
  expect(await slots(page)).toEqual(before);
});
