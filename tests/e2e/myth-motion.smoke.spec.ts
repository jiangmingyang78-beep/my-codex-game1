import { expect, test } from "./browser-fixture";

const path = "/survival.html?renderer=canvas";
const slot = "emberwood-survival-1:g6-52";

test("the same clearing remains visible at night with dimmer ambient light", async ({ page }) => {
  await page.goto(path);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  const canvas = page.locator("#game");
  const brightness = () => canvas.evaluate((element: HTMLCanvasElement) => {
    const { data } = element.getContext("2d")!.getImageData(24, 36, 100, 130);
    let total = 0;
    for (let i = 0; i < data.length; i += 4) total += data[i] + data[i + 1] + data[i + 2];
    return total / (data.length / 4);
  });
  async function enterAt(age: number, phase: RegExp) {
    await page.goto("/env.json");
    await page.evaluate(({ key, age }) => {
      const data = JSON.parse(localStorage.getItem(key)!);
      data.survival.age = age;
      data.survival.fuel = 0;
      data.survival.peacefulNight = true;
      data.survival.weather = { weatherId: "clear", remainingSec: 30 };
      localStorage.setItem(key, JSON.stringify(data));
    }, { key: slot, age });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#dayClock")).toHaveText(phase);
    await expect(canvas).toHaveAttribute("data-lighting", "lightGrid");
    await expect.poll(brightness).toBeGreaterThan(20);
    return brightness();
  }
  const day = await enterAt(60, /^Day /);
  const night = await enterAt(168, /^Long night /);
  expect(day - night).toBeGreaterThan(18);
});

test("open F9 follows a live system motion change until a game setting overrides it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(path);
  const button = page.locator("#motion");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  const atlas = page.getByRole("dialog", { name: "Texture and Lighting Showcase" });
  await page.keyboard.press("F9");
  await atlas.getByRole("combobox", { name: "Asset category" }).selectOption("Mythology");
  await atlas.getByRole("searchbox").fill("Parijata · Night");
  await expect(atlas.getByRole("status")).toHaveText("1/1");
  const frame = () => atlas.locator("canvas").evaluate((canvas: HTMLCanvasElement) =>
    Array.from(canvas.getContext("2d")!.getImageData(18, 4, 64, 64).data).join(","),
  );
  const moving = await frame();
  await expect.poll(frame).not.toBe(moving);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(350);
  const still = await frame();
  await page.waitForTimeout(600);
  expect(await frame()).toBe(still);

  await atlas.getByRole("button", { name: "Close" }).click();
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(button).toHaveAttribute("aria-pressed", "false");
});
