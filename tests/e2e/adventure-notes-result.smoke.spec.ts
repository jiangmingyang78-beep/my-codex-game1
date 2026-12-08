import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const noteId = "first_ember_seal";
const noteTitle = "The Ember Seal's Warmth";

test("Adventure results distinguish saved camp notes from this run", async ({
  page,
}) => {
  test.setTimeout(95_000);
  await page.addInitScript((note) => {
    const key = "emberwood-torch:meta:v1";
    if (localStorage.getItem(key) === null)
      localStorage.setItem(
        key,
        JSON.stringify({
          schemaVersion: 1,
          notes: [note],
          settledRunIds: ["an-earlier-adventure"],
        }),
      );
  }, noteId);
  await restore(page, {
    elapsed: 310,
    weather: "clear",
    hero: { x: 472, y: 408, hp: 1, light: 0, darknessDamageSec: 4 },
  });

  const result = page.getByRole("region", { name: "Run results" });
  await expect(
    result.getByText("Your torch went out and the darkness swallowed you."),
  ).toBeVisible({ timeout: 20_000 });
  await expect(result.getByText(`Camp notes (all runs): ${noteTitle}`)).toBeVisible();
  await expect(result.getByText("Enemies defeated since loading")).toBeVisible();

  const startNew = result.getByRole("button", {
    name: "Start a new Adventure",
    exact: true,
  });
  await startNew.click();
  await button(page, "Pause").click({ timeout: 18_000 });
  const notes = page.getByText("Camp notes (1)", { exact: true });
  await notes.click();
  await expect(page.getByText(noteTitle, { exact: true })).toBeVisible();

  const savedNotes = await page.evaluate(() => {
    const meta = JSON.parse(localStorage.getItem("emberwood-torch:meta:v1")!);
    return meta.notes;
  });
  expect(savedNotes).toEqual([noteId]);
});
