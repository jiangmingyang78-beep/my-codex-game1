import { verifyBank } from "./east-bank";
import { expect, test } from "./browser-fixture";
import { collectPastBlueprint } from "./past-anchor";

test("Home to a restored east bank and back within 15 minutes", async ({
  page,
}, info) => {
  test.setTimeout(15 * 60_000);
  const started = Date.now();
  let previous = started;
  const elapsed: Record<string, { stageMs: number; totalMs: number }> = {};
  const mark = (name: string) => {
    const now = Date.now();
    elapsed[name] = { stageMs: now - previous, totalMs: now - started };
    previous = now;
  };
  const click = async (name: string | RegExp) =>
    page
      .getByRole("button", { name, exact: typeof name === "string" })
      .click({ timeout: 45_000 });
  const receipt = page.locator("[data-receipt]");
  const read = () =>
    page.evaluate(() => {
      const prefix =
        "emberwood:v6:release:" + localStorage.getItem("emberwood:v6:recent");
      const current = JSON.parse(
        localStorage.getItem(prefix + ":manifest")!,
      ).data;
      const save = JSON.parse(
        localStorage.getItem(
          prefix + ":survival:" + current.shards.survival.slot,
        )!,
      );
      return {
        world: prefix,
        active: current.active,
        form: current.activeForm,
        hero: save.hero,
        slots: save.survival.packSlots,
        events: current.events.map((e: { kind: string }) => e.kind),
        relics: current.relics,
        stock: save.survival.stock,
      };
    });
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await click("New Game");
  await page.locator("#omenFree").waitFor();
  const start = await read();
  expect(start.hero).toMatchObject({ x: 88, y: 264 });
  expect(start.form).toEqual({ era: "present", kind: "survivor" });
  mark("camp");
  await click("Today's omen");
  await expect(page.locator("#omenBody")).toBeVisible();
  await expect(page.locator("#omenBody")).toContainText("Free reading");
  await expect(page.locator("#omenBody")).toContainText(
    "Gather berries at the camp bush (5, 15)",
  );
  expect((await read()).stock).toEqual(start.stock);
  await page.locator("#omenClose").click();
  mark("omen");
  await click("Repair dais · 1 wood");
  await page.getByRole("button", { name: "Past", exact: true }).waitFor();
  const wood = "cailiao-0001",
    stone = "cailiao-0002";
  expect((await read()).stock).toEqual({
    ...start.stock,
    [wood]: start.stock[wood] - 1,
  });
  mark("dais");
  await click(/Repair canal/);
  await expect(page.locator("[data-world-menu]")).toContainText(
    "Find the canal plans",
  );
  await click("Past");
  await page.locator("[data-past-anchor]").waitFor({ timeout: 45000 });
  mark("past");
  await collectPastBlueprint(page);
  mark("discovered");
  await click("Return to present");
  await expect(receipt).toContainText("Ancient canal plans", {
    timeout: 30_000,
  });
  await expect(receipt).toContainText("Sluice fragment");
  const before = await read();
  expect(before.relics.receipts).toHaveLength(1);
  const first = await receipt.getAttribute("data-receipt");
  await page.reload();
  await expect(receipt).toHaveAttribute("data-receipt", first!, {
    timeout: 30000,
  });
  expect(await read()).toEqual(before);
  mark("settlement");
  await click(/Repair canal/);
  await expect(page.locator("[data-world-menu]")).toContainText("Water flows");
  const after = await read();
  expect(after.stock).toEqual({
    ...before.stock,
    [wood]: before.stock[wood] - 1,
    [stone]: before.stock[stone] - 1,
  });
  mark("repaired");
  // Hold on the fixed tree (3,13), two tiles west and three north of spawn.
  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Missing camp canvas");
  await page.mouse.move(
    box.x + (160 * box.width) / 384,
    box.y + box.height / 2 - (48 * box.width) / 384,
  );
  await page.mouse.down();
  try {
    await expect
      .poll(async () => (await read()).events, { timeout: 15000 })
      .toContain("present.fell");
  } finally {
    await page.mouse.up();
  }
  mark("logging");
  await click("Future · Deer");
  await page.getByRole("button", { name: "Observe", exact: true }).waitFor();
  await expect(page.getByText(/Water flows through|herd crosses the gap/)).toHaveCount(0);
  await click("Run");
  await click("East bank");
  await expect(page.getByText("Position 31, 10")).toBeVisible({
    timeout: 30000,
  });
  mark("eastBank");
  await click("Observe");
  await expect(page.getByText(/Water flows through/)).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText(/herd crosses the gap/)).toBeVisible();
  await verifyBank(page, info, true);
  mark("observed");
  await click("Return to present");
  await expect(receipt).toContainText("Sluice fragment → River glass", {
    timeout: 30_000,
  });
  await expect(receipt).toContainText("East bank · water flowing");
  const txId = await receipt.getAttribute("data-receipt");
  const returned = await read();
  mark("return");
  expect(returned.form).toEqual(start.form);
  expect(returned.hero).toEqual(start.hero);
  expect(returned.relics.receipts).toHaveLength(2);
  expect(returned.stock).toEqual(after.stock);
  for (const kind of [
    "past.knowledge_discovered",
    "present.fell",
    "future.observe",
    "present.landmark_built_or_repaired",
  ])
    expect(returned.events.filter((e: string) => e === kind)).toHaveLength(1);
  const cdp =
    page.context().browser()?.browserType().name() === "chromium"
      ? await page.context().newCDPSession(page)
      : null;
  await cdp?.send("Network.setCacheDisabled", { cacheDisabled: true });
  await page.reload();
  await expect(receipt).toHaveAttribute("data-receipt", txId!, {
    timeout: 30_000,
  });
  expect(await read()).toEqual(returned);
  await page.goto("./");
  await page.reload();
  await click("Continue");
  await expect(receipt).toHaveAttribute("data-receipt", txId!, {
    timeout: 30_000,
  });
  expect(await read()).toEqual(returned);
  mark("resumed");
  await info.attach("first-cycle-ms", {
    body: JSON.stringify(elapsed),
    contentType: "application/json",
  });
  console.log("First cycle (ms)", JSON.stringify(elapsed));
});

