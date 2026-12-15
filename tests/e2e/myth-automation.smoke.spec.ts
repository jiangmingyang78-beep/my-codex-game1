import type { Page } from "@playwright/test";
import { attachTiming, stressTransitions } from "./transition-timing";
import { expect, test } from "./browser-fixture";

async function seedCamp(page: Page, scenario: "altar" | "wards" | "altar-inspection") {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const key = "emberwood-survival-1:g6-52";
  await page.evaluate(({ key, scenario }) => {
    const saved = JSON.parse(localStorage.getItem(key)!);
    const world = saved.survival;
    if (scenario !== "wards") {
      Object.assign(world.builds, {
        "854": "jianzhu-0012",
        "804": "jianzhu-0001",
        "754": "jianzhu-0020",
        "753": "jianzhu-0012",
      });
      world.myth.facilitiesByTile = { "4,15": { id: "agni_altar" } };
      Object.assign(world.facilityStates, {
        "854": { hp: 40, direction: "input", stock: { "cailiao-0006": 2 } },
        "754": { hp: 100, progress: scenario === "altar" ? 11.5 : 3, job: "working", offeringIndex: 0, stock: {} },
        "753": { hp: 40, direction: "output", stock: { "cailiao-0053": 99 } },
      });
    } else {
      Object.assign(world.stock, {
        "cailiao-0002": 10,
        "cailiao-0005": 0,
        "cailiao-0009": 2,
        "cailiao-0010": 4,
        "cailiao-0055": 1,
      });
      world.campProjects.wellhead = { wood: 6, stone: 5 };
      Object.assign(world.builds, { "804": "jianzhu-0022", "808": "jianzhu-0022" });
      world.myth.facilitiesByTile = {
        "4,16": { id: "torii_ward", wardExpiresDay: 0 },
        "8,16": { id: "torii_ward", wardExpiresDay: 12 },
      };
    }
    localStorage.setItem(key, JSON.stringify(saved));
  }, { key, scenario });
  if (scenario === "altar-inspection") {
    // Freeze on the inert document, before the loaded world can start producing.
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 60_000);
  }
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  return async () => {
    await page.locator("#saveFarm").click();
    return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, key);
  };
}

async function clickCell(page: Page, dx: number, dy: number, button: "left" | "right" = "left") {
  const box = (await page.locator("#game").boundingBox())!;
  await page.mouse.click(
    box.x + (192 + dx) * box.width / 384,
    box.y + (112 + dy) * box.height / 224,
    { button },
  );
}

async function inspectCell(page: Page, dx: number, dy: number) {
  const box = (await page.locator("#game").boundingBox())!;
  await page.mouse.move(
    box.x + (192 + dx) * box.width / 384,
    box.y + (112 + dy) * box.height / 224,
  );
  await page.keyboard.press("F1");
  return page.getByRole("complementary", { name: "World details" });
}

test("Torii inspection previews the offering and shows the last protected day", async ({ page }) => {
  const read = await seedCamp(page, "wards");
  const details = await inspectCell(page, -16, 0);
  await expect(details).toContainText("Torii Ward");
  await expect(details).toContainText("Inactive · Offer Ofuda Talisman ×1");
  expect((await read()).stock["cailiao-0055"]).toBe(1);
  await page.keyboard.press("Escape");
  await clickCell(page, -16, 0);
  await expect(page.locator("#message")).toHaveText("The Ofuda has consecrated the Torii Ward.");
  await inspectCell(page, -16, 0);
  await expect(details).toContainText("Active through Day 11 · 3-tile radius");
  expect((await read()).stock["cailiao-0055"]).toBe(0);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await inspectCell(page, -16, 0);
  await expect(details).toContainText("Active through Day 11 · 3-tile radius");
});

test("Agni altar inspection ends its aura when production finishes", async ({ page }) => {
  const readCamp = await test.step("ci:boot", () => seedCamp(page, "altar-inspection"));
  const samples: object[] = [];
  const read = async () => {
    const world = await readCamp();
    const { job, progress } = world.facilityStates["754"];
    samples.push({ wall: Date.now(), simulation: world.age, job, progress });
    return world;
  };
  // Draw the loaded map before targeting a tile with F1.
  await page.clock.runFor(100);
  const details = await inspectCell(page, -16, -16);
  await expect(details).toContainText("Agni Altar");
  await expect(details).toContainText("Active within 6 tiles");
  await stressTransitions(page);
  try {
    await test.step("ci:altar-completion", async () => {
      // Each frame advances at most 35 ms. Stay below that cap and check
      // the final 250 ms production tick before the full output chest blocks delivery.
      const frameMs = 32;
      for (let ms = 0; ms < 8_800; ms += frameMs) await page.clock.fastForward(frameMs);
      expect((await read()).facilityStates["754"]).toMatchObject({ job: "working", progress: 11.75 });
      await expect(details).toContainText("Active within 6 tiles");
      // Cross completion and allow the 250 ms details refresh to run.
      await page.clock.runFor(500);
      expect((await read()).facilityStates["754"]).toMatchObject({ job: "ready", progress: 12 });
    }, { timeout: 25_000 });
    await expect(details).toContainText("Inactive · Only while processing");
  } finally {
    await attachTiming("altar-transitions", samples);
  }
});

test("the altar holds Sacred Ash through reload and allows manual collection", async ({ page }) => {
  const read = await seedCamp(page, "altar");
  await expect.poll(async () => (await read()).facilityStates["754"].job).toBe("ready");
  expect((await read()).facilityStates["753"].stock["cailiao-0053"]).toBe(99);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await clickCell(page, -16, -16);
  const collect = page.getByRole("button", { name: "Collect Sacred Ash ×1" });
  await expect(collect).toBeVisible();
  await collect.click();
  await page.locator("#closePack").click();
  const world = await read();
  expect(world.stock["cailiao-0053"]).toBe(1);
  expect(world.facilityStates["754"].job).toBeUndefined();
  expect(world.facilityStates["854"].stock["cailiao-0006"]).toBe(2);
});

test("a repaired well unlocks Baoli and an offered Ofuda powers Torii coverage after reload", async ({ page }) => {
  const read = await seedCamp(page, "wards");
  await clickCell(page, -16, 0);
  await expect(page.locator("#message")).toHaveText("The Ofuda has consecrated the Torii Ward.");
  await page.keyboard.press("5");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="baoli_stepwell"]').click();
  await clickCell(page, 16, 16, "right");
  await expect(page.locator("#message")).toHaveText("Built Baoli Stepwell.");
  await expect.poll(async () => (await read()).stock["cailiao-0005"]).toBe(6);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.keyboard.press("g");
  await page.keyboard.press("g");
  await expect(page.locator("#coverageStatus")).toHaveAttribute("data-mode", "influence");
  const world = await read();
  expect(world.myth.facilitiesByTile["4,16"].wardExpiresDay).toBe(12);
  expect(world.myth.facilitiesByTile["6,17"].id).toBe("baoli_stepwell");
  expect(world.stock["cailiao-0055"]).toBe(0);
});
