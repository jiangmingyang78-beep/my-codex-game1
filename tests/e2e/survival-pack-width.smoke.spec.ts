import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true });

function stock(page: Page) {
  return page.evaluate(() => {
    const prefix = "emberwood:v6:release:" + localStorage.getItem("emberwood:v6:recent");
    const manifest = JSON.parse(localStorage.getItem(prefix + ":manifest")!).data;
    const key = prefix + ":survival:" + manifest.shards.survival.slot;
    return JSON.parse(localStorage.getItem(key)!).survival.stock;
  });
}

for (const [width, height] of [[320, 568], [360, 740], [390, 844], [640, 360], [844, 390]]) {
  test(`touch previews stay inside the recipe list at ${width}px`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Touch scrolling uses the Chromium input protocol");
    await page.setViewportSize({ width, height });
    await page.goto("./?launch=new_world");
    await page.locator("#openPack").tap();
    const list = page.locator("#recipeList");
    await list.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const before = await stock(page);
    const fits = () => list.evaluate((node) =>
      node.scrollLeft === 0 && node.scrollWidth <= node.clientWidth &&
      Array.from(node.querySelectorAll("li, button")).every((el) => el.scrollWidth <= el.clientWidth));
    expect(await fits()).toBe(true);
    const client = await page.context().newCDPSession(page);
    const previews = list.locator(".recipe-inspect");
    for (const end of ["first", "last"]) {
      const preview = end === "first" ? previews.first() : previews.last();
      if (end === "last") {
        const r = (await list.boundingBox())!;
        const x = r.x + r.width / 2;
        const maxSwipes = await list.evaluate((el) => 2 * Math.ceil(el.scrollHeight / el.clientHeight));
        for (let i = 0; i < maxSwipes; i++) {
          if (await list.evaluate((el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1)) break;
          const swipe = (type: "touchStart" | "touchMove", y: number) =>
            client.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x, y }] });
          await swipe("touchStart", r.y + r.height - 12);
          await swipe("touchMove", r.y + r.height / 2);
          await swipe("touchMove", r.y + 12);
          await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }
      }
      await expect(preview).toBeInViewport({ ratio: 1 });
      const point = await preview.evaluate((button) => {
        const r = button.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
      });
      expect(point.hit).toBe(true);
      await page.touchscreen.tap(point.x, point.y);
      await expect(page.locator("#packStatus")).toContainText(end === "first" ? "Coal" : "Reed Stalk");
      await expect(page.locator("#craftSlots li").first()).toBeVisible();
      expect(await fits()).toBe(true);
    }
    // Stress wrapping without changing the recipe or its commands.
    await list.locator("b").last().evaluate((el) => {
      el.textContent = "LongIngredientNameWithoutSpaces 配方材料和批量制作数量".repeat(3);
    });
    expect(await fits()).toBe(true);
    await page.locator("#closePack").tap();
    await expect(page.locator("#openPack")).toBeFocused();
    await page.locator("#saveFarm").tap();
    await expect(page.locator("#message")).toContainText("World saved");
    expect(await stock(page)).toEqual(before);
    await page.locator("#pause").tap();
    await expect(page.locator("#overlay")).toBeVisible();
  });
}
