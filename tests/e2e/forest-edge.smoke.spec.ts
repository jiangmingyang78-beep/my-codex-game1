import { expect, test } from "./browser-fixture";
import type { Page } from "@playwright/test";

const old = "emberwood:forest-edge:v1";
const ready = async (page: Page) => {
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({ timeout: 35_000 });
};
const valley = async (page: Page) => {
  await page.goto("./forest-edge.html?size=80");
  await ready(page);
};
test.setTimeout(90_000);

test("Title launches Tidal and preserves earlier saves and world isolation", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(k => localStorage.setItem(k, "{older bytes"), old);
  await page.getByRole("link", { name: "Explore · Tidal" }).click();
  await ready(page);
  await expect(page.locator("#clock")).toContainText("Spring");
  const pixels = await page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    return new Set(new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer)).size;
  });
  expect(pixels).toBeGreaterThan(100);
  await page.locator("#eagle").click();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(550);
  await page.keyboard.up("ArrowRight");
  const position = await page.locator("#track").innerText();
  await page.waitForTimeout(500);
  await expect(page.locator("#track")).toHaveText(position);
  await page.locator("#pause").click();
  await page.locator("#options").click();
  await expect(page.locator("#backup")).toBeVisible();
  await page.locator("#save").click();
  await expect(page.locator("#result")).toContainText("Saved", { timeout: 15_000 });
  await page.reload();
  await ready(page);
  await expect(page.locator("#pause")).toHaveText("Resume");
  await expect(page.locator("#track")).toHaveText(position);
  expect(await page.evaluate(k => localStorage.getItem(k), old)).toBe("{older bytes");
  expect(await page.evaluate(() => localStorage.getItem("emberwood:v6:recent"))).toBeNull();
});

test("Two tabs cannot overwrite a newer valley", async ({ page, context }) => {
  const other = await context.newPage();
  await valley(page);
  await valley(other);
  for (const p of [page, other]) {
    await p.locator("#pause").click();
    await p.locator("#options").click();
    await p.locator("#save").click();
    await expect(p.locator("#result")).toContainText(p === page ? "Saved" : "Another tab");
  }
  await other.close();
  await page.reload();
  await ready(page);
  await expect(page.locator("#pause")).toHaveText("Resume");
});

test("Tidal plays without IndexedDB and never overwrites old progress", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined }));
  await valley(page);
  await expect(page.locator("#note")).toContainText("temporary");
  await page.locator("#options").click();
  await page.locator("#save").click();
  await expect(page.locator("#result")).toContainText("temporary");
});

test.describe("Field controls", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 640 } });
  test("Touch moves the eagle, inspects ground and follows real wildlife", async ({ page }) => {
    await valley(page);
    const tap = (id: string) => page.locator("#" + id).tap();
    await tap("eagle");
    await tap("auto");
    const start = await page.locator("#track").innerText();
    await page.touchscreen.tap(225, 328);
    await expect(page.locator("#track")).not.toHaveText(start);
    await tap("lens");
    await tap("inspect");
    await page.touchscreen.tap(180, 320);
    await expect(page.locator("#note")).toContainText("Depth");
    await tap("rain");
    await page.touchscreen.tap(180, 320);
    await expect(page.locator("#note")).toContainText("Rain released");
    await tap("watch");
    await expect(page.locator("#track")).toContainText("Tracking");
    await tap("deer");
    await expect(page.locator("#track")).toContainText("DEER");
  });
});

for (const phase of ["startup", "runtime"]) {
  test(`A ${phase} display failure stops the valley without publishing a save`, async ({ page }) => {
    await page.addInitScript((stage) => {
      // Simulate the worker boundary even on CI machines with software graphics.
      Object.defineProperty(window, "OffscreenCanvas", { value: class {
        getContext() {
          return { getParameter: () => "test adapter", getExtension: () => null };
        }
      } });
      Object.defineProperty(window, "Worker", { value: class {
        onerror?: () => void;
        onmessage?: (event: MessageEvent) => void;
        constructor() {
          window.addEventListener("fail-display", () => this.onerror?.());
        }
        terminate() {}
        postMessage(data: { canvas?: unknown; array?: unknown }) {
          if (data.canvas && stage === "startup") queueMicrotask(() => this.onerror?.());
          if (data.array && stage === "runtime") {
            queueMicrotask(() => this.onmessage?.(new MessageEvent("message", { data: { ready: true } })));
          }
        }
      } });
    }, phase);
    await page.goto("./forest-edge.html?size=80&lab=worker");
    if (phase === "runtime") {
      await ready(page);
      await page.evaluate(() => window.dispatchEvent(new Event("fail-display")));
    }
    const retry = page.getByRole("link", { name: "Reopen with standard graphics" });
    await expect(retry).toBeVisible({ timeout: 35000 });
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.keyboard.press("ArrowRight");
    const entries = await page.evaluate(() => new Promise<number>((resolve, reject) => {
      const open = indexedDB.open("emberwood:tidal:2.4");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const count = open.result.transaction("valleys").objectStore("valleys").count();
        count.onsuccess = () => { resolve(count.result); open.result.close(); };
        count.onerror = () => reject(count.error);
      };
    }));
    expect(entries).toBe(0);
    await retry.click();
    await ready(page);
    expect(new URL(page.url()).searchParams.has("lab")).toBe(false);
  });
}

test("Alder tracks wildlife and restores a separate square valley", async ({ page }) => {
  await page.goto("./forest-edge.html?size=448&seed=6047&density=55&lab=worker");
  await ready(page);
  await page.locator("#watch").click();
  await expect(page.locator("#track")).toContainText("Tracking");
  await page.locator("#pause").click();
  const clock = await page.locator("#clock").innerText();
  await page.locator("#options").click();
  await page.locator("#save").click();
  await expect(page.locator("#result")).toContainText("Saved", { timeout: 15000 });
  const keys = await page.evaluate(() => new Promise<IDBValidKey[]>((resolve, reject) => {
    const open = indexedDB.open("emberwood:tidal:2.4");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const read = open.result.transaction("valleys").objectStore("valleys").getAllKeys();
      read.onsuccess = () => { resolve(read.result); open.result.close(); };
      read.onerror = () => reject(read.error);
    };
  }));
  const key = "6047-448-square448-alder-v1-55";
  expect(keys).toContain(key);
  expect(keys).toContainEqual([key, "revision"]);
  expect(keys).not.toContain("6047-448");
  await page.goto("./forest-edge.html?size=448&density=55");
  await ready(page);
  await expect(page.locator("#pause")).toHaveText("Resume");
  await expect(page.locator("#clock")).toHaveText(clock);
});
