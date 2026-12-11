import { expect, test } from "./browser-fixture";

test("The keyboard explains a flooded shore crossing; the same step works at low water", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const onBank = async (day: number) => {
    await page.evaluate(
      ({ key, day }) => {
        const state = JSON.parse(localStorage.getItem(key)!);
        Object.assign(state, {
          day,
          minute: 480,
          player: { x: 32, y: 5 },
          night: null,
          last: "At the north bank.",
        });
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key, day },
    );
    await page.reload();
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  };

  const log = page.locator(".forest-log");
  await onBank(2);
  await page.keyboard.press("ArrowRight");
  await expect(log).toHaveText(
    "Water covers the stepping stones. Cross at low water.",
  );
  await expect(page.getByText(/Day 2 · 08:00/)).toBeVisible();

  await onBank(3);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(/Day 3 · 08:05/)).toBeVisible();
  await expect(log).toHaveText("At the north bank.");
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!).player,
        key,
      ),
    )
    .toEqual({ x: 33, y: 5 });
});
