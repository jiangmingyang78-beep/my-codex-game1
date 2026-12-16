import { launchAdventure } from "./launch";
import { expect, test } from "./browser-fixture";

const exportHint =
  "To export a new Adventure, pause the run and choose Save progress.";

for (const width of [1280, 390]) {
  test(`Adventure explains how to enable export at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const openAdventure = () =>
      launchAdventure(page);
    await openAdventure();
    const group = page.getByRole("group", { name: "Adventure save files" });
    const exportButton = group.getByRole("button", { name: "Export Save" });
    const hint = group.getByText(exportHint, { exact: true });
    await expect(exportButton).toBeDisabled();
    await expect(
      group.getByRole("button", { name: "Import Save" }),
    ).toBeEnabled();
    await expect(hint).toBeVisible();
    await expect(group).toHaveAccessibleDescription(exportHint);
    expect(await group.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(
      await group.evaluate((el) => el.clientWidth),
    );

    await page.getByRole("button", { name: "New Game", exact: true }).click();
    await expect(page.getByText(/Objective: /).first()).toBeVisible();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const pause = page.getByRole("region", { name: "Pause menu" });
    await expect(pause).toBeVisible();
    await pause.getByRole("button", { name: "Save progress" }).click();
    await expect(
      pause.getByText("Progress saved.", { exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() =>
          Boolean(localStorage.getItem("emberwood-torch:run:v1")),
        ),
      )
      .toBe(true);
    await pause.getByRole("button", { name: "Return to title" }).click();
    await openAdventure();
    await expect(exportButton).toBeEnabled();
    await expect(hint).toHaveCount(0);
    const downloaded = page.waitForEvent("download");
    await exportButton.click();
    expect((await downloaded).suggestedFilename()).toBe(
      "emberwood-adventure-save.json",
    );
  });
}