test("Home opens the independent Eternal loadout", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Eternal Mode" }).click();
  await expect(
    page.getByRole("region", { name: "Eternal Mode loadout" }),
  ).toBeVisible({ timeout: 25_000 });
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood:v6:recent")),
  ).toBeNull();
});

test.describe("Narrow camp controls", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("Touch input reaches the dais after reading today's omen", async ({
    page,
  }) => {
    await page.goto("./");
    await page.getByRole("button", { name: "New Game" }).tap();
    await page.locator("#omenFree").tap();
    await page.locator("#omenClose").tap();
    await page.getByRole("button", { name: /Repair dais/ }).tap();
    await expect(
      page.getByRole("button", { name: "Future · Deer" }),
    ).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});

test("Chinese home actions remain stacked and keyboard help stays in play", async ({
  page,
}) => {
  await page.route("**/", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace('lang="en"', 'lang="zh-CN"'),
    });
  });
  await page.goto("./");
  const actions = page.locator('[data-ocid="title.actions"] button');
  await expect(actions).toHaveText(["新游戏", "继续游戏", "永恒模式"]);
  const boxes = await actions.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().toJSON()),
  );
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i].left).toBe(boxes[0].left);
    expect(boxes[i].top).toBeGreaterThan(boxes[i - 1].bottom);
  }
  await expect(page.getByText(/WASD/)).toHaveCount(0);
  await page.getByRole("link", { name: "选角与存档" }).click();
  await page.locator('[data-ocid="title.new_game_button"]').click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const controls = page.getByText("Controls", { exact: true });
  const keys = page.getByText("WASD / Arrow keys", { exact: true });
  await expect(keys).toBeHidden();
  await controls.click();
  await expect(keys).toBeVisible();
});
