import { launchAdventure } from "./launch";
import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

export const runKey = "emberwood-torch:run:v1";
const backupKey = runKey + ":backup";
const fileChooserPages = new WeakSet<Page>();
export const deniedRevisionTest = "Preserves both slots when no revision store can write";

export const gameplayExpect = expect.configure({ timeout: 20_000 });

export async function configurePortableContext(context: BrowserContext, revisionDenied = false) {
  // Two live games are needed for the denied-store race. Use the supported
  // Canvas renderer so both tabs can start on one software-rendered runner.
  if (revisionDenied) {
    await context.addInitScript(() => {
      Object.defineProperty(globalThis, "WebGLRenderingContext", { value: undefined });
    });
  }
  if (process.env.E2E_BROWSER === "webkit") {
    await context.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
        apply(target, canvas, args) {
          return /webgl/.test(args[0]) ? null : Reflect.apply(target, canvas, args);
        },
      });
    });
  }
  if (revisionDenied) return;
  if (process.env.E2E_CACHE_STORAGE === "missing") {
    await context.addInitScript(() => {
      Object.defineProperty(globalThis, "caches", { value: undefined });
    });
  }
  const mode = process.env.E2E_INDEXEDDB;
  if (mode !== "missing" && mode !== "blocked") return;
  await context.addInitScript((mode) => {
    if (mode === "missing") {
      Object.defineProperty(globalThis, "indexedDB", { value: undefined });
    } else {
      indexedDB.open = () => {
        throw new DOMException("IndexedDB blocked for this test", "SecurityError");
      };
    }
  }, mode);
}

export function slots(page: Page) {
  return page.evaluate(
    ([primary, backup]) => ({
      primary: localStorage.getItem(primary),
      backup: localStorage.getItem(backup),
    }),
    [runKey, backupKey],
  );
}

export function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

export async function openAdventureMenu(page: Page) {
  await launchAdventure(page);
}

export async function openWritableAdventure(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  if (process.env.E2E_CACHE_STORAGE === "missing" &&
      ["missing", "blocked"].includes(process.env.E2E_INDEXEDDB ?? "")) {
    const canWriteRevisionFile = await page.evaluate(() =>
      typeof navigator.storage?.getDirectory === "function" &&
      typeof globalThis.FileSystemFileHandle?.prototype.createWritable === "function",
    );
    test.skip(!canWriteRevisionFile, "This engine cannot write an origin-private revision file");
  }
  await openAdventureMenu(page);
}

export async function pauseAdventure(page: Page) {
  await page.bringToFront();
  await gameplayExpect(page.getByText(/Objective: /).first()).toBeVisible();
  const pause = page.getByRole("region", { name: "Pause menu" });
  if (!(await pause.isVisible())) {
    await page.keyboard.down("Escape");
    try {
      await gameplayExpect(pause).toBeVisible();
    } finally {
      await page.keyboard.up("Escape");
    }
  }
}

export async function saveProgress(page: Page) {
  const before = await slots(page);
  await button(page, "Save progress").click();
  await expect.poll(async () => (await slots(page)).primary).not.toBe(before.primary);
}

export async function chooseSave(page: Page, json: string) {
  // Keep interception enabled across selections and reloads in WebKit.
  if (!fileChooserPages.has(page)) {
    page.on("filechooser", () => {});
    fileChooserPages.add(page);
  }
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    button(page, "Import Save").click(),
  ]);
  await chooser.setFiles({
    name: "adventure-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
}

export async function raceSaveRequests(owner: Page, pages: Page[], action: string) {
  await owner.evaluate((key) => new Promise<void>((ready) => {
    void navigator.locks.request(key, () => new Promise<void>((release) => {
      window.addEventListener("release-save-test-lock", () => release(), { once: true });
      ready();
    }));
  }), runKey);
  try {
    await Promise.all(pages.map((tab) =>
      button(tab, action).evaluate((element) => element.click()),
    ));
    await expect.poll(() => owner.evaluate(async (key) =>
      (await navigator.locks.query()).pending?.filter(({ name }) => name === key).length,
    runKey)).toBe(pages.length);
  } finally {
    await owner.evaluate(() => window.dispatchEvent(new Event("release-save-test-lock")));
  }
  await owner.evaluate((key) => navigator.locks.request(key, () => {}), runKey);
}
