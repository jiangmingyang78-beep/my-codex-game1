import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

test("South Hollow warns when a living bush occupies the cavern seed bed", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const setPatch = async (stage: string) => {
    await page.evaluate(
      ({ key, stage }) => {
        const state = JSON.parse(localStorage.getItem(key)!);
        Object.assign(state, {
          day: 7,
          minute: 480,
          night: null,
          player: { x: 29, y: 17 },
        });
        Object.assign(state.water.chamber, { seeds: true, planted: false });
        state.water.habitat.patches.south = { day: 5, stage };
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key, stage },
    );
    await page.reload();
  };
  const read = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).water, key);

  await setPatch("fruit");
  const blocked = page.getByRole("button", {
    name: "Plant the cavern seeds · South Hollow already has a living bush",
  });
  await expect(blocked).toBeVisible();
  await blocked.click();
  await expect(
    page.getByText(
      "A living bush already grows here. You kept the cavern seeds.",
    ),
  ).toBeVisible();
  expect((await read()).chamber.planted).toBe(false);
  expect((await read()).habitat.patches.south.stage).toBe("fruit");
  await page.getByRole("button", { name: /Harvest the wild fruit/ }).click();
  await page
    .getByRole("button", { name: "Plant the cavern seeds in South Hollow" })
    .click();
  await expect(
    page.getByText("You planted the cavern seeds in damp soil."),
  ).toBeVisible();
  await page.reload();
  expect((await read()).chamber.planted).toBe(true);
  expect((await read()).habitat.patches.south.stage).toBe("seed");
});
