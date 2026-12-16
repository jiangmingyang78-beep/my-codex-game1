import { launchAdventure } from "./launch";
import type { Locator } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const showcase = "Texture and Lighting Showcase";

function sample(canvas: Locator, x: number, y: number) {
  return canvas.evaluate((element: HTMLCanvasElement, point) => {
    const { data } = element.getContext("2d")!.getImageData(point.x, point.y, 8, 8);
    let brightness = 0;
    for (let i = 0; i < data.length; i += 4) {
      brightness += data[i] + data[i + 1] + data[i + 2];
    }
    return brightness / (8 * 8);
  }, { x, y });
}

test("Audits texture pairs and previews the available lighting mode", async ({ page, browserName }) => {
  await page.goto("/survival.html?atlas=1");
  const dialog = page.getByRole("dialog", { name: showcase });
  await expect(dialog).toBeVisible();
  const status = dialog.getByRole("status");
  const mode = dialog.getByRole("combobox", { name: "Display mode" });
  const canvas = dialog.locator("canvas");
  const diffuse = await sample(canvas, 44, 29);
  await mode.selectOption({ label: "Normals" });
  const normals = await sample(canvas, 44, 29);
  await mode.selectOption({ label: "Point light" });
  if (browserName === "firefox") {
    await expect(status).toContainText("WebGL unavailable · diffuse fallback");
    await expect.poll(() => sample(canvas, 44, 29)).toBe(diffuse);
  } else {
    await expect(status).toContainText("Phaser Light2D");
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.91, box.y + box.height * 0.7);
    await expect.poll(() => sample(canvas, 44, 29)).not.toBe(normals);
    const far = await sample(canvas, 44, 29);
    await page.mouse.move(box.x + box.width * 0.08, box.y + box.height * 0.1);
    await expect.poll(() => sample(canvas, 44, 29)).toBeGreaterThan(far + 10);
  }

  await dialog.getByRole("button", { name: "Terrain variant 1/4" }).click();
  await expect(dialog.getByRole("combobox", { name: "Asset category" })).toHaveValue("Terrain");
  await dialog.getByRole("button", { name: "Next page" }).click();
  await expect(status).toHaveText(/^2\/\d+/);
  await dialog.getByRole("button", { name: "Day cycle ×60" }).click();
  await dialog.getByRole("button", { name: "Sanity 100/59/29/14" }).click();
  await expect(status).toContainText("Sanity 59 · 60×");

  await dialog.getByRole("button", { name: "Check all" }).click();
  await expect(status).toHaveText(/First-frame diffuse and normal pairs (\d+)\/\1, missing 0/, { timeout: 30_000 });
  await page.keyboard.press("F9");
  await expect(dialog).toHaveCount(0);
  await page.keyboard.press("F9");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("status")).not.toContainText("Sanity 59");
});

test("Survival renders its world through Light2D and keeps drawing after context loss", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "The context-loss probe uses Chromium's tracked WebGL canvas");
  await page.goto("/survival.html");
  const world = page.locator("#game");
  await expect(world).toHaveAttribute("data-lighting", "Light2D");
  await expect.poll(() => sample(world, 180, 98)).toBeGreaterThan(25);
  await page.locator('[data-test-webgl="ready"]').evaluate((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext("webgl")?.getExtension("WEBGL_lose_context");
    if (!extension) throw new Error("WEBGL_lose_context could not be loaded");
    extension.loseContext();
  });
  await expect(world).toHaveAttribute("data-lighting", "lightGrid");
  await expect.poll(() => sample(world, 180, 98)).toBeGreaterThan(25);
  await page.locator("#saveFarm").click();
  await expect(page.locator("#message")).toContainText("saved");
});

test("Forced Canvas still runs Survival, saves, and opens the showcase", async ({ page }) => {
  await page.goto("/survival.html?renderer=canvas");
  const world = page.locator("#game");
  await expect(world).toHaveAttribute("data-lighting", "lightGrid");
  await expect.poll(() => sample(world, 180, 98)).toBeGreaterThan(25);
  await page.locator("#saveFarm").click();
  await expect(page.locator("#message")).toContainText("saved");
  await page.reload();
  await expect(world).toHaveAttribute("data-lighting", "lightGrid");
  await page.keyboard.press("F9");
  const dialog = page.getByRole("dialog", { name: showcase });
  await dialog.getByRole("combobox", { name: "Display mode" }).selectOption({ label: "Point light" });
  await expect(dialog.getByRole("status")).toContainText("diffuse fallback");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("Adventure opens the showcase after the scene starts", async ({ page }) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.new_game_button"]').click();
  await expect(page.getByText(/Objective:/).first()).toBeVisible();
  await page.keyboard.press("F9");
  const dialog = page.getByRole("dialog", { name: showcase });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
});
