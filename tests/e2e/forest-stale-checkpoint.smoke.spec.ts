import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
const conflict = /The saved expedition changed in another tab/;

function savedBytes(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), slot);
}

for (const path of ["autosave", "restart", "inherit"] as const) {
  test(`Forest Edge stale-tab ${path} preserves the newer expedition`, async ({
    page,
    context,
  }) => {
    await page.goto("/forest-edge.html");
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(
      page.getByText("Progress saved on this device."),
    ).toBeVisible();
    await page.evaluate((key) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      Object.assign(save, {
        day: 15,
        minute: 600,
        player: { x: 20, y: 15 },
        crops: 4,
        food: 3,
      });
      save.water.pools.north.nursery = true;
      localStorage.setItem(key, JSON.stringify(save));
    }, slot);
    await page.reload();
    const other = await context.newPage();
    await other.goto("/forest-edge.html");
    const clock = other.locator(".forest-clock");
    await expect(clock).toContainText("Day 15 · 10:00");
    const old = await savedBytes(other);
    await page
      .getByRole("button", { name: "Harvest the garden", exact: true })
      .click();
    await expect
      .poll(async () => JSON.parse((await savedBytes(page))!).food)
      .toBe(7);
    const latest = await savedBytes(page);
    expect(latest).not.toBe(old);
    await expect(clock).toContainText("Day 15 · 10:00");

    if (path === "autosave") {
      await other.keyboard.press("ArrowLeft");
      await expect(clock).toContainText("Day 15 · 10:05");
    } else if (path === "restart") {
      await other.getByRole("button", { name: "Restart", exact: true }).click();
      await other
        .getByRole("button", { name: "Restart expedition", exact: true })
        .click();
    } else {
      await other
        .getByRole("button", {
          name: "Leave a landmark and start the next expedition",
        })
        .click();
      const modal = other.getByRole("dialog");
      const start = modal.getByRole("button", {
        name: "Start new expedition with legacy",
      });
      await start.click();
      await expect(modal.getByRole("alert")).toContainText(conflict);
      await expect(start).toBeDisabled();
      await modal
        .getByRole("button", { name: "Keep current expedition" })
        .click();
    }
    await expect(
      other
        .getByRole("complementary", { name: "Expedition supplies and actions" })
        .getByText(conflict),
    ).toBeVisible();
    if (path !== "autosave")
      await expect(clock).toContainText("Day 15 · 10:00");
    expect(await savedBytes(other)).toBe(latest);
    await other.reload();
    await expect(clock).toContainText("Day 15");
    await expect(
      other.getByText("Progress saved on this device."),
    ).toBeVisible();
    expect(await savedBytes(other)).toBe(latest);

    if (path === "inherit") {
      await other
        .getByRole("button", {
          name: "Leave a landmark and start the next expedition",
        })
        .click();
      await other
        .getByRole("button", { name: "Start new expedition with legacy" })
        .click();
      await expect(clock).toContainText("Day 1 · 08:00");
      await other.keyboard.press("ArrowLeft");
      await expect
        .poll(async () => JSON.parse((await savedBytes(other))!).minute)
        .toBe(485);
      expect(JSON.parse((await savedBytes(other))!).water.legacy.kind).toBe(
        "nursery-north",
      );
    }
  });
}
