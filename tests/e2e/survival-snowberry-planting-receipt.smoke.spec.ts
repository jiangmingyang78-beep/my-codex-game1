import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const cutting = "cailiao-0031";
test("Planting a Snowberry Cutting names the actual new bush", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ slot, cutting }) => {
      const checkpoint = JSON.parse(localStorage.getItem(slot)!);
      checkpoint.survival.stock[cutting] = 2;
      checkpoint.survival.quickbar[1] = cutting;
      localStorage.setItem(slot, JSON.stringify(checkpoint));
    },
    { slot, cutting },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const seed = page
    .locator("#quickSlots")
    .getByRole("button", { name: /Snowberry Cutting/ });
  await seed.click();
  const box = (await page.locator("#game").boundingBox())!;
  await page.mouse.click(
    box.x + box.width / 2,
    box.y + (128 * box.height) / 224,
    { button: "right" },
  );
  await expect(page.locator("#message")).toHaveText(
    "Planted Snowberry Bush. Water and fertilizer help it grow faster.",
  );
  const read = () =>
    page.evaluate(
      ({ slot, cutting }) => {
        const { survival } = JSON.parse(localStorage.getItem(slot)!);
        return {
          remaining: survival.stock[cutting],
          planted: survival.plants.filter(
            (row: unknown[]) =>
              row[0] === "snow_berry_bush" && row[1] === 5 && row[2] === 17,
          ).length,
        };
      },
      { slot, cutting },
    );
  await expect.poll(read).toEqual({ remaining: 1, planted: 1 });
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  expect(await read()).toEqual({ remaining: 1, planted: 1 });
});
