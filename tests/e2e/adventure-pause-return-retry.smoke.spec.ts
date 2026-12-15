import { adventure, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-torch:run:v1";

test("Keyboard can retry Return to title after Adventure save is refused", async ({
  page,
}) => {
  await restore(page, { elapsed: 160 });
  await button(page, "Pause").click();
  const menu = page.getByRole("region", { name: "Pause menu" });
  const leave = button(page, "Return to title");
  const read = () => page.evaluate((key) => localStorage.getItem(key), slot);
  const before = await read();
  expect(before).not.toBeNull();
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Reflect.set(window, "blockReturnSave", true);
    Storage.prototype.setItem = function (name, value) {
      if (
        this === localStorage &&
        (name === key || name === `${key}:backup`) &&
        Reflect.get(window, "blockReturnSave")
      )
        throw new DOMException("Disposable save quota", "QuotaExceededError");
      write.call(this, name, value);
    };
  }, slot);
  await page.evaluate(
    (key) =>
      new Promise<void>((entered) => {
        void navigator.locks.request(
          key,
          () =>
            new Promise<void>((release) => {
              Reflect.set(window, "releaseReturnSave", release);
              entered();
            }),
        );
      }),
    slot,
  );
  await leave.focus();
  await page.keyboard.press("Enter");
  const waiting = button(page, "Returning to title");
  await expect(waiting).toBeFocused();
  await expect(waiting).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(waiting).toBeFocused();
  await page.evaluate(() => Reflect.get(window, "releaseReturnSave")());
  await expect(
    menu.getByText("Could not save. You are still in this run."),
  ).toBeVisible();
  expect(await read()).toBe(before);
  await expect(button(page, "Leave without saving")).toBeVisible();
  await expect(leave).toBeFocused();

  await page.evaluate(() => Reflect.set(window, "blockReturnSave", false));
  await page.keyboard.press("Space");
  await expect(menu).toBeHidden();
  await expect(adventure(page)).toBeVisible();
  expect(JSON.parse((await read())!).state.runId).toBe(
    JSON.parse(before!).state.runId,
  );
});
