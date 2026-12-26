import type { Page } from "@playwright/test";
import { saveChecksum } from "../../src/frontend/src/core/rleSaveCodec";
import { expect, test } from "./browser-fixture";

const recent = "emberwood:v6:recent";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const camp = (page: Page) => button(page, "Past");
async function repairDais(page: Page) {
  await button(page, "Repair dais · 1 wood").click();
  await camp(page).waitFor();
}
const back = (page: Page) => button(page, "Return to present");
const deer = (page: Page) => button(page, "Future · Deer");

async function published(page: Page) {
  return page.evaluate((recent) => {
    const id = localStorage.getItem(recent);
    const scope = "emberwood:v6:release:" + id;
    const manifest = JSON.parse(localStorage.getItem(scope + ":manifest")!).data;
    function read(shard: string) {
      const pointer = manifest.shards[shard];
      if (!pointer) return null;
      return JSON.parse(localStorage.getItem(scope + ":" + shard + ":" + pointer.slot)!);
    }
    const s = read("survival");
    const a = read("adventure")?.state ?? null;
    const f = read("forest");
    const body = ({ x, y, hp }: { x: number; y: number; hp: number }) => ({ x, y, hp });
    return {
      id, scope, rev: manifest.rev, form: manifest.activeForm, active: manifest.active,
      receipts: manifest.receipts.map((r: { request: { txId: string } }) => r.request.txId),
      present: { ...body(s.hero), stock: s.survival.stock, slots: s.survival.packSlots },
      past: a && { ...body(a.hero), inventory: a.inventory, hero: a.heroId },
      future: f && { ...f.player, hp: f.health, food: f.food, wood: f.wood, herbs: f.herbs },
    };
  }, recent);
}

// Give the source a non-default wound, position and stock. Only edit an idle
// fixture, before any transfer. Keep both native payload and manifest checksums.
async function woundCamp(page: Page) {
  await page.goto("./env.json");
  const { scope } = await published(page);
  const key = scope + ":manifest";
  const envelope = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key);
  const pointer = envelope.data.shards.survival;
  const slot = scope + ":survival:" + pointer.slot;
  const state = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), slot);
  state.hero.hp = 3;
  state.hero.x += 1;
  state.survival.stock["cailiao-0001"] = 13;
  const raw = JSON.stringify(state);
  pointer.checksum = saveChecksum(raw);
  envelope.checksum = saveChecksum([key, envelope.data]);
  await page.evaluate(({ slot, raw, key, envelope }) => {
    localStorage.setItem(slot, raw);
    localStorage.setItem(key, JSON.stringify(envelope));
  }, { slot, raw, key, envelope });
  await page.goto("./?launch=continue");
  await camp(page).waitFor();
}

test("All legacy entries remain independent on reload", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator('[data-ocid="title.manage_saves"]')).toBeVisible();
  await expect(page.locator('[data-ocid="title.actions"] button')).toHaveText(["New Game", "Continue", "Eternal Mode"]);
  await expect(page.locator('a[href$="survival.html"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Explore · Tidal" })).toHaveAttribute("href", "./forest-edge.html");
  await page.goto("./survival.html");
  await expect(page.locator("#worldSeed")).toHaveText(/Seeds/);
  const seed = await page.locator("#worldSeed").innerText();
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText(seed);
  await page.goto("./forest-edge.html");
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Forest Edge" })).toBeVisible();
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible();
  expect(await page.evaluate(k => localStorage.getItem(k), recent)).toBeNull();
});

