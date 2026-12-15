import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const container = '[aria-labelledby="season-preview-label"]';

async function startDrawProbe(page: Page) {
  await page.addInitScript((selector) => {
    const nativeFill = CanvasRenderingContext2D.prototype.fillRect;
    let draws = 0;
    Reflect.set(window, "dioramaDraws", () => draws);
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (this.canvas.closest(selector)) draws++;
      nativeFill.apply(this, args);
    };
  }, container);
  await page.goto("/");
  const canvas = page.locator(container + " canvas");
  const sample = () => page.evaluate(async () => {
    const read = Reflect.get(window, "dioramaDraws") as () => number;
    const start = read();
    for (let i = 0; i < 18; i++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return read() - start;
  });
  await canvas.scrollIntoViewIfNeeded();
  await expect.poll(sample).toBeGreaterThan(0);
  return { canvas, sample };
}

test("The title diorama does not paint while scrolled fully off screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 180 });
  const { canvas, sample } = await startDrawProbe(page);
  await canvas.evaluate((node) => {
    const scroller = node.closest(".overflow-y-auto");
    if (!scroller) throw Error("Title scroller missing");
    scroller.scrollTop = scroller.scrollHeight;
  });
  await expect.poll(async () => (await canvas.boundingBox())?.y ?? 999).toBeLessThan(-124);
  await expect.poll(sample).toBe(0);
  await canvas.scrollIntoViewIfNeeded();
  await expect.poll(sample).toBeGreaterThan(0);
});

test("The title diorama reacts to reduced-motion changes without reloading", async ({ page }) => {
  const { sample } = await startDrawProbe(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(sample).toBe(0);
  await page.getByRole("tab", { name: "Winter" }).click();
  await expect(page.getByRole("tab", { name: "Winter" })).toHaveAttribute("aria-selected", "true");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(sample).toBeGreaterThan(0);
});

test("Season tabs support arrows and Home/End without a mouse", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const preview = page.getByRole("region", { name: "Four-season preview" });
  const seasons = preview.getByRole("tablist", { name: "Seasons" });
  const spring = seasons.getByRole("tab", { name: "Spring" });
  const winter = seasons.getByRole("tab", { name: "Winter" });
  await expect(spring).toHaveAttribute("aria-controls", "season-preview-panel");
  await expect(preview.getByRole("tabpanel", { name: "Spring" }))
    .toHaveAccessibleDescription(/Morning light.*Light rain/);
  await spring.focus();
  await spring.press("ArrowLeft");
  await expect(winter).toBeFocused();
  await expect(winter).toHaveAttribute("aria-selected", "true");
  await expect(preview.getByRole("tabpanel", { name: "Winter" }))
    .toHaveAccessibleDescription(/Starlight.*Snowstorm/);
  await winter.press("Home");
  await expect(spring).toBeFocused();
  await expect(spring).toHaveAttribute("aria-selected", "true");
  await spring.press("End");
  await expect(winter).toBeFocused();
});

test("Title preview pauses by keyboard without preventing season selection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 620 });
  const { sample } = await startDrawProbe(page);
  const pause = page.getByRole("button", { name: "Pause preview" });
  const resume = page.getByRole("button", { name: "Resume preview" });
  await expect(pause).toBeInViewport();
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(resume).toBeFocused();
  await expect.poll(sample).toBe(0);

  const winter = page.getByRole("tab", { name: "Winter" });
  await winter.click();
  await expect(winter).toHaveAttribute("aria-selected", "true");
  await expect.poll(sample).toBe(0);

  // Dropping the OS pause cannot override the explicit in-page pause.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(sample).toBe(0);

  // Resume releases only the in-page pause; reduced motion still wins.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await resume.focus();
  await page.keyboard.press("Space");
  await expect(pause).toBeFocused();
  await expect(winter).toHaveAttribute("aria-selected", "true");
  await expect.poll(sample).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(sample).toBeGreaterThan(0);
  await expect(winter).toHaveAttribute("aria-selected", "true");
});
