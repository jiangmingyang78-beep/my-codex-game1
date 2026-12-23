import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true });

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function enterPast(page: Page) {
  await page.goto("./?launch=new_world");
  await button(page, "Repair dais · 1 wood").tap();
  await button(page, "Past").tap();
  await page.locator("[data-past-anchor]").waitFor();
  await button(page, "Move up").waitFor();
}

async function checkControls(page: Page, side: "left" | "right") {
  const overlay = page.locator("[data-adventure-touch]");
  await expect(overlay).toHaveAttribute("data-movement-side", side);
  const layout = await page.evaluate(() => {
    const groups = [
      "[data-world-menu]",
      "[data-hud-hotbar]",
      ".adventure-touch-directions",
      ".adventure-touch-actions",
    ];
    const prompt = 'button[aria-label="Take ancient canal blueprint"]';
    if (document.querySelector(prompt)) groups.push(prompt);
    const bounds = groups.map((s) => document.querySelector(s)!.getBoundingClientRect());
    const conflicts: string[] = [];
    bounds.forEach((a, i) => {
      for (let j = 0; j < i; j++) {
        const b = bounds[j];
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
          conflicts.push(groups[i] + " overlaps " + groups[j]);
      }
    });
    const buttons = document.querySelectorAll(
      "[data-world-menu] button, [data-hud-hotbar] button, [data-adventure-touch] button",
    );
    for (const item of buttons) {
      const r = item.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (r.width < 44 || r.height < 44 || !item.contains(hit))
        conflicts.push(item.getAttribute("aria-label") ?? item.textContent ?? "");
    }
    return { conflicts, side: bounds[2].left < bounds[3].left ? "left" : "right" };
  });
  expect(layout).toEqual({ conflicts: [], side });
}

test("the ink scroll action stays clear of quick slots on short screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 360 });
  await enterPast(page);
  const scroll = button(page, "Save scene as scroll");
  for (const [width, height] of [[390, 360], [480, 320], [525, 320], [320, 470], [640, 360]]) {
    await page.setViewportSize({ width, height });
    await expect(scroll).toBeVisible();
    await expect.poll(() => scroll.evaluate((item) => {
      const r = item.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) return "undersized";
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return item.contains(hit) ? null : hit?.closest("button")?.ariaLabel ?? "blocked";
    })).toBeNull();
    await checkControls(page, "left");
  }
});

for (const [width, height] of [[320, 568], [390, 844], [640, 360]]) {
  test.describe(`Past touch at ${width}×${height}`, () => {
    test.use({ viewport: { width, height } });

    test("the center of quick slot two never returns to camp", async ({ page }) => {
      await enterPast(page);
      const slot = page.getByRole("button", { name: /^Quick slot 2:/ });
      await expect(slot).toBeEnabled();
      const target = await slot.evaluateHandle((item) => {
        const r = item.getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        const tap = { x, y, blocker: item.contains(hit) ? null : hit?.textContent, clicked: false };
        item.addEventListener("click", (e) => { tap.clicked = e.isTrusted; }, { once: true });
        return tap;
      });
      const { x, y, blocker } = await target.jsonValue();
      // No locator auto-positioning: exercise the point that used to activate Return.
      await page.touchscreen.tap(x, y);
      expect(blocker).toBeNull();
      await expect.poll(() => target.evaluate((tap) => tap.clicked)).toBe(true);
      await expect(page.locator("[data-past-anchor]")).toBeVisible();
      await checkControls(page, "left");
    });

    test("mirrored controls reach the cellar and clear the collected hint", async ({
      page, browserName,
    }) => {
      test.skip(browserName !== "chromium", "Holding directions requires Chromium CDP");
      await enterPast(page);
      await button(page, "Pause").tap();
      const menu = page.getByRole("region", { name: "Pause menu" });
      await menu.locator("summary").filter({ hasText: "Controls" }).tap();
      await menu.getByLabel("Movement side").selectOption("right");
      await button(page, "Resume").tap();
      await checkControls(page, "right");

      const client = await page.context().newCDPSession(page);
      const hint = page.locator("[data-past-anchor]");
      for (const [name, arrow] of [["Move up", "↑"], ["Move left", "←"]]) {
        await expect(hint).toContainText(arrow);
        const r = (await button(page, name).boundingBox())!;
        await client.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ id: 1, x: r.x + r.width / 2, y: r.y + r.height / 2 }],
        });
        try {
          await page.waitForFunction((arrow) => {
            const text = document.querySelector("[data-past-anchor]")?.textContent;
            return text && !text.includes(arrow);
          }, arrow);
        } finally {
          await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }
      }
      const take = button(page, "Take ancient canal blueprint");
      await take.waitFor();
      await checkControls(page, "right");
      await take.tap();
      await expect(hint).toContainText("Blueprint collected");
      await checkControls(page, "right");
      await button(page, "Return to present").tap();
      await page.locator("[data-receipt]").filter({ hasText: "Ancient canal plans" }).waitFor();
    });
  });
}
