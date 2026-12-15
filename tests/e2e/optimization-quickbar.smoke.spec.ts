import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 820, height: 900 } });

test("HUD keeps build order, recognizes alternate coal, clears hand and tool and builds one fence", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").tap();
  await page.locator("#seedInput").fill("52");
  await page.locator("#survivalPreset").selectOption("standard");
  await page.locator("#createWorld").tap();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const before = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (k) => k.startsWith("emberwood-survival-1") && k.endsWith("-52"),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    return { key, run: JSON.parse(localStorage.getItem(key) ?? "null") };
  });
  const savedRun = JSON.parse(JSON.stringify(before.run));
  savedRun.survival.stock["cailiao-0003"] = 3;
  await page.addInitScript(
    ({ key, run }) => {
      if (sessionStorage.getItem("hud-test-injected")) return;
      sessionStorage.setItem("hud-test-injected", "yes");
      localStorage.setItem(key, JSON.stringify(run));
    },
    { key: before.key, run: savedRun },
  );
  await page.reload();

  const slots = page.locator("#quickSlots");
  const controls = page.locator("#buildControls");
  const menu = page.locator("#blueprint");
  const visibleMenu = page.locator("#blueprintList");
  const optionValues = () =>
    menu
      .locator("option")
      .evaluateAll((xs) => xs.map((x) => (x as HTMLOptionElement).value));
  const select = (label: RegExp) =>
    slots.getByRole("button", { name: label }).tap();
  await select(/Wood/);
  await expect(controls).toBeVisible();
  expect(await optionValues()).toEqual([
    "floor",
    "wall",
    "fence",
    "gate",
    "torch",
    "coop",
    "bed",
    "researchDesk",
    "brazier",
    "emberBrazier",
    "chest",
    "sprinkler",
    "sentry",
    "grainMill",
    "campKitchen",
    "processor",
    "miniBeacon",
    "kamakura_dome",
    "torii_ward",
  ]);
  await page.locator("#blueprintBtn").tap();
  await expect(
    visibleMenu.getByRole("option", { name: "Fence", exact: true }),
  ).toBeVisible();
  await visibleMenu.getByRole("option", { name: "Fence", exact: true }).tap();
  await expect(menu).toHaveValue("fence");
  const game = page.locator("#game");
  await game.scrollIntoViewIfNeeded();
  const box = await game.boundingBox();
  if (!box) throw new Error("Survival canvas is missing");
  await game.tap({
    position: {
      x: ((192 + 6.5 * 16 - before.run.hero.x) / 384) * box.width,
      y: ((112 + 17.5 * 16 - before.run.hero.y) / 224) * box.height,
    },
  });
  await expect(page.locator("#message")).toHaveText("Built Fence.");

  const assignSlot = async (index: number, id: string | RegExp) => {
    await page.locator("#openPack").tap();
    await page.locator(`#packQuickSlots [data-quick-slot="${index}"]`).tap();
    await page.locator("#packQuickItem").selectOption(
      typeof id === "string"
        ? id
        : {
            label: await page
              .locator("#packQuickItem option")
              .filter({ hasText: id })
              .innerText(),
          },
    );
    await page.locator("#closePack").tap();
  };
  await assignSlot(4, "cailiao-0003");
  await select(/Coal/);
  await expect(controls).toBeVisible();
  expect(await optionValues()).toEqual([
    "torch",
    "brazier",
    "emberBrazier",
    "miniBeacon",
    "kamakura_dome",
  ]);
  await expect(menu).toHaveValue("torch");
  await expect(page.locator("#blueprintBtn")).toHaveText("Torch");
  await select(/Hand/);
  await expect(controls).toBeHidden();
  await expect(page.locator("#blueprintBtn")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await assignSlot(4, /Watering/);
  await select(/Watering/);
  await expect(controls).toBeHidden();
  await assignSlot(4, "");
  await slots.locator('[data-quick-slot="4"]').tap();
  await expect(controls).toBeHidden();

  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const after = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
    before.key,
  );
  const added = Object.keys(after.survival.builds).filter(
    (k) => !(k in before.run.survival.builds),
  );
  expect(added).toHaveLength(1);
  expect(after.survival.builds[added[0]]).toBe("jianzhu-0003");
  expect(after.survival.stock["cailiao-0001"]).toBe(
    before.run.survival.stock["cailiao-0001"] - 1,
  );
});

test("The pack names the selected quick slot and confirms assignment and clearing", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').tap();
  await page.locator("#openWorld").tap();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").tap();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#openPack").tap();
  await page.locator('#packQuickSlots [data-quick-slot="4"]').tap();
  await expect(page.locator("#packQuickLabel")).toHaveText("Slot 5");
  const select = page.locator("#packQuickItem");
  await select.selectOption("");
  const label = await select
    .locator("option")
    .filter({ hasText: "Watering Can" })
    .innerText();
  await select.selectOption({ label });
  await expect(page.locator("#packStatus")).toHaveText(
    "Moved Watering Can to slot 5. Slot 3 is empty.",
  );
  await select.selectOption("");
  await expect(page.locator("#packStatus")).toHaveText("Cleared slot 5.");
  await page.locator("#closePack").tap();
  await expect(
    page.locator('#quickSlots [data-quick-slot="4"]'),
  ).toHaveAccessibleName(/^5 .*Empty slot$/);
});
