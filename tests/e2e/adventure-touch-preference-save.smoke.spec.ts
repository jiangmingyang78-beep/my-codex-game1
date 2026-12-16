import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:touch-controls:v1";
test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test("Temporary touch settings can be saved again without changing them", async ({
  page,
}) => {
  const start = async () => {
    await launchAdventure(page);
    await page.locator('[data-ocid="title.eternal_button"]').tap();
    await button(page, "Start fighting").tap();
  };
  const pauseControls = async () => {
    await button(page, "Pause").tap();
    await page.getByText("Controls", { exact: true }).tap();
  };
  const block = (value: boolean) =>
    page.evaluate(
      (blocked) => Reflect.set(window, "touchWriteBlocked", blocked),
      value,
    );
  const stored = () => page.evaluate((slot) => localStorage.getItem(slot), key);
  await page.goto("/");
  await start();
  await page.evaluate((slot) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (
        this === localStorage &&
        name === slot &&
        Reflect.get(window, "touchWriteBlocked")
      )
        throw new DOMException(
          "Disposable touch setting quota",
          "QuotaExceededError",
        );
      write.call(this, name, value);
    };
  }, key);
  await block(true);
  await pauseControls();
  await page.getByLabel("Movement side").selectOption("right");
  const warning = page.getByText(
    "Touch settings apply in this tab but haven't been saved.",
    { exact: true },
  );
  await expect(warning).toBeVisible({ timeout: 1800 });
  expect(await stored()).toBeNull();
  await button(page, "Resume").tap();
  await expect(page.locator("[data-adventure-touch]")).toHaveAttribute(
    "data-movement-side",
    "right",
  );
  await pauseControls();
  await expect(warning).toBeVisible();
  const retry = button(page, "Retry saving touch settings");
  expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await retry.tap();
  await expect(warning).toBeVisible();
  expect(await stored()).toBeNull();

  await block(false);
  await retry.tap();
  await expect(
    page.getByText("Touch settings saved.", { exact: true }),
  ).toBeVisible();
  await expect(retry).toBeHidden();
  await expect(page.getByLabel("Movement side")).toBeFocused();
  expect(JSON.parse((await stored())!)).toEqual({
    mode: "auto",
    movementSide: "right",
  });
  await page.reload();
  await start();
  await expect(page.locator("[data-adventure-touch]")).toHaveAttribute(
    "data-movement-side",
    "right",
  );
});
