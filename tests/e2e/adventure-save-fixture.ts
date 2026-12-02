import type { Page } from "@playwright/test";
import { expect } from "./browser-fixture";

const key = "emberwood-torch:run:v1";
export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
export const adventure = (page: Page) => page.locator('[data-ocid="title.adventure_button"]');

type Fixture = {
  elapsed?: number;
  weather?: string;
  camp?: number;
  hero?: Record<string, number>;
  inventory?: Record<string, number>;
};

export async function restore(page: Page, fixture: Fixture, resume = true) {
  await page.goto("/");
  await adventure(page).click();
  await button(page, "New Game").click();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect.poll(() => page.evaluate((slot) => localStorage.getItem(slot), key)).not.toBeNull();
  const json = await page.evaluate(({ key, fixture }) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.state.hero, { x: 440, y: 408 }, fixture.hero);
    Object.assign(save.state.inventory, fixture.inventory);
    if (fixture.camp !== undefined) save.state.campLevel = fixture.camp;
    if (fixture.elapsed !== undefined) save.state.elapsedSec = fixture.elapsed;
    if (fixture.weather) save.state.weather = { weatherId: fixture.weather, remainingSec: 90 };
    return JSON.stringify(save);
  }, { key, fixture });
  await button(page, "Return to title").click();
  await adventure(page).click();
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Import Save").click();
  await (await chooser).setFiles({
    name: "survival-fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  if (resume) await button(page, "Continue Game").click();
}
