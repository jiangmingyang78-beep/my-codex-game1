import { launchAdventure } from "./launch";
import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test";

const runKey = "emberwood-torch:run:v1";
const backupKey = runKey + ":backup";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function openProfile(profile: string, backend: "file" | "cache") {
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    reducedMotion: "reduce",
  });
  await context.addInitScript((backend) => {
    Object.defineProperty(globalThis, "indexedDB", { value: undefined });
    if (backend === "file") {
      Object.defineProperty(globalThis, "caches", { value: undefined });
    } else {
      Object.defineProperty(navigator.storage, "getDirectory", { value: undefined });
    }
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
      apply(target, canvas, args) {
        return /webgl/.test(args[0]) ? null : Reflect.apply(target, canvas, args);
      },
    });
  }, backend);
  return context;
}

function slots(page: Page) {
  return page.evaluate(([primary, backup]) => ({
    primary: localStorage.getItem(primary),
    backup: localStorage.getItem(backup),
  }), [runKey, backupKey]);
}

async function openAdventure(context: BrowserContext, url: string) {
  const page = context.pages()[0] ?? await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await launchAdventure(page);
  return page;
}

async function pauseAdventure(page: Page) {
  await button(page, "Pause").click();
  await expect(button(page, "Save progress")).toBeVisible();
}

async function saveProgress(page: Page) {
  const before = await slots(page);
  const savedAt = before.primary ? JSON.parse(before.primary).savedAt : -1;
  await button(page, "Save progress").click();
  await expect.poll(async () => {
    const { primary } = await slots(page);
    return primary ? JSON.parse(primary).savedAt : -1;
  }).toBeGreaterThan(savedAt);
}

function revisionRecord(page: Page, backend: "file" | "cache") {
  return page.evaluate(async ({ backend, key }) => {
    if (backend === "file") {
      const directory = await navigator.storage.getDirectory();
      const handle = await directory.getFileHandle(`emberwood-save-${encodeURIComponent(key)}.json`);
      const text = await (await handle.getFile()).text();
      return JSON.parse(text);
    }
    const cache = await caches.open("emberwood-adventure-revisions");
    const response = await cache.match(new URL(`/__emberwood/save-revisions/${encodeURIComponent(key)}`, location.origin));
    return response?.json();
  }, { backend, key: runKey });
}

async function pauseAtSlotWrite(context: BrowserContext, page: Page, slot: string) {
  const session = await context.newCDPSession(page);
  await session.send("Debugger.enable");
  await page.evaluate((slot) => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === slot) debugger;
      setItem.call(this, key, value);
    };
  }, slot);
  return session;
}

for (const { backend, boundary, action } of [
  { backend: "file", boundary: backupKey, action: "Save progress" },
  { backend: "cache", boundary: runKey, action: "Replace Save" },
] as const) {
  test(`Restores Adventure after a browser crash at a ${backend} slot write`, async ({ baseURL, browserName }, info) => {
    test.skip(browserName !== "chromium", "A real browser-process crash uses Chromium CDP");
    test.setTimeout(90_000);
    const profile = info.outputPath("profile");
    let context = await openProfile(profile, backend);
    try {
      let page = await openAdventure(context, baseURL!);
      await button(page, "New Game").click();
      await pauseAdventure(page);
      await saveProgress(page);
      await button(page, "Return to title").click();
      await expect(page.locator('[data-ocid="title.adventure_button"]')).toBeVisible();
      const original = await slots(page);
      expect(original.backup).not.toBeNull();
      await context.close();

      context = await openProfile(profile, backend);
      page = await openAdventure(context, baseURL!);
      expect(await slots(page)).toEqual(original);
      if (action === "Save progress") {
        await button(page, "New Game").click();
        await button(page, "Start new run").click();
        await pauseAdventure(page);
      } else {
        const imported = JSON.parse(original.primary!);
        imported.state.elapsedSec = 82;
        const [chooser] = await Promise.all([
          page.waitForEvent("filechooser"),
          button(page, "Import Save").click(),
        ]);
        await chooser.setFiles({
          name: "interrupted-import.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify(imported)),
        });
      }

      const session = await pauseAtSlotWrite(context, page, boundary);
      const stopped = new Promise<string>((resolve) => {
        session.once("Debugger.paused", (event) => resolve(event.callFrames[0].callFrameId));
      });
      const click = button(page, action).click().catch(() => {});
      const { result } = await session.send("Debugger.evaluateOnCallFrame", {
        callFrameId: await stopped,
        expression: `JSON.stringify([localStorage.getItem(${JSON.stringify(runKey)}), localStorage.getItem(${JSON.stringify(backupKey)})])`,
        returnByValue: true,
      });
      expect(JSON.parse(result.value)).toEqual([
        original.primary,
        boundary === backupKey ? original.backup : original.primary,
      ]);
      const browser = context.browser()!;
      const disconnected = new Promise<void>((resolve) => browser.once("disconnected", resolve));
      const browserSession = await browser.newBrowserCDPSession();
      await browserSession.send("Browser.crash").catch(() => {});
      await disconnected;
      await click;

      context = await openProfile(profile, backend);
      page = context.pages()[0] ?? await context.newPage();
      const probeURL = new URL("/__crash-recovery-probe__", baseURL!).href;
      await page.route(probeURL, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
      await page.goto(probeURL);
      const interrupted = await revisionRecord(page, backend);
      expect(interrupted.savedAt).toBeGreaterThan(JSON.parse(original.primary!).savedAt);
      expect(interrupted.pending).toHaveLength(2);
      page = await openAdventure(context, baseURL!);
      await expect(button(page, "Continue Game")).toBeEnabled();
      const restored = await slots(page);
      expect((await revisionRecord(page, backend)).pending).toBeUndefined();
      await button(page, "Continue Game").click();
      await pauseAdventure(page);
      await saveProgress(page);
      const saved = await slots(page);
      expect(restored.primary).not.toBe(original.primary);
      expect(restored.backup).toBe(original.primary);
      expect(saved.backup).toBe(restored.primary);
      const restoredState = JSON.parse(restored.primary!).state;
      expect(JSON.parse(saved.primary!).state.runId).toBe(restoredState.runId);
      if (action === "Replace Save") expect(restoredState.elapsedSec).toBe(82);
      else expect(restoredState.runId).not.toBe(JSON.parse(original.primary!).state.runId);
    } finally {
      await context.close().catch(() => {});
    }
  });
}
