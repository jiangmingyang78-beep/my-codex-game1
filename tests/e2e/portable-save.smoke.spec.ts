import { readFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";
import {
  runKey,
  deniedRevisionTest,
  gameplayExpect,
  configurePortableContext,
  slots,
  button,
  openAdventureMenu,
  openWritableAdventure,
  pauseAdventure,
  saveProgress,
  chooseSave,
  raceSaveRequests,
} from "./portable-save-fixture";

test.describe.configure({ timeout: 100_000 });
test.use({
  reducedMotion: "reduce",
  trace: { mode: "retain-on-failure", screenshots: false, snapshots: false },
});
test.beforeEach(async ({ context }, info) => {
  await configurePortableContext(context, info.title === deniedRevisionTest);
});

test("Exports and imports Adventure progress with validation and confirmation", async ({ page, browser }) => {
  await openWritableAdventure(page);
  await expect(button(page, "Export Save")).toBeDisabled();
  await button(page, "New Game").click();
  await pauseAdventure(page);
  await saveProgress(page);
  await button(page, "Return to title").click();
  await openAdventureMenu(page);

  const download = page.waitForEvent("download");
  await button(page, "Export Save").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("emberwood-adventure-save.json");
  const exported = JSON.parse(await readFile(await file.path(), "utf8"));
  const original = await slots(page);
  expect(exported.savedAt).toBe(JSON.parse(original.primary!).savedAt);
  expect(exported.state.heroId).toBe(JSON.parse(original.primary!).state.heroId);

  const imported = JSON.stringify({ ...exported, savedAt: 1 });
  await chooseSave(page, imported);
  await button(page, "Cancel").click();
  expect(await slots(page)).toEqual(original);

  await chooseSave(page, "{");
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/valid Adventure save/);
  expect(await slots(page)).toEqual(original);

  const tampered = JSON.stringify({
    ...exported,
    state: { ...exported.state, elapsedSec: exported.state.elapsedSec + 42 },
  });
  await chooseSave(page, tampered);
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/valid Adventure save/);
  expect(await slots(page)).toEqual(original);

  const future = JSON.stringify({ ...exported, schemaVersion: exported.schemaVersion + 1 });
  await chooseSave(page, future);
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/requires a newer version/);
  expect(await slots(page)).toEqual(original);

  await chooseSave(page, imported);
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  const replaced = await slots(page);
  expect(replaced.backup).toBe(original.primary);
  expect(JSON.parse(replaced.primary!).state.elapsedSec).toBe(exported.state.elapsedSec);
  expect(JSON.parse(replaced.primary!).savedAt).toBeGreaterThan(exported.savedAt);

  await page.evaluate(([key, json]) => localStorage.setItem(key, json), [runKey, future]);
  await page.reload();
  await openAdventureMenu(page);
  await expect(button(page, "Continue Game")).toBeDisabled();
  await chooseSave(page, imported);
  await button(page, "Replace Save").click();
  await expect(page.getByRole("group", { name: "Adventure save files" }).getByRole("status"))
    .toHaveText(/requires a newer version/);
  expect(await slots(page)).toEqual({ primary: future, backup: replaced.backup });

  const titleUrl = new URL("/", page.url()).href;
  await page.goto("about:blank");
  const destination = await browser.newContext({ reducedMotion: "reduce" });
  try {
    await configurePortableContext(destination);
    const fresh = await destination.newPage();
    await fresh.goto(titleUrl, { waitUntil: "domcontentloaded" });
    await openAdventureMenu(fresh);
    await chooseSave(fresh, imported);
    await button(fresh, "Confirm Import").click();
    await expect(button(fresh, "Continue Game")).toBeEnabled();
    await button(fresh, "Continue Game").click();
    await pauseAdventure(fresh);
  } finally {
    await destination.close();
  }
});

test("Rejects a stale import review and stale gameplay saves across tabs", async ({ page, context }) => {
  await openWritableAdventure(page);
  await button(page, "New Game").click();
  await pauseAdventure(page);
  await saveProgress(page);

  const title = await context.newPage();
  await title.goto("/", { waitUntil: "domcontentloaded" });
  await openAdventureMenu(title);
  await expect(button(title, "Continue Game")).toBeEnabled();
  const json = (await slots(title)).primary!;
  await chooseSave(title, json);
  await expect(button(title, "Replace Save")).toBeVisible();
  // Click without moving focus. A browser blur also triggers a gameplay save.
  const before = await slots(page);
  await button(page, "Save progress").evaluate((element) => element.click());
  await expect.poll(async () => (await slots(page)).primary).not.toBe(before.primary);
  const newer = await slots(page);
  await button(title, "Replace Save").click();
  await expect(title.getByRole("status")).toHaveText(/changed in another tab/);
  expect(await slots(title)).toEqual(newer);

  await chooseSave(title, json);
  await button(title, "Replace Save").click();
  await expect(title.getByRole("status")).toHaveText(/Adventure save imported/);
  const imported = await slots(title);
  expect(imported.backup).toBe(newer.primary);
  await title.close();

  await button(page, "Go to Survival Mode").evaluate((element) => element.click());
  // A queued lock request confirms the gameplay write attempt has finished.
  await page.evaluate((key) => navigator.locks.request(key, () => {}), runKey);
  await expect(page).toHaveURL("/");
  expect(await slots(page)).toEqual(imported);
  await button(page, "Return to title").click();
  await button(page, "Leave without saving").click();
  await openAdventureMenu(page);
  await button(page, "Continue Game").click();
  await pauseAdventure(page);
  await saveProgress(page);
  expect((await slots(page)).backup).toBe(imported.primary);
});

