import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function visit(page: Page) {
  await page.goto("./?launch=new_world");
  await button(page, "Repair dais · 1 wood").click();
  await button(page, "Future · Deer").click();
  await button(page, "Return to present").waitFor();
}

function observations(page: Page) {
  return page.evaluate(() => {
    const prefix = "emberwood:v6:release:" + localStorage.getItem("emberwood:v6:recent");
    const data = JSON.parse(localStorage.getItem(prefix + ":manifest")!).data;
    return data.events.filter((e: { kind: string }) => e.kind === "future.observe");
  });
}

for (const [width, height] of [[640, 360], [320, 568], [390, 844]]) {
  test.describe(`Deer reading at ${width}×${height}`, () => {
    test.use({ hasTouch: true, viewport: { width, height } });

    test("the return bar stays clear of every line of help and observation", async ({ page }) => {
      await page.goto("./?launch=new_world");
      const tap = (name: string) => button(page, name).tap();
      await tap("Repair dais · 1 wood");
      await tap("Future · Deer");
      await tap("Run");
      await tap("East bank");
      await expect(page.getByText("Position 31, 10")).toBeVisible();
      await expect(page.getByText(/At the bank/)).toBeVisible();
      expect(await observations(page)).toHaveLength(0);
      await tap("Observe");
      await expect(page.getByText(/old canal is dry/)).toBeVisible();
      await expect(page.getByText(/western meadow/)).toBeVisible();
      const paragraphs = page.locator(".forest-help, aside p[aria-live]");
      await expect(paragraphs).toHaveCount(4);
      for (const paragraph of await paragraphs.all()) {
        const layout = await paragraph.evaluate((node) => {
          node.scrollIntoView({ block: "center" });
          const root = document.querySelector("#root")!.getBoundingClientRect();
          const nav = document.querySelector("[data-world-menu]")!;
          const back = nav.querySelector("button")!;
          const r = back.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(node);
          const lines = Array.from(range.getClientRects());
          return {
            clear: root.bottom <= nav.getBoundingClientRect().top + 1,
            readable: lines.length > 0 && lines.every((line) =>
              line.top >= 0 && line.bottom <= root.bottom + 1 &&
              line.left >= 0 && line.right <= innerWidth + 1),
            reachable: r.height >= 44 && r.bottom <= innerHeight &&
              back.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
          };
        });
        expect(layout).toEqual({ clear: true, readable: true, reachable: true });
      }
      await expect.poll(() => observations(page)).toHaveLength(1);
      await tap("Return to present");
      await page.locator("[data-receipt]").waitFor();
      await expect(page.locator("[data-receipt]")).toContainText("Future");
      expect(await observations(page)).toHaveLength(1);
    });
  });
}

test("desktop deer keeps the fixed return control", async ({ page }) => {
  await visit(page);
  await expect(page.locator("[data-world-menu]")).toHaveCSS("position", "fixed");
  await expect(page.locator("#root")).toHaveCSS("overflow-y", "visible");
});

test("standalone Forest Edge retains its page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("./forest-edge.html");
  await expect(page.locator(".forest-map canvas")).toBeVisible();
  await expect(page.locator("#root")).toHaveCSS("overflow-y", "visible");
  await expect(page.locator("[data-world-menu]")).toHaveCount(0);
});

test.describe("touch deer checkpoint failure", () => {
  test.use({ hasTouch: true, viewport: { width: 640, height: 360 } });

  test("the recovery menu still covers the frozen visit", async ({ page }) => {
    await visit(page);
    await button(page, "Run").tap();
    await button(page, "East bank").tap();
    await expect(page.getByText("Position 31, 10")).toBeVisible();
    await page.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.endsWith(":manifest") && value.includes("future.observe")) throw new DOMException("Test quota", "QuotaExceededError");
        return write.call(this, key, value);
      };
    });
    await button(page, "Observe").tap();
    await button(page, "Return to last checkpoint").waitFor();
    const panel = page.locator("[data-world-menu]");
    await expect(panel).toHaveCSS("position", "fixed");
    for (const [width, height] of [[640, 360], [320, 568], [640, 200]]) {
      await page.setViewportSize({ width, height });
      expect(await panel.boundingBox()).toEqual({ x: 0, y: 0, width, height });
      const firstLine = await panel.evaluate((node) => {
        node.scrollTop = 0;
        const text = document.createRange();
        text.selectNodeContents(node.firstChild!);
        return text.getBoundingClientRect().top;
      });
      expect(firstLine).toBeGreaterThanOrEqual(0);
    }
    expect(await observations(page)).toHaveLength(0);
    await button(page, "Return to last checkpoint").tap();
    await button(page, "Return to present").waitFor();
    expect(await observations(page)).toHaveLength(0);
  });
});