test("Two round trips per era keep the survivor, hero and deer independent", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./?launch=new_world");
  await repairDais(page);
  await page.evaluate(() => localStorage.setItem("emberwood-torch:meta:v1",
    JSON.stringify({ schemaVersion: 1, unlockedHeroes: ["gale_smith"] })));
  await woundCamp(page);
  await expect(page.getByLabel("Choose a hero").locator("option")).toHaveCount(2);
  const start = await published(page);
  expect(start.present.hp).toBe(3);
  expect(start.present.stock["cailiao-0001"]).toBe(13);
  expect(start.past).toBeNull();
  expect(start.future).toBeNull();
  let hero, animal;
  for (let i = 0; i < 2; i++) {
    await page.getByLabel("Choose a hero").selectOption("gale_smith");
    await camp(page).click();
    await back(page).waitFor();
    await expect(page.locator("[data-adventure-canvas] canvas")).toBeVisible();
    const past = await published(page);
    expect(past.form).toEqual({ era: "past", kind: "hero", heroId: "gale_smith" });
    expect(past.present).toEqual(start.present);
    expect(past.past).toMatchObject({ hero: "gale_smith", hp: 8, inventory: { wood: 1, iron_scrap: 2, charcoal: 1 } });
    if (i) expect(past.past).toEqual(hero);
    else {
      await page.keyboard.down("d");
      await page.waitForTimeout(450);
      await page.keyboard.up("d");
    }
    await back(page).click();
    await camp(page).waitFor();
    const returned = await published(page);
    expect(returned.form).toEqual({ era: "present", kind: "survivor" });
    expect(returned.present).toEqual(start.present);
    if (!i) expect(returned.past.x).not.toBe(past.past.x);
    hero = returned.past;
    await deer(page).click();
    await back(page).waitFor();
    await expect(page.locator("canvas").first()).toBeVisible();
    const future = await published(page);
    expect(future.form).toEqual({ era: "future", kind: "deer" });
    expect(future.present).toEqual(start.present);
    expect(future.past).toEqual(hero);
    expect(future.future).toMatchObject({ hp: 4, wood: 2, food: 3, herbs: 0 });
    if (i) expect(future.future).toEqual(animal);
    else await page.keyboard.press("ArrowLeft");
    await back(page).click();
    await camp(page).waitFor();
    const home = await published(page);
    expect(home.present).toEqual(start.present);
    expect(home.past).toEqual(hero);
    if (!i) expect(home.future.x).toBe(future.future.x - 1);
    animal = home.future;
    expect(home.id).toBe(start.id);
    expect(home.active).toBe("survival");
    expect(new Set(home.receipts).size).toBe(4 * (i + 1));
    expect(home.receipts).toHaveLength(4 * (i + 1));
  }
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key =>
    /^(emberwood-survival-|emberwood-world-|emberwood-torch:run|emberwood:forest-edge)/.test(key)))).toEqual([]);
});

test("Reload during a staged handoff publishes once after a real target frame", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("./?launch=new_world");
  await repairDais(page);
  const before = await published(page);
  // Suspend in the source's preparation window. Input must be cancelled and
  // the lifecycle must not enqueue another autosave before the checkpoint.
  await page.evaluate(() => {
    window.addEventListener("emberwood:freeze", () => {
      const key = new KeyboardEvent("keydown", { key: "d", cancelable: true });
      window.dispatchEvent(key);
      sessionStorage.setItem("source-input-blocked", String(key.defaultPrevented));
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    }, { once: true });
  });
  // Stop the first target document before its module can mount.
  await page.route(/forest-edge\.html\?.*txId=/, route => route.fulfill({
    contentType: "text/html", body: "<title>Interrupted</title>",
  }), { times: 1 });
  await deer(page).click();
  await expect(page).toHaveTitle("Interrupted");
  expect(await page.evaluate(() => sessionStorage.getItem("source-input-blocked"))).toBe("true");
  const interrupted = await published(page);
  expect(interrupted.rev).toBe(before.rev + 1);
  expect(interrupted.active).toBe("survival");
  expect(interrupted.future).toBeNull();
  const target = page.url();
  const txId = new URL(target).searchParams.get("txId");
  await page.reload();
  await back(page).waitFor();
  const confirmed = await published(page);
  expect(confirmed.receipts).toEqual([txId]);
  expect(confirmed.active).toBe("forest");
  await page.goto(target);
  await back(page).waitFor();
  expect(await published(page)).toEqual(confirmed);
  await page.goto("./?launch=continue");
  await back(page).waitFor();
  expect(await published(page)).toEqual(confirmed);
});

