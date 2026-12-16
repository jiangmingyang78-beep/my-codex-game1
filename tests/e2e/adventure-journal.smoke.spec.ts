import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import type { Page } from "@playwright/test";

async function readJournal(page: Page, label: string | RegExp) {
  await button(page, "Pause").click();
  const panel = page.getByRole("region", { name: "Pause menu" });
  const summary = panel.getByText(label, { exact: typeof label === "string" });
  await summary.click();
  return summary.locator("..");
}

test("Adventure inventory shows the carried materials and supplies away from camp", async ({
  page,
}) => {
  await restore(page, { inventory: { wood: 8, berry: 3 } });
  const details = await readJournal(page, "Inventory");
  await expect(
    details.getByRole("heading", { name: "Materials" }),
  ).toBeVisible();
  await expect(details.getByText("Wood", { exact: true })).toBeVisible();
  await expect(details.getByText("8", { exact: true })).toBeVisible();
  await expect(details.getByText("Red Berries", { exact: true })).toBeVisible();
  await expect(details.getByText("3", { exact: true })).toBeVisible();
});

test("Current region retains the local flavor text after the arrival toast", async ({
  page,
}) => {
  await restore(page, {});
  const details = await readJournal(page, "Current region");
  await expect(
    details.getByRole("heading", { name: "Fireside Woods" }),
  ).toBeVisible();
  await expect(details.getByText(/campfire still burns/)).toBeVisible();
});

test("The journal marks completed milestones without hiding remaining goals", async ({
  page,
}) => {
  await restore(page, { camp: 2 });
  const details = await readJournal(page, "Adventure milestones");
  const steps = details.getByRole("listitem");
  const completed = await steps.filter({ hasText: /^Done:/ }).count();
  const total = await steps.count();
  expect(completed).toBeGreaterThan(0);
  expect(total).toBeGreaterThan(completed);
  await expect(
    details.getByText(completed + " of " + total + " milestones complete.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    details.getByText(/Done: Upgrade the campfire to Level 2/),
  ).toBeVisible();
  await expect(
    details.getByText("To do: Open the Old Mill gate", { exact: true }),
  ).toBeVisible();
  await expect(details.getByText(/^Open: Open the Old Mill gate$/)).toHaveCount(
    0,
  );
  await expect(details.getByText(/Ember Seals \(0\/2\)/)).toBeVisible();
});

test("An empty Adventure notes journal explains how to unlock a note", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "New Game").click();
  const details = await readJournal(page, "Camp notes (0)");
  await expect(
    details.getByText(
      "Recover an Ember Seal to unlock a camp note. Notes carry across Adventure runs.",
    ),
  ).toBeVisible();
});

test("Collected notes can be reopened without leaving the run", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("emberwood-torch:meta:v1")) {
      localStorage.setItem(
        "emberwood-torch:meta:v1",
        JSON.stringify({ schemaVersion: 1, notes: ["first_ember_seal"] }),
      );
    }
  });
  await restore(page, {});
  const details = await readJournal(page, /Camp notes \(1\)/);
  await expect(
    details.getByText(/Recover an Ember Seal to unlock/),
  ).toHaveCount(0);
  await details
    .locator("summary")
    .filter({ hasText: "The Ember Seal's Warmth" })
    .click();
  await expect(details.getByText(/The Mill Spider pauses/)).toBeVisible();
  await expect(details.getByText("The Beacon Relit")).toHaveCount(0);
  await button(page, "Resume").click();
  await expect(details).toBeHidden();
});
