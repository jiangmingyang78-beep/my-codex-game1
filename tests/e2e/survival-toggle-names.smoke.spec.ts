import { expect, test } from "./browser-fixture";

for (const [id, name, startsOn, saved] of [
  ["autoAttack", "Auto-attack", true, true],
  ["shake", "Screen shake", true, false],
  ["motion", "Reduced motion", false, true],
] as const) {
  test(`Survival's ${name} has a stable keyboard and accessibility label`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/survival.html?renderer=canvas");
    const control = page.locator(`#${id}`);
    const byName = page.getByRole("button", { name, exact: true });
    const visualLabel = (on: boolean) => `${name} ${on ? "on" : "off"}`;
    await expect(control).toHaveText(visualLabel(startsOn));
    await expect(control).toHaveAttribute("aria-pressed", String(startsOn));
    await expect(control).toHaveAccessibleName(name);
    await byName.focus();
    await page.keyboard.press("Space");
    await expect(byName).toBeFocused();
    await expect(byName).toHaveAttribute("aria-pressed", String(!startsOn));
    await expect(byName).toHaveText(visualLabel(!startsOn));
    await expect(byName).toHaveAccessibleName(name);
    await page.reload();
    await expect(byName).toHaveAttribute(
      "aria-pressed",
      String(saved ? !startsOn : startsOn),
    );
  });
}