test("Continue cancels an abandoned transfer and corruption offers recovery", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("./?launch=direct_legacy&mode=adventure");
  await page.getByRole("link", { name: "Worlds", exact: true }).click();
  await expect(button(page, "Continue world")).toBeDisabled();
  await button(page, "New world").click();
  await repairDais(page);
  const original = await published(page);
  await page.reload();
  await camp(page).waitFor();
  expect((await published(page)).id).toBe(original.id);
  await page.route(/forest-edge\.html\?.*txId=/, route => route.fulfill({
    contentType: "text/html", body: "<title>Interrupted</title>",
  }), { times: 1 });
  await deer(page).click();
  await expect(page).toHaveTitle("Interrupted");
  await page.goto("./?launch=continue");
  await camp(page).waitFor();
  expect((await published(page)).receipts).toEqual([]);
  expect(await page.evaluate(key => localStorage.getItem(key), original.scope + ":pending")).toBeNull();
  await page.goto("./?launch=new_world");
  await repairDais(page);
  const second = await published(page);
  expect(second.id).not.toBe(original.id);
  await page.goto("./env.json");
  await page.evaluate(key => localStorage.setItem(key, "broken"), second.scope + ":manifest");
  await page.goto("./?worlds");
  await expect(button(page, "Continue world")).toBeDisabled();
  await expect(button(page, "Download recovery data")).toBeVisible();
  await page.getByRole("button", { name: /Continue world ·/ }).click();
  await camp(page).waitFor();
  expect((await published(page)).id).toBe(original.id);
});

test("Creation cannot adopt a supplied camp and a failed publish keeps the previous world", async ({ page }) => {
  await page.goto("./?launch=new_world");
  await repairDais(page);
  const first = await published(page);
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.endsWith(":manifest") && location.search.includes("new_world"))
        throw new DOMException("Test quota", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await page.goto("./?launch=new_world&worldId=" + first.id);
  await button(page, "Recover saves").waitFor();
  expect(new URL(page.url()).searchParams.get("worldId")).not.toBe(first.id);
  expect((await published(page)).id).toBe(first.id);
  await page.goto("./?launch=continue");
  await camp(page).waitFor();
  expect((await published(page)).present).toEqual(first.present);
});

test("A detached first frame cannot publish the deer or consume the source", async ({ page }) => {
  await page.addInitScript(() => {
    if (!location.pathname.endsWith("/forest-edge.html")) return;
    Object.defineProperty(HTMLCanvasElement.prototype, "isConnected", { get: () => false });
  });
  await page.goto("./?launch=new_world");
  await repairDais(page);
  const before = await published(page);
  await deer(page).click();
  await button(page, "Return to last checkpoint").waitFor();
  await expect.poll(() => page.evaluate(k => localStorage.getItem(k), before.scope + ":pending")).toBeNull();
  const after = await published(page);
  expect(after.active).toBe("survival");
  expect(after.receipts).toEqual([]);
  expect(after.future).toBeNull();
  expect(after.rev).toBe(before.rev + 1);
  await button(page, "Return to last checkpoint").click();
  await camp(page).waitFor();
  expect((await published(page)).present).toEqual(before.present);
});

test("Eternal intent opens the original loadout and leaves worlds alone", async ({ page }) => {
  await page.goto("./?launch=eternal");
  await page.getByRole("region", { name: "Eternal Mode loadout" }).waitFor();
  await expect(button(page, "Start fighting")).toBeVisible();
  expect(await page.evaluate(k => localStorage.getItem(k), recent)).toBeNull();
});

test("A mismatched transfer ID cannot publish or cancel a valid pending handoff", async ({ page }) => {
  await page.goto("./?launch=new_world");
  await repairDais(page);
  await page.route(/forest-edge\.html\?.*txId=/, route => route.fulfill({
    contentType: "text/html", body: "<title>Interrupted</title>",
  }), { times: 1 });
  await deer(page).click();
  await expect(page).toHaveTitle("Interrupted");
  const staged = await published(page);
  const target = page.url();
  const stale = new URL(target);
  stale.searchParams.set("txId", "0".repeat(32));
  await page.goto(stale.href);
  await button(page, "Recover saves").waitFor();
  expect(await published(page)).toEqual(staged);
  await page.goto(target);
  await back(page).waitFor();
  expect((await published(page)).receipts).toEqual([new URL(target).searchParams.get("txId")]);
});
