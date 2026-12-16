import { launchAdventure } from "./launch";
import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("An early New Game click waits through a slow first load", async ({
  page,
}) => {
  let releaseAsset = () => {};
  const gate = new Promise<void>((resolve) => {
    releaseAsset = resolve;
  });
  let requestSeen = false;
  await page.route("**/assets/tiles/snow.png", async (route) => {
    requestSeen = true;
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await launchAdventure(page);
    await button(page, "New Game").click();
    await expect.poll(() => requestSeen).toBe(true);
    // Exceed the regular five-second handoff while a real boot asset is pending.
    await page.waitForTimeout(5600);
    await expect(page.getByRole("region", { name: "Game error" })).toHaveCount(
      0,
    );
  } finally {
    releaseAsset();
  }
  await expect(button(page, "Pause")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/Objective: /).first()).toBeVisible();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
});

test("A stalled warm handoff still times out and can return to title", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.waitForFunction(() => {
    const Phaser = Reflect.get(window, "Phaser");
    const systems = Phaser?.Scenes?.Systems?.prototype;
    if (systems && !Reflect.get(window, "warmTitleProbe")) {
      const probe = { ready: false, blocked: 0 };
      Reflect.set(window, "warmTitleProbe", probe);
      const step = systems.step;
      systems.step = function (...args: unknown[]) {
        const result = step.apply(this, args);
        if (this.settings.key === "Title") probe.ready = true;
        return result;
      };
    }
    return Reflect.get(window, "warmTitleProbe")?.ready === true;
  });
  await page.evaluate(() => {
    const Phaser = Reflect.get(window, "Phaser");
    const plugin = Phaser.Scenes.ScenePlugin.prototype;
    const start = plugin.start;
    plugin.start = function (key: string, ...args: unknown[]) {
      if (this.key === "Title" && key === "Game") {
        Reflect.get(window, "warmTitleProbe").blocked++;
        return this;
      }
      return start.call(this, key, ...args);
    };
  });
  await button(page, "New Game").click();
  const error = page.getByRole("region", { name: "Game error" });
  await expect(error).toBeVisible({ timeout: 9000 });
  expect(
    await page.evaluate(() => Reflect.get(window, "warmTitleProbe").blocked),
  ).toBe(1);
  await error.getByRole("button", { name: "Return to title" }).click();
  await expect(adventure(page)).toBeVisible();
});
