import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

async function controls(page: Page) {
  await page.goto("./?launch=new_world");
  const pause = page.locator("#pause");
  await expect(pause).toBeEnabled();
  const client = await page.context().newCDPSession(page);
  async function point(selector: string, id: number) {
    const box = (await page.locator(selector).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
  }
  const move = await point('[data-key="arrowright"]', 1);
  const stop = await point("#pause", 2);
  const touch = (
    type: "touchStart" | "touchEnd" | "touchMove" | "touchCancel",
    ...touchPoints: typeof move[]
  ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  const coords = page.locator("#mapCoordinates");
  await expect(coords).toHaveText(/-?\d+, -?\d+/);
  return { move, stop, touch, pause, coords };
}

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "Multi-touch uses Chromium CDP");
});

for (const first of ["pause", "direction"]) {
  test(`hold right and pause exactly once, releasing ${first} first`, async ({ page }) => {
    const { move, stop, touch, pause, coords } = await controls(page);
    const start = await coords.innerText();
    await touch("touchStart", move);
    await expect(coords).not.toHaveText(start);
    // Chromium normally omits click for a secondary touch. Simulate a
    // browser that also dispatches one, keeping the original pointer ID.
    if (first === "direction") {
      await pause.evaluate((node) => node.addEventListener("pointerup", (event) => {
        node.dispatchEvent(new PointerEvent("click", {
          pointerId: (event as PointerEvent).pointerId, pointerType: "touch", detail: 1,
        }));
      }, { once: true }));
    }
    await touch("touchStart", move, stop);
    await touch("touchEnd", first === "pause" ? stop : move);
    await expect(pause).toHaveText(first === "pause" ? "Resume" : "Pause");
    await touch("touchEnd");
    await expect(page.locator("#overlay")).toBeVisible();
    await expect(pause).toHaveText("Resume");
    await pause.tap();
    await expect(page.locator("#overlay")).toBeHidden();
    const resting = await coords.innerText();
    // Observe an interval long enough for a held direction to cross a tile.
    await page.waitForTimeout(550);
    expect(await coords.innerText()).toBe(resting);
    await touch("touchStart", move);
    await expect(coords).not.toHaveText(resting);
    await touch("touchEnd");
  });
}

test("cancel, drag out and lost capture never pause, blur pauses only once", async ({ page }) => {
  const { move, stop, touch, pause } = await controls(page);
  for (const end of ["cancel", "drag", "lost", "blur"]) {
    if (end === "lost") {
      await pause.evaluate((el) => el.addEventListener("gotpointercapture", (e) => {
        el.releasePointerCapture((e as PointerEvent).pointerId);
      }, { once: true }));
    }
    await touch("touchStart", move);
    await touch("touchStart", move, stop);
    if (end === "cancel") {
      await touch("touchCancel");
    } else {
      if (end === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await touch("touchMove", move, { ...stop, y: stop.y + (end === "drag" ? 64 : 3) });
      await touch("touchMove", move, stop);
      await touch("touchEnd");
    }
    await expect(pause).toHaveText(end === "blur" ? "Resume" : "Pause");
  }
  await pause.tap();
  await expect(pause).toHaveText("Pause");
  await pause.click();
  await expect(pause).toHaveText("Resume");
  await page.keyboard.press("Escape");
  await expect(pause).toHaveText("Pause");
});
