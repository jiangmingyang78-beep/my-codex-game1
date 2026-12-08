import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Flare explains the empty torch and works after a normal refill", async ({
  page,
}) => {
  test.setTimeout(100_000);
  await page.addInitScript(() => {
    const lines = new Set<string>();
    Reflect.set(window, "flareFeedbackLines", lines);
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (/refill the torch before flaring/i.test(args[0])) lines.add(args[0]);
      return draw.apply(this, args);
    };
  });
  await restore(page, {
    camp: 1,
    elapsed: 30,
    weather: "clear",
    inventory: { resin_torch: 1 },
    hero: { x: 472, y: 408, light: 0, hp: 6, facingX: 1, facingY: 0 },
  });
  const torch = page
    .locator("[data-hud-stat-label]")
    .filter({ hasText: /^Torch \d+/ });
  await expect(torch).toHaveText("Torch 0", { timeout: 18_000 });
  const meter = page.getByRole("meter", { name: "Torch", exact: true });
  await expect(meter).toHaveAttribute("aria-valuemin", "0");
  await expect(meter).toHaveAttribute("aria-valuemax", "100");
  await expect(meter).toHaveAttribute("aria-valuenow", "0");
  await expect(meter).toHaveAttribute("aria-valuetext", "0 of 100");
  await page.keyboard.press("f");
  const lines = () =>
    page.evaluate(() =>
      [...Reflect.get(window, "flareFeedbackLines")].join(" "),
    );
  await expect
    .poll(lines, { timeout: 12_000 })
    .toContain("Refill the torch before flaring.");
  await expect(torch).toHaveText("Torch 0");

  await button(page, "Quick slot 7: Resin Torch, quantity 1").click();
  await expect(torch).toHaveText("Torch 45");
  await expect
    .poll(async () => Number(await meter.getAttribute("aria-valuenow")))
    .toBeCloseTo(45, 8);
  await expect(meter).toHaveAttribute("aria-valuetext", "45 of 100");
  await page.keyboard.press("f");
  await expect(torch).toHaveText("Torch 30", { timeout: 15_000 });
  await expect
    .poll(async () => Number(await meter.getAttribute("aria-valuenow")))
    .toBeCloseTo(30, 8);
  await expect(meter).toHaveAttribute("aria-valuetext", "30 of 100");
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const savedTorches = () =>
    page.evaluate(() => {
      const { state } = JSON.parse(
        localStorage.getItem("emberwood-torch:run:v1")!,
      );
      return state.inventory.resin_torch ?? 0;
    });
  await expect.poll(savedTorches).toBe(0);
});
