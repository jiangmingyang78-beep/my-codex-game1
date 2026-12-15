import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const gate = "807";

async function seedGate(page: Page, open = false, x = 104) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ slot, gate, open, x }) => {
      const raw = localStorage.getItem(slot);
      if (!raw) throw new Error("Missing disposable gate save");
      const data = JSON.parse(raw);
      Object.assign(data.hero, { x, y: 264 });
      data.survival.builds[gate] = "jianzhu-0004";
      data.survival.open[gate] = open;
      localStorage.setItem(slot, JSON.stringify(data));
    },
    { slot, gate, open, x },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText(
    `${Math.floor(x / 16)}, 16`,
  );
}

test("Wooden Gate inspection follows the actual toggle and saved state", async ({
  page,
}) => {
  await seedGate(page);
  const details = page.getByRole("complementary", { name: "World details" });
  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Missing Survival canvas");
  const x = box.x + (208 * box.width) / 384;
  const y = box.y + box.height / 2;
  const inspect = async () => {
    await page.keyboard.press("1");
    await page.mouse.move(x, y);
    await page.keyboard.press("F1");
    await expect(
      details.getByRole("heading", { name: "Wooden Gate" }),
    ).toBeVisible();
  };
  const savedOpen = () =>
    page.evaluate(
      ({ slot, gate }) => {
        const raw = localStorage.getItem(slot);
        if (!raw) throw new Error("Missing gate save");
        return JSON.parse(raw).survival.open[gate];
      },
      { slot, gate },
    );

  await inspect();
  await expect(details).toContainText("Closed · Blocks movement");
  expect(await savedOpen()).toBe(false);
  await page.mouse.click(x, y);
  await expect(details).toContainText("Open · Walk through");
  await page.locator("#saveFarm").click();
  expect(await savedOpen()).toBe(true);

  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("6, 16");
  await inspect();
  await expect(details).toContainText("Open · Walk through");
  await page.mouse.click(x, y);
  await expect(details).toContainText("Closed · Blocks movement");
  await page.locator("#saveFarm").click();
  expect(await savedOpen()).toBe(false);
});

for (const open of [false, true]) {
  test(`A ${open ? "open" : "closed"} Wooden Gate keeps its real collision behavior`, async ({
    page,
  }) => {
    await seedGate(page, open);
    const coords = page.locator("#mapCoordinates");
    await page.keyboard.down("ArrowRight");
    try {
      if (open) {
        await expect
          .poll(async () => Number((await coords.innerText()).split(",")[0]))
          .toBeGreaterThanOrEqual(7);
      } else {
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              let frames = 36;
              const frame = () => {
                frames -= 1;
                if (frames > 0) requestAnimationFrame(frame);
                else resolve();
              };
              requestAnimationFrame(frame);
            }),
        );
        await expect(coords).toHaveText("6, 16");
      }
    } finally {
      await page.keyboard.up("ArrowRight");
    }
    await page.locator("#saveFarm").click();
    const x = await page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing saved position");
      return JSON.parse(raw).hero.x;
    }, slot);
    expect(x).toBeGreaterThan(104);
    if (open) expect(x).toBeGreaterThanOrEqual(112);
    else expect(x).toBeLessThan(112);
  });
}

test("an occupied open gate explains how to close it without trapping the player", async ({
  page,
}) => {
  await seedGate(page, true, 120);
  const act = async (offset: number) => {
    const canvas = page.locator("#game");
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Missing Survival canvas");
    const width = await canvas.evaluate((el: HTMLCanvasElement) => el.width);
    await page.mouse.click(
      box.x + (0.5 + offset / width) * box.width,
      box.y + box.height / 2,
    );
  };
  const expectSavedGate = async (value: boolean) => {
    await page.locator("#saveFarm").click();
    const saved = await page.evaluate(
      ({ slot, gate }) =>
        JSON.parse(localStorage.getItem(slot)!).survival.open[gate],
      { slot, gate },
    );
    expect(saved).toBe(value);
  };
  await act(0);
  await expect(page.locator("#message")).toHaveText(
    "Step out of the gate, then close it.",
  );
  await expectSavedGate(true);

  await page.goto("/env.json");
  await page.evaluate((slot) => {
    const data = JSON.parse(localStorage.getItem(slot)!);
    data.hero.x = 104;
    localStorage.setItem(slot, JSON.stringify(data));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("6, 16");
  await act(16);
  await expect(page.locator("#message")).toHaveText("The gate is closed.");
  await expectSavedGate(false);
});
