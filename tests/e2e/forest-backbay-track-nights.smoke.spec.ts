import { expect, test } from "./browser-fixture";

test("The Backbay reports the recorded night of observed wolf and deer tracks", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const setTracks = async (lastWolf: number, lastDeer: number) => {
    await page.evaluate(
      ({ key, lastWolf, lastDeer }) => {
        const state = JSON.parse(localStorage.getItem(key) ?? "null");
        state.day = 11;
        state.minute = 568;
        state.player = { x: 31, y: 16 };
        state.night = null;
        Object.assign(state.water.bay, {
          laid: 7,
          load: 5,
          valve: "gather",
          shape: "gather",
          lastWolf,
          lastDeer,
        });
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key, lastWolf, lastDeer },
    );
    await page.reload();
    await expect(page.getByText(/Day 11 ·/)).toBeVisible();
    await page
      .getByRole("button", { name: "Inspect the drift line and animal signs" })
      .click();
  };
  const note = page.locator(".forest-log");
  await setTracks(10, 9);
  await expect(note).toContainText(
    "Wolf tracks from Night 10 cross the narrows.",
  );
  await expect(note).not.toContainText(/Deer tracks/);
  await setTracks(0, 9);
  await expect(note).toContainText(
    "Deer tracks from Night 9 run into the mud.",
  );
  await expect(note).not.toContainText(/Wolf tracks/);
  await setTracks(0, 0);
  await expect(note).not.toContainText(/tracks from Night/);
  await expect(note).toContainText("Birds feed along the shore.");
});
