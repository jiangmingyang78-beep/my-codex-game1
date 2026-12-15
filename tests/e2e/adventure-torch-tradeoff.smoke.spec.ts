import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const flareHint =
  "Flare widens your light and spends 5 extra fuel per second, even by day.";
const dimHint = "Dim narrows your light to save fuel at night.";

test("Adventure controls explain the torch trade-off and daytime fuel use", async ({
  page,
}) => {
  await restore(page, {
    camp: 1,
    elapsed: 30,
    weather: "clear",
    hero: { x: 472, y: 408, light: 45, hp: 6 },
  });
  const torch = page
    .locator("[data-hud-stat-label]")
    .filter({ hasText: /^Torch \d+/ });
  await expect(torch).toHaveText("Torch 45");
  await button(page, "Pause").click();
  const pause = page.getByRole("region", { name: "Pause menu" });
  await pause.getByText("Controls", { exact: true }).click();
  await expect(pause.getByText(flareHint, { exact: false })).toBeVisible({
    timeout: 2500,
  });
  await expect(pause.getByText(dimHint, { exact: false })).toBeVisible();
  await button(page, "Resume").click();

  await page.keyboard.press("f");
  const flare = page.getByText(/^Flare \(F\)/);
  await expect(flare).toBeVisible();
  await expect(flare).toBeHidden({ timeout: 22_000 });
  await expect(torch).toHaveText("Torch 30");
  await page.keyboard.press("g");
  await expect(page.getByText("Dimmed (G)")).toBeVisible();
  await expect(torch).toHaveText("Torch 30");
  await page.keyboard.press("g");
  await expect(page.getByText("Dimmed (G)")).toBeHidden();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = localStorage.getItem("emberwood-torch:run:v1");
        return raw ? (JSON.parse(raw).state.hero.light as number) : 0;
      }),
    )
    .toBeCloseTo(30, 6);
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(torch).toHaveText("Torch 30");
});

test("Eternal controls do not advertise Adventure torch stances", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await button(page, "Pause").click();
  const pause = page.getByRole("region", { name: "Pause menu" });
  await pause.getByText("Controls", { exact: true }).click();
  await expect(
    pause.getByText("WASD / Arrow keys", { exact: true }),
  ).toBeVisible();
  await expect(pause.getByText("Flare the torch")).toHaveCount(0);
  await expect(pause.getByText("Dim the torch")).toHaveCount(0);
  await expect(pause.getByText(flareHint, { exact: false })).toHaveCount(0);
});
