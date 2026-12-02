import { writeFile } from "node:fs/promises";
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "./browser-fixture";

export async function openWorld(page: Page, query = "") {
  await page.clock.install();
  await page.route("**/src/survival/main.js", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        "launchSurvivalEntry(run);",
        'launchSurvivalEntry(run); Reflect.set(window, "surfaceRun", run);',
      ),
    });
  });
  await page.goto(`/survival.html${query}`);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2_000));
}

export async function saveImages(
  info: TestInfo,
  images: Record<string, string>,
) {
  for (const [name, data] of Object.entries(images))
    await writeFile(
      info.outputPath(`${name}.png`),
      Buffer.from(data.split(",", 2)[1], "base64"),
    );
}
