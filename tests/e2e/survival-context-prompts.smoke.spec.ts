import { expect, test } from "./browser-fixture";

test("Inactive context prompts do not rewrite their hidden attributes each frame", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await expect(page.locator("#openPack")).toBeVisible();
  const samples = await page.evaluate(async () => {
    const elements = ["#visitorOffer", "#iceFishingAction"].map((selector) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element || !element.hidden) throw new Error("Expected hidden context prompt");
      return element;
    });
    const counts = [0, 0];
    const observer = new MutationObserver((records) => {
      for (const { target } of records) counts[elements.indexOf(target as HTMLElement)]++;
    });
    for (const element of elements) {
      observer.observe(element, { attributes: true, attributeFilter: ["hidden"] });
    }
    let frames = 0;
    await new Promise<void>((resolve) => {
      function frame() {
        frames++;
        if (frames < 45) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    observer.disconnect();
    return { counts, frames, hidden: elements.map((element) => element.hidden) };
  });
  expect(samples).toEqual({ counts: [0, 0], frames: 45, hidden: [true, true] });
});
