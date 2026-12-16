import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Outpost journal shows how many mirror lamps are lit and when the room brightens", async ({
  page,
}) => {
  const changes = Object.fromEntries(
    [1, 2].map((index) => [
      `blackened_outpost_lamp_${index}`,
      { lit: true, opened: false },
    ]),
  );
  await restore(page, {
    elapsed: 85,
    weather: "clear",
    hero: { x: 2503.5, y: 1143.5, light: 100, invulnerableSec: 60 },
    changes,
  });
  const lamp = page.getByRole("button", {
    name: /Light the brass mirror lamp/,
  });
  await expect(lamp).toBeVisible();
  const pause = button(page, "Pause");
  const topic = page.getByText("Current region", { exact: true });
  await pause.click();
  await topic.click();
  const region = topic.locator("..");
  await expect(
    region.getByRole("heading", { name: "Blackened Northern Outpost" }),
  ).toBeVisible();
  await expect(region).toContainText(
    "2 of 3 mirror lamps lit. Light the remaining lamp to see farther.",
  );

  await button(page, "Resume").click();
  await lamp.click();
  await expect(lamp).toBeHidden();
  await pause.click();
  await expect(region).toContainText(
    "3 of 3 mirror lamps lit. Your light reaches farther here.",
  );
  await expect(
    region.getByText(
      "3 of 3 mirror lamps lit. Your light reaches farther here.",
    ),
  ).toBeVisible();
  await expect(region).not.toContainText("Light the remaining lamp");
});