test("Commits only one of two simultaneous import confirmations", async ({ page, context }) => {
  await openWritableAdventure(page);
  await button(page, "New Game").click();
  await pauseAdventure(page);
  await button(page, "Return to title").click();
  await openAdventureMenu(page);
  const original = (await slots(page)).primary!;
  const first = JSON.parse(original);
  const second = JSON.parse(original);
  first.state.elapsedSec = 70;
  second.state.elapsedSec = 80;

  const other = await context.newPage();
  await other.goto("/", { waitUntil: "domcontentloaded" });
  await openAdventureMenu(other);
  await chooseSave(page, JSON.stringify(first));
  await chooseSave(other, JSON.stringify(second));

  await raceSaveRequests(page, [page, other], "Replace Save");

  const messages = await Promise.all([page, other].map(async (tab) => {
    const status = tab.getByRole("status");
    await expect(status).toBeVisible();
    return status.textContent();
  }));
  expect(messages.filter((message) => message?.includes("save imported"))).toHaveLength(1);
  expect(messages.filter((message) => message?.includes("changed in another tab"))).toHaveLength(1);
  const winner = messages[0]?.includes("save imported") ? first : second;
  await expect.poll(async () => {
    const final = await slots(page);
    return { backup: final.backup, elapsedSec: JSON.parse(final.primary!).state.elapsedSec };
  }).toEqual({ backup: original, elapsedSec: winner.state.elapsedSec });
});

test("Commits only one of two simultaneous gameplay saves", async ({ page, context }) => {
  await openWritableAdventure(page);
  await button(page, "New Game").click();
  await pauseAdventure(page);
  await button(page, "Return to title").click();
  await openAdventureMenu(page);
  const original = (await slots(page)).primary;

  const other = await context.newPage();
  await other.goto("/", { waitUntil: "domcontentloaded" });
  await openAdventureMenu(other);
  const tabs = [page, other];
  for (const tab of tabs) {
    await tab.evaluate(() => {
      // Synthetic button clicks keep focus still. Also suppress background saves
      // if the test browser changes page visibility while the two runs start.
      window.addEventListener("blur", (event) => event.stopImmediatePropagation(), true);
      document.addEventListener("visibilitychange", (event) => event.stopImmediatePropagation(), true);
    });
    await tab.bringToFront();
    const start = button(tab, "New Game");
    await expect(start).toBeEnabled();
    await start.evaluate((element) => element.click());
    await button(tab, "Start new run").evaluate((element) => element.click());
    await gameplayExpect(button(tab, "Pause")).toBeVisible();
    await button(tab, "Pause").evaluate((element) => element.click());
    await expect(button(tab, "Save progress")).toBeVisible();
    await tab.evaluate((key) => {
      const setItem = Storage.prototype.setItem;
      document.documentElement.dataset.primaryWrites = "0";
      Storage.prototype.setItem = function (name, value) {
        setItem.call(this, name, value);
        if (name === key && this === localStorage) {
          const { dataset } = document.documentElement;
          dataset.primaryWrites = String(Number(dataset.primaryWrites) + 1);
        }
      };
    }, runKey);
  }

  await raceSaveRequests(page, tabs, "Save progress");
  const writes = await Promise.all(tabs.map((tab) => tab.evaluate(() =>
    Number(document.documentElement.dataset.primaryWrites),
  )));
  expect(writes.toSorted()).toEqual([0, 1]);
  const winner = tabs[writes.indexOf(1)];
  const final = await slots(winner);
  expect(final.primary).not.toBe(original);
  expect(final.backup).toBe(original);
  await expect.poll(() => slots(tabs[writes.indexOf(0)])).toEqual(final);
});

test(deniedRevisionTest, async ({ page, context }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await openAdventureMenu(page);
  await button(page, "New Game").click();
  await pauseAdventure(page);
  await saveProgress(page);
  await button(page, "Return to title").click();
  await openAdventureMenu(page);
  const original = await slots(page);
  expect(original.backup).not.toBeNull();

  await context.addInitScript(() => {
    Object.defineProperty(globalThis, "indexedDB", { value: undefined });
    Object.defineProperty(globalThis, "caches", { value: undefined });
    if (typeof FileSystemFileHandle !== "undefined") {
      FileSystemFileHandle.prototype.createWritable = async () => {
        throw new DOMException("Revision file write denied for this test", "NotAllowedError");
      };
    }
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await openAdventureMenu(page);
  const other = await context.newPage();
  await other.goto("/", { waitUntil: "domcontentloaded" });
  await openAdventureMenu(other);
  const tabs = [page, other];
  for (const tab of tabs) {
    await chooseSave(tab, original.primary!);
    await expect(button(tab, "Replace Save")).toBeVisible();
  }
  await raceSaveRequests(page, tabs, "Replace Save");

  for (const tab of tabs) {
    await expect(tab.getByRole("status")).toHaveText(/Could not safely access/);
    expect(await slots(tab)).toEqual(original);
    await tab.bringToFront();
    await button(tab, "Continue Game").click();
    await gameplayExpect(button(tab, "Pause")).toBeVisible();
    await button(tab, "Pause").evaluate((element) => element.click());
    await expect(button(tab, "Save progress")).toBeVisible();
  }
  await raceSaveRequests(page, tabs, "Save progress");
  for (const tab of tabs) {
    expect(await slots(tab)).toEqual(original);
  }
});
