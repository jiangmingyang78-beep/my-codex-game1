import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A stalled Adventure run explains how to retry from the title", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      function waitForSceneFrame(time: number) {
        if (document.documentElement.hasAttribute("data-freeze-scene")) {
          request(waitForSceneFrame);
          return;
        }
        callback(time);
      }
      return request(waitForSceneFrame);
    };
  });
  await page.goto("/");
  await adventure(page).click();
  await page.locator("canvas[data-test-webgl=ready]").waitFor();

  await page.evaluate(() => {
    document.documentElement.setAttribute("data-freeze-scene", "");
  });
  await button(page, "New Game").dispatchEvent("click");
  const error = page.getByRole("region", { name: "Game error" });
  await expect(error.getByRole("alert")).toHaveText(
    "This run took too long to start. Select Return to title and try again.",
    { timeout: 15_000 },
  );
  await error.getByRole("button", { name: "Return to title" }).click();
  await expect(error).toBeHidden();
  await page.evaluate(() => {
    document.documentElement.removeAttribute("data-freeze-scene");
  });
  await adventure(page).click();
  await button(page, "New Game").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 20_000 });
  await expect(error).toBeHidden();
});
