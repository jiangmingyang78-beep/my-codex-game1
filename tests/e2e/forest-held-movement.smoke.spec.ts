import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Forest Edge repeats the latest held direction and falls back on release", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await expect(page.locator(".forest-map canvas")).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.keyboard.press("ArrowLeft");
  const snapshot = () =>
    page.evaluate((key) => {
      window.dispatchEvent(new Event("pagehide"));
      const { player, minute } = JSON.parse(localStorage.getItem(key)!);
      return { player, minute };
    }, slot);

  const origin = (await snapshot()).player;
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowLeft");
  const both = await snapshot();
  expect(both.player).toEqual(origin);
  await page.clock.runFor(120);
  const left = await snapshot();
  expect(left.player).toEqual({ x: origin.x - 1, y: origin.y });
  await page.keyboard.down("ArrowRight"); // OS repeat must not take precedence.
  await page.clock.runFor(120);
  expect((await snapshot()).player).toEqual({
    x: origin.x - 2,
    y: origin.y,
  });
  await page.keyboard.up("ArrowLeft");
  await page.clock.runFor(120);
  expect((await snapshot()).player).toEqual(left.player);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  const stopped = await snapshot();
  await page.clock.runFor(360);
  expect(await snapshot()).toEqual(stopped);
  await page.keyboard.up("ArrowRight");
});

test("Forest Edge idle movement polls do not copy the held-key set", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await expect(page.locator(".forest-map canvas")).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  const capture = await page.evaluateHandle(() => {
    const inherited = Array.from;
    let copies = 0;
    Array.from = new Proxy(inherited, {
      apply(target, self, args) {
        if (
          args[0] instanceof Set &&
          new Error().stack?.includes("forestEdge-")
        ) {
          copies++;
        }
        return Reflect.apply(target, self, args);
      },
    });
    return () => {
      Array.from = inherited;
      return copies;
    };
  });
  await page.clock.runFor(2880);
  expect(await capture.evaluate((read) => read())).toBe(0);
});
