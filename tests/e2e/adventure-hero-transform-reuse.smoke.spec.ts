import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("stationary Adventure hero and shadow skip redundant Phaser transforms; walking still updates both", async ({
  page,
}) => {
  await restore(page, { elapsed: 30, weather: "clear" }, false);
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const frames = {
      idle: 0,
      bodyWrites: 0,
      shadowWrites: 0,
      moved: 0,
      aligned: true,
    };
    Reflect.set(window, "heroTransformFrames", frames);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] !== "shadow") return actor;
      const scene = actor.scene;
      const mount = () => {
        const entities = scene.view?.entities;
        if (!entities || entities.heroShadow !== actor) return;
        scene.events.off("postupdate", mount);
        const body = entities.hero;
        const shadow = actor;
        const sync = entities.sync;
        let bodyWrites = 0;
        let shadowWrites = 0;
        const moveBody = body.setPosition;
        const moveShadow = shadow.setPosition;
        body.setPosition = function (...point: number[]) {
          bodyWrites++;
          return moveBody.apply(this, point);
        };
        shadow.setPosition = function (...point: number[]) {
          shadowWrites++;
          return moveShadow.apply(this, point);
        };
        let lastX = body.x;
        let lastY = body.y;
        entities.sync = function (...inputs: unknown[]) {
          const beforeBody = bodyWrites;
          const beforeShadow = shadowWrites;
          const value = sync.apply(this, inputs);
          if (body.x === lastX && body.y === lastY && frames.idle < 24) {
            frames.idle++;
            frames.bodyWrites += bodyWrites - beforeBody;
            frames.shadowWrites += shadowWrites - beforeShadow;
          } else if (body.x !== lastX) {
            frames.moved++;
          }
          const state = inputs[0] as { hero: { x: number; y: number } };
          frames.aligned &&=
            body.x === Math.round(state.hero.x) &&
            Math.abs(body.y - Math.round(state.hero.y)) <= 1 &&
            shadow.x === body.x &&
            shadow.y === Math.round(state.hero.y) + 1;
          lastX = body.x;
          lastY = body.y;
          return value;
        };
      };
      scene.events.on("postupdate", mount);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  const frames = () =>
    page.evaluate(() => Reflect.get(window, "heroTransformFrames"));
  const baseline = process.env.EMBERWOOD_PRISTINE_TRANSFORM === "1";
  const writes = baseline ? 24 : 0;
  await expect.poll(frames, { timeout: 15000 }).toMatchObject({
    idle: 24,
    bodyWrites: writes,
    shadowWrites: writes,
    moved: 0,
    aligned: true,
  });
  await page.keyboard.down("ArrowRight");
  try {
    await expect.poll(async () => (await frames()).moved).toBeGreaterThan(4);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  expect((await frames()).aligned).toBe(true);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
});
