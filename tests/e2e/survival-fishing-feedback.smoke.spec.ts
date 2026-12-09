import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

// The version 8 save records canonical catalog IDs, not runtime aliases.
const lootItems = [
  "shiwu-0014",
  "cailiao-0039",
  "cailiao-0040",
  "cailiao-0041",
];

async function atIceFishingHole(page: Page) {
  const start = () => page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start().click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    return key;
  });
  await page.goto("/");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    save.survival.iceFishingLayout = {
      spots: [{ x: 4, y: 16, dx: -1, dy: 0 }],
    };
    localStorage.setItem(key, JSON.stringify(save));
  }, key);

  const action = page.locator("#iceFishingAction");
  const message = page.locator("#message");
  const enter = async () => {
    await start().click();
    await expect(action).toHaveAttribute("data-phase", "idle");
    await expect(action).toBeVisible();
  };
  const stock = () =>
    page.evaluate(
      ({ key, lootItems }) => {
        const { survival } = JSON.parse(localStorage.getItem(key) ?? "null");
        return lootItems.map((item) => survival.stock[item] ?? 0);
      },
      { key, lootItems },
    );
  await enter();
  return { action, message, enter, key, stock };
}

test("Early reeling explains what to wait for without restarting the cast", async ({
  page,
}) => {
  const { action, message, stock } = await atIceFishingHole(page);
  const before = await stock();
  await action.click();
  await expect(action).toHaveAttribute("data-phase", "waiting");
  await action.click();
  await expect(message).toHaveText(
    "Wait for the float to dip before reeling in.",
  );
  await expect(action).toHaveAttribute("data-phase", "waiting");
  expect(await stock()).toEqual(before);
});

test("A missed bite keeps the same line cast and the next catch saves once", async ({
  page,
}) => {
  test.setTimeout(75_000);
  const { action, message, enter, stock } = await atIceFishingHole(page);
  const before = await stock();
  await action.click();
  await expect(message).toHaveText(
    "The fish got away. Your line is still cast.",
    {
      timeout: 20_000,
    },
  );
  await expect(action).toHaveAttribute("data-phase", "waiting");
  expect(await stock()).toEqual(before);
  await page
    .locator('#iceFishingAction[data-phase="bite"]')
    .click({ timeout: 20_000 });
  await expect(message).toHaveText(/^Caught .+\.$/);
  const delta = async () =>
    (await stock()).map((count, i) => count - before[i]);
  await expect.poll(async () => (await delta()).sort(), { timeout: 10_000 })
    .toEqual([0, 0, 0, 1]);
  const after = await stock();
  await page.goto("/");
  await enter();
  expect(await stock()).toEqual(after);
});

test("Leaving the fishing hole cancels the line and reports why", async ({
  page,
}) => {
  const { action, message } = await atIceFishingHole(page);
  await expect(action).toHaveText("E · Cast line");
  await page.keyboard.press("e");
  await expect(action).toHaveAttribute("data-phase", "waiting");
  await page.keyboard.down("s");
  try {
    await expect(action).toBeHidden();
  } finally {
    await page.keyboard.up("s");
  }
  await expect(message).toHaveText("Fishing canceled: you moved out of reach.");
  await expect(action).toHaveAttribute("aria-keyshortcuts", "E");
});

test.describe("Touch fishing", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("Fishing offers a clear tap action and a 44px touch target", async ({
    page,
  }) => {
    const { action, message } = await atIceFishingHole(page);
    await expect(action).toHaveText("Cast line");
    const box = await action.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
    await action.tap();
    await expect(action).toHaveAttribute("data-phase", "waiting");
    // This is a game-clock event, not a wall-clock performance check.
    await expect(action).toHaveAttribute("data-phase", "bite", {
      timeout: 20_000,
    });
    await expect(action).toHaveText("Reel in!");
    await action.tap();
    await expect(message).toHaveText(/^Caught .+\.$/);
  });
});

