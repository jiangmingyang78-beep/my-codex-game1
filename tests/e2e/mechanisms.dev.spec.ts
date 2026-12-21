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
  const back = button("Return to present");
  const bell = button("Wood bell · Root ring");
  await page.route("**/core/features/flags.ts*", async route => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("const mechWeapon = false");
    await route.fulfill({response, body: source.replace("const mechWeapon = false", "const mechWeapon = true")});
  });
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
  await expect(bell).toHaveCount(0);
  await button("Past").click();
  await collectPastBlueprint(page);
  await visit("old_mill_relay");
  const hook = button("Canal hook · Pull stone");
  await hook.click({timeout: 10000});
  await expect(hook).toHaveCount(0);
  await back.click();
  await bell.waitFor();
  const before = await events();
  expect(before).toContain("past.silt_cleared");
  await bell.click();
  await expect(page.locator("[data-world-menu] polyline")).toHaveCount(2);
  await bell.click();
  expect(await events()).toEqual(before);
  await button("Old channel · 1 wood · +1 day").click();
  await button("Finish channel · next day").click();
  await expect(page.locator("[data-world-menu] output")).toContainText("next camp day");
  await button("Past").click();
  await page.locator("[data-past-anchor]").waitFor();
  await visit("final_beacon");
  const wick = button("Ember wick · Light");
  await wick.click({timeout: 10000});
  await expect(wick).toHaveCount(0);
  if (recover) {
    await page.unroute("**/core/features/flags.ts*");
    await page.reload();
    await page.locator("[data-past-anchor]").waitFor();
    expect(await events()).toContain("past.wick_lit");
    await back.click();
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
