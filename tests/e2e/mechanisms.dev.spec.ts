import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { collectPastBlueprint } from "./past-anchor";

test("the mill, root ring and eastern beacon share one camp history", async ({ page }) => {
  await journey(page, false);
});

test("disabled reload returns the lit wick and retains unfinished work", async ({ page }) => {
  await journey(page, true);
});

async function journey(page: Page, recover: boolean) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const flag = () => page.evaluate(async () => (await import("/src/core/features/flags.ts")).mechWeapon);
  const status = page.locator('[data-world-menu] [role="status"]');
  const back = button("Return to present");
  const bell = button("Wood bell · Root ring");
  let enabled = true;
  const overrideFlags = () => page.route("**/core/features/flags.ts*", async route => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("const mechWeapon = false");
    await route.fulfill({response, body: enabled ? source.replace("const mechWeapon = false", "const mechWeapon = true") : source});
  });
  await overrideFlags();
  // Page-local travel fixture. Only move the hero. Use real buttons, range
  // checks, stock, saves and first-frame confirmation throughout.
  await page.route("**/game/dev/statefulHmr.ts*", async route => {
    const response = await route.fetch();
    await route.fulfill({response, body: (await response.text()) + `
      import { blockedAt } from "/src/systems/world/collision.ts";
      export function visit(id) {
        const {hero,session} = slot.run;
        const {x,y} = session.sys.world.objects.get(id);
        const {world} = session.sys;
        for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
          const point = {x:x+dx*world.tileSize, y:y+dy*world.tileSize};
          if (!blockedAt(world,session.state.changesByObjectId,point.x,point.y,6)) {
            Object.assign(hero,point);
            return;
          }
        }
        throw new Error("No walkable approach");
      }
    `});
  });
  const visit = (id: string) => page.evaluate(async id => {
    const fixture = await import("/src/game/dev/statefulHmr.ts");
    fixture.visit(id);
  }, id);
  const events = () => page.evaluate(async () => {
    const {liveWorld} = await import("/src/adapters/liveWorld.ts");
    return liveWorld.journal.events.map(e => e.kind);
  });

  await page.goto("./?launch=new_world");
  await button("Repair dais · 1 wood").click();
  expect(await flag()).toBe(true);
  await expect(bell).toHaveCount(0);
  await button("Past").click();
  await collectPastBlueprint(page);
  await visit("old_mill_relay");
  const hook = button("Canal hook · Pull stone");
  await hook.click({timeout: 10000});
  await expect(hook).toHaveCount(0);
  await expect(status).toHaveText("A channel runs beneath the stone.");
  expect(await status.evaluate(el => el.getAnimations().length)).toBe(0);
  await back.click();
  await bell.waitFor();
  const before = await events();
  expect(before).toContain("past.silt_cleared");
  await bell.click();
  await expect(page.locator("[data-world-menu] polyline")).toHaveCount(2);
  expect(await page.locator("[data-world-menu] polyline").first().evaluate(el => getComputedStyle(el).stroke)).not.toBe("none");
  await bell.click();
  expect(await events()).toEqual(before);
  if (!recover) {
    await bell.click();
    await page.evaluate(async () => {
      const { campActions } = await import("/src/adapters/campActions.ts");
      const valley = [...document.querySelectorAll<HTMLButtonElement>("[data-world-menu] button")]
        .find(button => button.textContent?.startsWith("Valley ·"));
      if (!valley) throw new Error("Missing valley preview");
      campActions.fell(4, 5);
      // Confirm before the queued felling write has reached the live journal.
      valley.click();
    });
    await expect.poll(events).toContain("present.fell");
    const valley = page.getByRole("button", { name: /^Valley ·/ });
    await expect(page.locator("[data-world-menu] output")).toHaveText("Paths refreshed. Choose again.");
    expect(await events()).not.toContain("present.replant");
    await expect(valley).toHaveText("Valley · west meadow");
    const ridge = page.getByRole("button", { name: /^Ridge ·/ });
    await expect(ridge).toHaveText("Ridge · east gap");
    await page.evaluate(async () => {
      const { campActions } = await import("/src/adapters/campActions.ts");
      campActions.fell(5, 5);
    });
    await expect.poll(async () => (await events()).filter(k => k === "present.fell").length).toBe(2);
    await valley.click();
    await expect(valley).toHaveText("Valley · east gap");
    expect(await events()).not.toContain("present.replant");
    await page.evaluate(async () => {
      const { liveWorld } = await import("/src/adapters/liveWorld.ts");
      const tomorrow = liveWorld.presentDay + 1;
      liveWorld.readDay = () => tomorrow;
    });
    await valley.click();
    await expect(valley).toHaveText("Valley · west meadow");
    expect(await events()).not.toContain("present.replant");
    await valley.click();
    await expect.poll(events).toContain("present.replant");
  }
  await button("Old channel · 1 wood · +1 day").click();
  await button("Finish channel · next day").click();
  await expect(page.locator("[data-world-menu] output")).toContainText("next camp day");
  // Only the destination changes configuration. Staging has already loaded its flags.
  enabled = !recover;
  await button("Past").click();
  await page.locator("[data-past-anchor]").waitFor();
  expect(await flag()).toBe(enabled);
  expect((await events()).filter(k => k === "present.expand")).toHaveLength(1);
  if (recover) {
    enabled = true;
    await page.reload();
    await page.locator("[data-past-anchor]").waitFor();
    expect(await flag()).toBe(true);
  }
  await visit("final_beacon");
  const wick = button("Ember wick · Light");
  await wick.click({timeout: 10000});
  await expect(wick).toHaveCount(0);
  await expect(status).toHaveText("The wick is lit. Confirm at camp.");
  expect(await status.evaluate(el => el.getAnimations().length)).toBe(0);
  if (recover) {
    await page.unroute("**/core/features/flags.ts*");
    await page.reload();
    await page.locator("[data-past-anchor]").waitFor();
    expect(await flag()).toBe(false);
    await expect(wick).toHaveCount(0);
    expect(await events()).toContain("past.wick_lit");
    await back.click();
    await button("Finish channel · next day").waitFor();
    await expect(page.locator("[data-receipt]")).toContainText("Token change · Ember wick");
    expect(await flag()).toBe(false);
    await expect(page.locator("[data-world-menu]")).toContainText("Token 2/2 · Sluice fragment · Ember wick");
    await expect(page.locator("[data-world-menu]")).not.toContainText("wick_tag");
    await button("Finish channel · next day").click();
    await expect(page.locator("[data-world-menu] output")).toContainText("next camp day");
    await expect(bell).toHaveCount(0);
    await expect(button("Confirm beacon wick")).toHaveCount(0);
    expect(await events()).not.toContain("present.landmark_built_or_repaired");
    const receipts = await page.evaluate(async () => {
      const { liveWorld } = await import("/src/adapters/liveWorld.ts");
      return liveWorld.current.relics.receipts.filter(r => r.itemId === "wick_tag");
    });
    expect(receipts).toHaveLength(1);
    await page.evaluate(async () => {
      const { liveWorld } = await import("/src/adapters/liveWorld.ts");
      const tomorrow = liveWorld.presentDay + 1;
      liveWorld.readDay = () => tomorrow;
    });
    await button("Finish channel · next day").click();
    await expect(page.locator("[data-world-menu] output")).toHaveText("Water flows along the east bank.");
    await page.reload();
    await expect(page.locator("[data-world-menu]")).toContainText("East bank · water flowing", { timeout: 15000 });
    expect((await events()).filter(k => k === "present.landmark_built_or_repaired")).toHaveLength(1);
    await expect(button("Finish channel · next day")).toHaveCount(0);
    // Reopen the same published camp with Chinese labels and no optional module.
    await page.route("**/survival.html*", async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('lang="en"', 'lang="zh"') });
    });
    await page.reload();
    await expect(page.locator("[data-world-menu]")).toContainText("信物 2/2 · 水闸残片 · 余烬灯芯");
    await expect(page.locator("[data-receipt]")).toContainText("信物变化 · 余烬灯芯");
    await expect(button("确认灯芯回响")).toHaveCount(0);
    // A failed optional import must leave the same published history usable.
    await overrideFlags();
    let failedImport = false;
    await page.route("**/adapters/mechanisms.ts*", async route => {
      failedImport = true;
      await route.fulfill({ contentType: "application/javascript", body: 'throw Error("fixture unavailable")' });
    });
    await page.reload();
    await expect(page.locator("[data-receipt]")).toContainText("信物变化 · 余烬灯芯");
    expect(failedImport).toBe(true);
    expect(await flag()).toBe(true);
    await expect(page.locator("[data-world-menu]")).toContainText("信物 2/2 · 水闸残片 · 余烬灯芯");
    await expect(button("确认灯芯回响")).toHaveCount(0);
    await expect(button("听木铃 · 护根石圈")).toHaveCount(0);
    return;
  }
  await back.click();
  const confirm = button("Confirm beacon wick");
  await confirm.click();
  await expect(confirm).toHaveCount(0);
  await expect(page.locator("[data-world-menu]")).toContainText("2/2");
  await button("Future · Deer").click();
  const path = page.locator("[data-migration-path]");
  await button("Wait for dusk").click();
  await expect(path).toBeVisible();
  await page.reload();
  await expect(path).toBeVisible({ timeout: 15000 });
  expect((await events()).filter(k => k === "present.wick_confirmed")).toHaveLength(1);
}
