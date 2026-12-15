import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the Adventure error starts keyboard navigation at its heading", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await button(page, "New Game").click();
  await expect(button(page, "Pause")).toBeVisible();
  await button(page, "Pause").focus();
  await page.evaluate(() => {
    const error = new Error("Keyboard recovery test");
    window.dispatchEvent(
      new ErrorEvent("error", { error, message: error.message }),
    );
  });

  const error = page.getByRole("region", { name: "Game error" });
  const title = error.getByRole("heading", {
    name: "The game cannot continue",
  });
  await expect(title).toBeFocused();
  await expect(error.getByRole("alert")).toHaveText(
    "An uncaught error occurred in the game.",
  );
  await page.keyboard.press("Tab");
  await expect(
    error.getByRole("link", { name: "Open a GitHub issue" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Copy AI diagnostics")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Return to title")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Emberwood: Last Torch" }),
  ).toBeVisible();
});
