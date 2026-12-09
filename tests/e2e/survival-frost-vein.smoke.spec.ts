import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Tool = "basic" | "copper" | "vajra";

async function restoreAtVein(page: Page, tool: Tool) {
  const survival = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await survival.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  const save = page.locator("#saveFarm");
  await save.click();
  await page.goto("/");
  const key = await page.evaluate((tool) => {
    const entry = Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-42"),
    );
    if (!entry) throw new Error("Missing seed 42 save");
    const data = JSON.parse(localStorage.getItem(entry)!);
    const { stock, quickbar } = data.survival;
    Object.assign(data.hero, { x: -27 * 16 + 8, y: 6 * 16 + 28 });
    stock["gongju-0007"] = tool === "copper" ? 1 : 0;
    stock["gongju-0008"] = tool === "vajra" ? 1 : 0;
    if (tool === "vajra") quickbar[1] = "gongju-0008";
    localStorage.setItem(entry, JSON.stringify(data));
    return entry;
  }, tool);
  await survival.click();
  await expect(page.locator("#mapCoordinates")).toHaveText("-27, 7");
  const read = () =>
    page.evaluate((id) => JSON.parse(localStorage.getItem(id)!), key);
  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Missing game canvas");
  const point = {
    x: box.x + box.width / 2,
    y: box.y + ((112 - 20) * box.height) / 224,
  };
  return { point, save, read, message: page.locator("#message") };
}

for (const tool of ["basic", "copper", "vajra"] as const) {
  test(`Frost Crystal Vein gives the existing harvest result with ${tool}`, async ({
    page,
  }) => {
    const vein = await restoreAtVein(page, tool);
    if (tool === "vajra") {
      await page.keyboard.press("2");
      await expect(
        page.locator('#quickSlots [data-quick-slot="1"]'),
      ).toHaveAttribute("aria-pressed", "true");
    }
    const details = page.getByRole("complementary", { name: "World details" });
    await page.mouse.move(vein.point.x, vein.point.y);
    await page.keyboard.press("F1");
    await expect(
      details.getByRole("heading", { name: "Frost Crystal Vein" }),
    ).toBeVisible();
    const required = details.locator('dt:text-is("Tool required") + dd');
    const strikes = details.locator('dt:text-is("Strikes to harvest") + dd');
    const stronger = "Carry a Copper Pickaxe or hold a Vajra Rod.";
    if (tool === "basic") await expect(required).toHaveText(stronger);
    else await expect(strikes).toHaveText("1");
    if (tool === "vajra") {
      await page.keyboard.press("1");
      await expect(required).toHaveText(stronger);
      await page.keyboard.press("2");
      await expect(strikes).toHaveText("1");
    }
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
    const prior = await vein.read();
    await page.mouse.move(vein.point.x, vein.point.y);
    await page.mouse.down();
    try {
      await expect(vein.message).toHaveText(
        tool === "basic"
          ? "Frost Crystal Vein: carry a Copper Pickaxe or hold a Vajra Rod."
          : "Stone ×2, Raw Frost Crystal ×1 dropped nearby. Move closer to pick it up.",
      );
    } finally {
      await page.mouse.up();
    }
    await vein.save.click();
    const after = await vein.read();
    if (tool === "basic") {
      expect(after.survival.stock).toEqual(prior.survival.stock);
      expect(after.worldGrid.layers.terrain).toEqual(
        prior.worldGrid.layers.terrain,
      );
      expect(after.survival.groundItems).toEqual(prior.survival.groundItems);
    } else {
      expect(after.worldGrid.layers.terrain).not.toEqual(
        prior.worldGrid.layers.terrain,
      );
      const pile = after.survival.groundItems["-27,6"]?.items ?? {};
      for (const [item, count] of [
        ["cailiao-0002", 2],
        ["cailiao-0012", 1],
      ] as const) {
        const collected =
          after.survival.stock[item] - prior.survival.stock[item];
        expect(collected + (pile[item] ?? 0)).toBe(count);
      }
      for (const item of ["gongju-0007", "gongju-0008"]) {
        expect(after.survival.stock[item]).toBe(prior.survival.stock[item]);
      }
    }
  });
}
