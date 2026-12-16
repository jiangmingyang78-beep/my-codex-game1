import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A stalled Adventure run explains how to retry from the title", async ({
  page,
}) => {
  test.setTimeout(50_000);
  let releaseAsset = () => {};
  const gate = new Promise<void>((resolve) => {
    releaseAsset = resolve;
  });
  let requestSeen = false;
  await page.route("**/assets/tiles/snow.png", async (route) => {
    requestSeen = true;
    await gate;
    await route.continue();
  });
  const error = page.getByRole("region", { name: "Game error" });
  try {
    await page.goto("/");
    await launchAdventure(page);
    await button(page, "New Game").click();
    await expect.poll(() => requestSeen).toBe(true);
    await expect(error.getByRole("alert")).toHaveText(
      "This run took too long to start. Select Return to title and try again.",
      { timeout: 20_000 },
    );
    await error.getByRole("button", { name: "Return to title" }).click();
    await expect(error).toBeHidden();
  } finally {
    releaseAsset();
  }
  await launchAdventure(page);
  await button(page, "New Game").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 20_000 });
  await expect(error).toBeHidden();
});
