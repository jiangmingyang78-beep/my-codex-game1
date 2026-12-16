import { freezeBeforeLoad } from "./fixture-clock";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

async function start(page: Page) {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
}

async function load(
  page: Page,
  day: number,
  minute: number,
  x: number,
  y: number,
  rope = false,
) {
  await page.evaluate(
    ({ key, day, minute, x, y, rope }) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing disposable Forest Edge checkpoint");
      const state = JSON.parse(raw);
      state.day = day;
      state.minute = minute;
      state.player = { x, y };
      state.night =
        minute < 1080
          ? null
          : {
              wolf: [],
              deer: [],
              guard: false,
              damage: 0,
              bit: false,
              biteAt: 1440,
              pursuit: null,
            };
      state.water.chamber.known = true;
      state.water.chamber.rope = rope;
      state.water.chamber.visit = null;
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key, day, minute, x, y, rope },
  );
  await page.goto("/forest-edge.html");
}

test("Cavern forecast names the next opening and rolls over at midnight", async ({
  page,
}) => {
  await start(page);
  const gate = page.getByRole("button", {
    name: "Underriver Gate",
    exact: true,
  });
  await load(page, 3, 420, 30, 20);
  await expect(gate).toHaveAccessibleDescription(
    /Arch flooded · Next opening: Day 4$/,
  );
  await expect(
    page.getByRole("button", { name: "Enter through the exposed arch" }),
  ).toBeHidden();

  await load(page, 4, 420, 30, 20);
  await expect(gate).toHaveAccessibleDescription("~07:00 · Gate exposed");
  await page.keyboard.press("e");
  await expect(page.getByText("Underriver Cavern · Mud floor")).toBeVisible();

  await load(page, 6, 1435, 29, 20);
  await expect(gate).toHaveAccessibleDescription(
    /^~Day 7, 07:00 · Arch flooded · Next opening: Day 11 · Through night$/,
  );
});

test("The next high-water date does not promise entry without a rope or roots", async ({
  page,
}) => {
  await start(page);
  const well = page.getByRole("button", {
    name: "High-bank Well",
    exact: true,
  });
  await load(page, 5, 420, 26, 13);
  await expect(well).toHaveAccessibleDescription(
    "~07:00 · Float still low · High water: Day 7 (needs rope or roots)",
  );
  await load(page, 5, 420, 26, 13, true);
  await expect(well).toHaveAccessibleDescription(
    "~07:00 · Float still low · Next opening: Day 7",
  );
  await load(page, 7, 420, 26, 13, true);
  await expect(well).toHaveAccessibleDescription("~07:00 · Well accessible");
  await page.keyboard.press("e");
  await expect(page.getByText("Underriver Cavern · High shelf")).toBeVisible();
});

for (const [startMinute, forecast, arrival] of [
  [1280, "~23:35 · Gate exposed · Through night", { day: 6, minute: 1431 }],
  [
    1290,
    "~23:45 · Tide may change before arrival · Through night",
    { day: 7, minute: 420 },
  ],
  [
    1300,
    "~23:55 · Tide may change before arrival · Through night",
    { day: 7, minute: 430 },
  ],
] as const) {
  test(`Gate arrival preview during a long night walk from minute ${startMinute}`, async ({
    page,
  }) => {
    await start(page);
    // Start the control and night intervals together on a frozen clock.
    await freezeBeforeLoad(page);
    await load(page, 6, startMinute, 7, 16);
    const gate = page.getByRole("button", {
      name: "Underriver Gate",
      exact: true,
    });
    await expect(gate).toHaveAccessibleDescription(forecast);
    await gate.evaluate((button: HTMLButtonElement) => button.click());
    await page.clock.runFor(3300);
    const actual = await page.evaluate((slot) => {
      window.dispatchEvent(new PageTransitionEvent("pagehide"));
      const { day, minute, player } = JSON.parse(localStorage.getItem(slot)!);
      return { day, minute, player };
    }, key);
    expect(actual).toEqual({ ...arrival, player: { x: 30, y: 20 } });
    const enter = page.getByRole("button", {
      name: "Enter through the exposed arch",
    });
    if (arrival.day === 6) {
      await expect(enter).toBeVisible();
    } else {
      await expect(enter).toHaveCount(0);
      await expect(gate).toHaveAccessibleDescription(
        /Arch flooded · Next opening: Day 11$/,
      );
    }
  });
}
