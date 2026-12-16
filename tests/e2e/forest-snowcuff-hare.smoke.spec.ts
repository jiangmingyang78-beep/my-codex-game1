import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Snowcuff Hare browses beneath a southern pine without touching supplies", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1050);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(minute: number, player = { x: 6, y: 16 }) {
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        const night =
          minute >= 1080
            ? {
                wolf: [],
                deer: [],
                guard: false,
                bit: false,
                damage: 0,
                biteAt: 1439,
                pursuit: null,
              }
            : null;
        localStorage.setItem(
          slot,
          JSON.stringify({ ...state, minute, player, night }),
        );
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
  }

  const pose = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const chip = document.createElement("canvas").getContext("2d")!;
      chip.fillStyle = "#b57465";
      chip.fillRect(0, 0, 1, 1);
      chip.fillStyle = "rgba(19,32,48,.43)";
      chip.fillRect(0, 0, 1, 1);
      const eye = chip.getImageData(0, 0, 1, 1).data.join();
      const ctx = canvas.getContext("2d")!;
      const isEye = (x: number) =>
        ctx.getImageData(x, 322, 1, 1).data.join() === eye;
      if (isEye(394)) return "rest";
      if (isEye(397)) return "hop";
      if (isEye(396)) return "browse";
      return "absent";
    });

  await visit(1169);
  expect(await pose()).toBe("absent");
  await visit(1170);
  await expect.poll(pose).toBe("rest");
  await map.screenshot({ path: info.outputPath("snowcuff-night-map.png") });
  await page.clock.runFor(1600);
  expect(await pose()).toBe("rest");

  const supplies = () =>
    page.evaluate((key) => {
      const text = localStorage.getItem(key)!;
      const { player, wood, food, herbs, health, crops, cuts } =
        JSON.parse(text);
      return {
        player,
        wood,
        food,
        herbs,
        health,
        crops,
        cuts,
        named: /snowcuff/i.test(text),
      };
    }, slot);
  const before = await supplies();
  expect(before.named).toBe(false);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const observed = new Set<string>();
  for (let i = 0; i < 56 && observed.size < 3; i++) {
    await page.clock.runFor(125);
    observed.add(await pose());
  }
  expect([...observed].sort()).toEqual(["browse", "hop", "rest"]);
  expect(await supplies()).toEqual(before);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(1224);
  expect(await pose()).toBe("rest");
  await visit(1224, { x: 23, y: 20 });
  expect(await pose()).toBe("absent");
  await visit(1225);
  expect(await pose()).toBe("absent");
});
