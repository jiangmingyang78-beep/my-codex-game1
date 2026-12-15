import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure health shows injury below one point and the actual healed cap", async ({
  page,
}) => {
  await restore(page, { hero: { hp: 5.7 }, inventory: { bandage: 1 } });
  const health = page.getByRole("meter", { name: "Health", exact: true });
  await expect(health.locator("[data-hud-stat-label]")).toHaveText(
    "Health 5.7",
  );
  await expect(health).toHaveAttribute("aria-valuetext", "5.7 of 6");
  await expect(health).toHaveAttribute("aria-valuenow", "5.7");
  await button(page, /^Quick slot .*Bandage, quantity 1$/).click();
  await expect(health.locator("[data-hud-stat-label]")).toHaveText("Health 6");
  await expect(health).toHaveAttribute("aria-valuetext", "6 of 6");
});

test("A nearly full or almost empty Adventure health meter does not round to either limit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 365 });
  await restore(page, { hero: { hp: 5.999 } });
  const health = page.getByRole("meter", { name: "Health", exact: true });
  await expect(health.locator("[data-hud-stat-label]")).toHaveText("Health <6");
  await expect(health).toHaveAttribute("aria-valuetext", "Less than 6 of 6");
  const key = "emberwood-torch:run:v1";
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.state.hero.hp = 0.004;
    localStorage.setItem(key, JSON.stringify(saved));
  }, key);
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await button(page, "Continue Game").click();
  const label = health.locator("[data-hud-stat-label]");
  await expect(label).toHaveText("Health <0.01");
  await expect(health).toHaveAttribute("aria-valuetext", "Less than 0.01 of 6");
  const outer = await health.boundingBox();
  const text = await label.boundingBox();
  if (!outer || !text) throw new Error("Health meter labels must be visible");
  expect(text.x + text.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
});
