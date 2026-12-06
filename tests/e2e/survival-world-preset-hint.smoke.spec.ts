import { expect, test } from "./browser-fixture";

test("The world picker explains that seed and preset do not replace a saved world", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  const open = page.locator("#openWorld");
  const seed = page.locator("#seedInput");
  const preset = page.locator("#survivalPreset");
  const create = page.locator("#createWorld");
  const mode = page.locator("#gameMode");
  const world = page.locator("#worldSeed");
  const save = page.locator("#saveFarm");
  const hint = page.locator("#survivalSeedPresetHint");
  const enter = async (id: string, selection: string, label: string) => {
    await open.click();
    await expect(hint).toHaveText(
      "A seed with a saved world resumes it. Presets apply only to new worlds.",
    );
    await expect(preset).toHaveAccessibleDescription(
      /Presets apply only to new worlds\./,
    );
    await seed.fill(id);
    await preset.selectOption(selection);
    await create.click();
    await expect(world).toHaveText(`Seeds ${id}`, { timeout: 14_000 });
    await expect(mode).toHaveText(label);
    await save.click();
  };
  await enter("52", "cozy", "Cozy Hearth");
  await enter("53", "standard", "Survival");
  await enter("52", "standard", "Cozy Hearth");
  const savedChoices = await page.evaluate(() =>
    Object.fromEntries(
      Object.keys(localStorage)
        .filter((id) => /emberwood-survival-1:g\d+-(52|53)$/.test(id))
        .map((id) => {
          const { survival } = JSON.parse(localStorage.getItem(id)!);
          return [
            id.split("-").at(-1),
            [survival.cozyMode, survival.peacefulNight],
          ];
        }),
    ),
  );
  expect(savedChoices).toEqual({ 52: [true, true], 53: [false, false] });
});

test("The seed note stays readable in a narrow world picker", async ({
  page,
}) => {
  test.setTimeout(70_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  const hint = page.locator("#survivalSeedPresetHint");
  const dialog = page.locator("#worldDialog");
  await expect(hint).toBeVisible();
  await hint.scrollIntoViewIfNeeded();
  const [noteBox, dialogBox] = await Promise.all([
    hint.boundingBox(),
    dialog.boundingBox(),
  ]);
  expect(noteBox).not.toBeNull();
  expect(dialogBox).not.toBeNull();
  expect(noteBox!.x).toBeGreaterThanOrEqual(dialogBox!.x - 1);
  expect(noteBox!.x + noteBox!.width).toBeLessThanOrEqual(
    dialogBox!.x + dialogBox!.width + 1,
  );
});