for (const rejected of [[1, 2], [1], [2]]) {
  test(`Fishing catch writes: recover when attempt(s) ${rejected.join(", ")} fail`, async ({
    page,
  }) => {
    const { action, enter, key, message, stock } = await atIceFishingHole(page);
    const before = await stock();
    await action.click();
    await page.evaluate(
      ({ key, lootItems, before, rejected }) => {
        const hud = document.getElementById("message");
        if (!hud) throw new Error("Missing catch HUD");
        const observer = new MutationObserver(() => {
          if (hud.textContent?.includes("only in the current tab")) {
            Reflect.set(window, "sawFishingSaveWarning", true);
          }
        });
        observer.observe(hud, { childList: true });
        const native = Storage.prototype.setItem;
        const denied = new Set<number>();
        Reflect.set(window, "restoreFishingStorage", () => {
          Storage.prototype.setItem = native;
        });
        Storage.prototype.setItem = function (entry, value) {
          if (this === localStorage && entry === key) {
            const { survival } = JSON.parse(value);
            if (
              lootItems.some(
                (id, index) => (survival.stock[id] ?? 0) > before[index],
              )
            ) {
              // The pickup receipt is painted just before the arrival write.
              // Keep blocking this phase even if a periodic save runs as well.
              const phase = document.querySelector("#pickupList li") ? 2 : 1;
              if (rejected.includes(phase)) {
                denied.add(phase);
                Reflect.set(window, "fishingCatchDenials", [...denied]);
                throw new DOMException(
                  "Test checkpoint denied",
                  "QuotaExceededError",
                );
              }
            }
          }
          native.call(this, entry, value);
        };
      },
      { key, lootItems, before, rejected },
    );

    await page.locator('#iceFishingAction[data-phase="bite"]').click({
      timeout: 20_000,
    });
    await expect(page.locator("#pickupList li")).toContainText("×1");
    expect(
      await page.evaluate(() => Reflect.get(window, "fishingCatchDenials")),
    ).toEqual(rejected);
    if (rejected.length === 2) {
      expect(await stock()).toEqual(before);
      await expect(message).toHaveText(
        /^Caught .+\. This change is only in the current tab\..+save again before leaving\./,
        { timeout: 1500 },
      );
      await page.evaluate(() => Reflect.get(window, "restoreFishingStorage")());
      await page.locator("#saveFarm").click();
      await expect(message).toHaveText("Survival progress saved.");
    } else {
      await expect(message).toHaveText(/^Caught .+\.$/);
    }

    expect(
      await page.evaluate(() =>
        Boolean(Reflect.get(window, "sawFishingSaveWarning")),
      ),
    ).toBe(rejected.includes(1));
    const after = await stock();
    expect(after.map((count, i) => count - before[i]).sort()).toEqual([
      0, 0, 0, 1,
    ]);
    await page.goto("/");
    await enter();
    await page.locator("#saveFarm").click();
    expect(await stock()).toEqual(after);
  });
}

test("The idle ice fishing action follows live touch capability without recasting", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Verifies live pointer changes through CDP.");
  const { action, stock } = await atIceFishingHole(page);
  const before = await stock();
  await expect(action).toHaveText("E · Cast line");
  const cdp = await page.context().newCDPSession(page);
  try {
    for (const enabled of [true, false]) {
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled });
      await expect
        .poll(() => page.evaluate(() => matchMedia("(any-pointer: coarse)").matches))
        .toBe(enabled);
      await expect(action).toHaveText(enabled ? "Cast line" : "E · Cast line");
      await expect(action).toHaveAttribute("data-phase", "idle");
    }
  } finally {
    await cdp.detach();
  }
  expect(await stock()).toEqual(before);
  await page.keyboard.press("e");
  await expect(action).toHaveAttribute("data-phase", "waiting");
  await expect(action).toHaveText("Waiting for a bite…");
});
