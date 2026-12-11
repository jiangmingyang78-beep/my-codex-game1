import { expect, test } from "./browser-fixture";

test("Chalkband Isopod crawls in the real low cavern, pauses with reduced motion, and is absent on the high shelf", async ({ page }) => {
  const key = "emberwood:forest-edge:v1";
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const restore = async (day: number, x: number, y: number) => {
    await page.evaluate(({ key, day, x, y }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      Object.assign(state, { day, minute: 420, player: { x, y }, night: null });
      state.water.chamber.visit = null;
      state.water.chamber.known = true;
      state.water.chamber.rope = true;
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, day, x, y });
    await page.reload();
  };
  const canvas = page.locator(".forest-map canvas");
  const marker = () => canvas.evaluate((node: HTMLCanvasElement) => {
    const data = node.getContext("2d")!.getImageData(354, 243, 17, 6).data;
    for (let i = 0; i < data.length; i += 4)
      if (data[i] === 212 && data[i + 1] === 203 && data[i + 2] === 180)
        return (i / 4) % 17;
    return -1;
  });
  await restore(4, 30, 20);
  await page.getByRole("button", { name: "Enter through the exposed arch" }).click();
  await expect(page.getByText("Underriver Cavern · Mud floor")).toBeVisible();
  const before = await page.evaluate((key) => localStorage.getItem(key), key);
  const seen = new Set<number>();
  await expect.poll(async () => {
    const position = await marker();
    if (position >= 0) seen.add(position);
    return seen.size;
  }, { timeout: 7000, intervals: [110, 180, 200] }).toBeGreaterThan(1);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(before);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(marker).toBe(4);
  await page.reload();
  await expect(page.getByText("Underriver Cavern · Mud floor")).toBeVisible();
  await expect.poll(marker).toBe(4);
  await restore(7, 26, 13);
  await page.getByRole("button", { name: "Descend the well with the rope" }).click();
  await expect(page.getByText("Underriver Cavern · High shelf")).toBeVisible();
  expect(await marker()).toBe(-1);
});
