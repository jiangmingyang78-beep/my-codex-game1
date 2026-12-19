import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { collectPastBlueprint } from "./past-anchor";

function published(page:Page) {
  return page.evaluate(() => {
    const id = localStorage.getItem("emberwood:v6:recent");
    const scope = "emberwood:v6:release:" + id;
    const manifest = JSON.parse(localStorage.getItem(scope + ":manifest")!).data;
    const slot = manifest.shards.survival.slot;
    const raw = JSON.parse(localStorage.getItem(scope + ":survival:" + slot)!);
    const stock = raw.survival.stock;
    return {
      wood:stock["cailiao-0001"], stone:stock["cailiao-0002"],
      events:manifest.events.map((e:{kind:string})=>e.kind),
      relics:manifest.relics,
    };
  });
}

test("One paid repair per landmark, one token and a replayable receipt per return",async({page})=>{
  test.setTimeout(120_000);
  const click = (name:string) => page.getByRole("button",{name,exact:true}).click();
  const camp = page.locator("[data-world-menu]");
  const receipt = page.locator("[data-receipt]");
  const repair = "East bank · Repair canal · 1 wood + 1 stone";
  const back = "Return to present";
  await page.goto("./?launch=new_world");
  await camp.getByText("Four Signs Dais").waitFor();
  const start = await published(page);
  await click("Repair dais · 1 wood");
  await click(repair);
  await expect(camp).toContainText("Find the canal plans");
  const ready = await published(page);
  expect(ready.wood).toBe(start.wood-1);
  expect(ready.stone).toBe(start.stone);
  await click("Past");
  await collectPastBlueprint(page);
  await click(back);
  await receipt.waitFor();
  await expect(receipt).toContainText("Ancient canal plans");
  await expect(receipt).toContainText("broken sluice");
  await expect(receipt).toContainText("Sluice fragment");
  const txId = await receipt.getAttribute("data-receipt");
  const first = await published(page);
  expect(first.relics.capacity).toBe(1);
  expect(first.relics.receipts).toHaveLength(1);
  await page.reload();
  await receipt.waitFor();
  await expect(receipt).toHaveAttribute("data-receipt",txId!);
  expect(await published(page)).toEqual(first);

  await click(repair);
  await expect(camp).toContainText("Water flows");
  const repaired = await published(page);
  expect(repaired.wood).toBe(ready.wood-1);
  expect(repaired.stone).toBe(ready.stone-1);
  expect(repaired.events.filter((kind:string)=> kind === "present.landmark_built_or_repaired")).toHaveLength(1);
  await page.reload();
  await receipt.waitFor();
  await expect(camp.getByRole("button",{name:repair})).toHaveCount(0);
  expect(await published(page)).toEqual(repaired);
  // This trip repairs the canal without opening a gap in the shelterbelt.
  expect(repaired.events).not.toContain("present.fell");
  await click("Future · Deer");
  await page.getByRole("button", { name: back, exact: true }).waitFor();
  await click("Observe");
  await expect(page.getByText(/shelterbelt is intact/)).toBeVisible();
  await expect(page.getByText(/Water flows through/)).toHaveCount(0);
  await click("Run");
  await click("East bank");
  await expect(page.getByText("Position 31, 10")).toBeVisible();
  await expect(page.getByText(/At the bank/)).toBeVisible();
  // A checkpoint with the overlay active must not count as observing the bank.
  await click("Wait for dusk");
  await expect(page.getByText(/Progress saved|World saved/)).toBeVisible();
  expect((await published(page)).events).not.toContain("future.observe");
  await click("Observe");
  await expect(page.getByText(/Water flows through the repaired canal/)).toBeVisible();
  await expect(page.getByText(/shelterbelt is intact/)).toBeVisible();
  await click(back);
  await receipt.waitFor();
  await expect(receipt).toContainText("Sluice fragment → River glass");
  expect(await receipt.getAttribute("data-receipt")).not.toBe(txId);
  const final = await published(page);
  expect(final.relics.receipts).toHaveLength(2);
  expect(final.relics.slots[0].stage).toBe("transformed");
  await page.reload();
  await receipt.waitFor();
  expect(await published(page)).toEqual(final);
});
