import { advanceSurvival } from "./fixture-clock";
import { expect, test } from "./browser-fixture";
import { atIceFishingHole, lootItems } from "./survival-fishing-fixture";

test("Early reeling explains what to wait for without restarting the cast", async ({
  page,
}) => {
  const { action, message, stock } = await atIceFishingHole(page);
  const before = await stock();
  await expect(action).toHaveAttribute("aria-keyshortcuts", "E");
  await action.click();
  await expect(action).toHaveAttribute("data-phase", "waiting");
  expect(await action.getAttribute("aria-keyshortcuts")).toBeNull();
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
  expect(await action.getAttribute("aria-keyshortcuts")).toBeNull();
});

test.describe("Touch fishing", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("Fishing offers a clear tap action and a 44px touch target", async ({
    page,
  }) => {
    const { action, message } = await atIceFishingHole(page);
    await expect(action).toHaveText("Cast line");
    expect(await action.getAttribute("aria-keyshortcuts")).toBeNull();
    const box = await action.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
    await action.tap();
    await expect(action).toHaveAttribute("data-phase", "waiting");
    // Capture the live target on the first bite frame. Locator retries can
    // otherwise consume the short bite window on a busy runner.
    const bite = await page.waitForFunction(() => {
      const button = document.querySelector("#iceFishingAction");
      if (button?.getAttribute("data-phase") !== "bite") return false;
      const { x, y, width, height } = button.getBoundingClientRect();
      return { label: button.textContent, x: x + width / 2, y: y + height / 2 };
    }, undefined, { timeout: 20_000 });
    const target = await bite.jsonValue();
    expect(target.label).toBe("Reel in!");
    await page.touchscreen.tap(target.x, target.y);
    await expect(message).toHaveText(/^Caught .+\.$/);
  });
});

for (const rejected of [[1, 2], [1], [2]]) {
  test(`Fishing catch writes: recover when attempt(s) ${rejected.join(", ")} fail`, async ({
    page,
  }) => {
    const { action, enter, key, message, stock } = await atIceFishingHole(page, true);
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

    // Step through the live cast in intervals shorter than the 1.2s bite window.
    await test.step("ci:fishing-bite", async () => {
      for (let i = 0; i < 12; i++) {
        await advanceSurvival(page, 512);
        if ((await action.getAttribute("data-phase")) === "bite") break;
      }
      await expect(action).toHaveAttribute("data-phase", "bite");
      await action.click();
      await advanceSurvival(page, 800);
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
    await test.step("ci:fishing-reload", async () => {
      await page.goto("/env.json");
      await page.clock.resume();
      await enter();
      await page.locator("#saveFarm").click();
      expect(await stock()).toEqual(after);
    });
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
