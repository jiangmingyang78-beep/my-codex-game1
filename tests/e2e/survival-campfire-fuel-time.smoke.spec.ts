import { expect, test } from "./browser-fixture";

const scenarios = [
  { weather: "clear", windbreak: false, drain: 0.55, fuel: 40 },
  { weather: "blizzard", windbreak: false, drain: 0.7975, fuel: 40 },
  { weather: "blizzard", windbreak: true, drain: 0.5995, fuel: 40 },
  { weather: "clear", windbreak: false, drain: 0, fuel: 40 },
  { weather: "clear", windbreak: false, drain: 0.55, fuel: 0 },
] as const;

for (const setup of scenarios) {
  test(`The campfire F1 forecast follows ${setup.weather}, windbreak=${setup.windbreak}, drain=${setup.drain}, fuel=${setup.fuel}`, async ({
    page,
  }) => {
    const epoch = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: epoch });
    if (setup.drain === 0) {
      await page.route("**/survival-balance.json", (route) =>
        route.fulfill({ json: { fuelConsumptionMultiplier: 0 } }),
      );
    }
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const saveWorld = page.locator("#saveFarm");
    await saveWorld.click();
    await page.goto("/env.json");
    const key = await page.evaluate(({ weather, fuel, windbreak }) => {
      const slot = Object.keys(localStorage).find((id) =>
        /^emberwood-survival-1:g\d+-52$/.test(id),
      );
      if (!slot) throw new Error("Missing disposable Survival world");
      const raw = localStorage.getItem(slot);
      if (!raw) throw new Error("Missing seed 52 checkpoint");
      const snapshot = JSON.parse(raw);
      Object.assign(snapshot.survival, {
        age: 20,
        fuel,
        weather: { weatherId: weather, remainingSec: 70 },
        campProjects: windbreak ? { windHearth: { stone: 6, wood: 2 } } : {},
      });
      localStorage.setItem(slot, JSON.stringify(snapshot));
      return slot;
    }, setup);
    // Freeze on the inert document, before the measured world schedules any frames.
    await page.clock.pauseAt(epoch + 60_000);
    await page.goto("/survival.html");
    // Coordinates can appear before the first frame places the camera.
    // Wait for the campfire pixel too, within the same clock and timeout.
    const game = page.locator("#game");
    const fireX = 208;
    await expect.poll(async () => {
      await page.clock.runFor(64);
      const coordinates = await page.locator("#mapCoordinates").textContent();
      const painted = await game.evaluate((canvas: HTMLCanvasElement, x) => {
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Missing Survival 2D context");
        return context.getImageData(x, canvas.height / 2, 1, 1).data[3] > 0;
      }, fireX);
      return { coordinates, painted };
    }).toEqual({ coordinates: "5, 16", painted: true });
    const canvas = await game.boundingBox();
    if (!canvas) throw new Error("Missing Survival canvas");
    await page.mouse.move(
      canvas.x + (fireX * canvas.width) / 384,
      canvas.y + canvas.height / 2,
    );
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(
      details.getByRole("heading", { name: /campfire/i }),
    ).toBeVisible();
    const timeLabel = details.getByText("Fuel time", { exact: true });
    const time = timeLabel.locator("xpath=following-sibling::dd[1]");
    if (setup.fuel === 0) {
      await expect(details).toContainText("0 / 240");
      await expect(timeLabel).toHaveCount(0);
      return;
    }
    if (setup.drain === 0) {
      await expect(time).toHaveText("No passive fuel use");
      await expect(details).toContainText("40 / 240");
      return;
    }

    await expect(time).toHaveText(/^~\d+ s at current rate$/);
    const checkpoint = () =>
      page.evaluate((slot): { fuel: number; age: number } => {
        document.querySelector<HTMLButtonElement>("#saveFarm")!.click();
        const raw = localStorage.getItem(slot);
        if (!raw) throw new Error("Missing saved fuel");
        const { fuel, age } = JSON.parse(raw).survival;
        return { fuel, age };
      }, key);
    const before = await checkpoint();
    await page.clock.runFor(2_300);
    const after = await checkpoint();
    expect(after.age).toBeGreaterThan(before.age + 2);
    const actual = (before.fuel - after.fuel) / (after.age - before.age);
    expect(actual).toBeCloseTo(setup.drain, 3);
    const estimate = Number((await time.textContent())?.match(/\d+/)?.[0]);
    expect(
      Math.abs(estimate - Math.ceil(after.fuel / actual)),
    ).toBeLessThanOrEqual(1);
  });
}
