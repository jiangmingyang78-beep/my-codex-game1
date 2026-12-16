import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure camp feedback ignores still frames and fires only when entering", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.runInput && this.scene.view && this.scene.session)
        Reflect.set(window, "campCrossingFixture", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "campCrossingFixture"))),
    )
    .toBe(true);

  const result = await page.evaluate(() => {
    const scene = Reflect.get(window, "campCrossingFixture");
    const { session, view, runInput } = scene;
    const { state, sys } = session;
    const { x, y } = sys.world.campfire;
    const radius =
      sys.data.balance.camp.radiiTilesByLevel[String(state.campLevel)] *
      sys.data.tileSize;
    const hero = state.hero;
    const saved = { x: hero.x, y: hero.y };
    const emit = view.juice.emitCampEntered;
    const originalHypot = Math.hypot;
    const emissions: boolean[] = [];
    let movesTo = x;
    let distances = 0;
    let presented = 0;
    const advance = () => {
      hero.x = movesTo;
    };
    view.juice.emitCampEntered = (at: unknown) => {
      emissions.push(at === sys.world.campfire);
    };
    Math.hypot = (...args) => {
      distances++;
      return originalHypot(...args);
    };
    const tick = (before: number, after: number, eternal = false) => {
      hero.x = before;
      hero.y = y;
      movesTo = after;
      runInput.advance(
        { state, sys, eternal, advance },
        view,
        scene.cameras.main,
        { moveX: 0, moveY: 0 },
        { attack: false, interact: false },
        16,
        () => {
          presented++;
        },
      );
    };
    try {
      for (let i = 0; i < 24; i++) tick(x, x);
      const idle = distances;
      const idleEmissions = emissions.length;
      distances = 0;
      tick(x, x + radius); // still inside at the exact edge
      tick(x + radius, x + radius + 1); // exit
      tick(x + radius + 1, x + radius + 2); // still outside
      tick(x + radius + 1, x + radius); // enter
      tick(x + radius, x); // further inside
      const moved = distances;
      distances = 0;
      tick(x + radius + 1, x + radius, true);
      return {
        idle,
        idleEmissions,
        emissions,
        moved,
        eternal: distances,
        presented,
      };
    } finally {
      view.juice.emitCampEntered = emit;
      Math.hypot = originalHypot;
      hero.x = saved.x;
      hero.y = saved.y;
    }
  });
  expect(result).toEqual({
    idle: 0,
    idleEmissions: 0,
    emissions: [true],
    moved: 8,
    eternal: 0,
    presented: 30,
  });
});
