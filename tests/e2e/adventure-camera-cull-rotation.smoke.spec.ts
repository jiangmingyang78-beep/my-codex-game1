import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure culling reuses camera rotation without freezing the view bounds", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await page.waitForFunction(() => Boolean(Reflect.get(window, "Phaser")));
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.session?.state && this.scene.view)
        Reflect.set(window, "cullFixture", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await page.waitForFunction(() => Boolean(Reflect.get(window, "cullFixture")));

  const samples = await page.evaluate(() => {
    const scene = Reflect.get(window, "cullFixture");
    const camera = scene.cameras.main;
    const view = camera.worldView;
    const loop = scene.game.loop;
    const pine = scene.children.list.find(
      (child: { texture?: { key: string } }) =>
        child.texture?.key.startsWith("snow_pine_"),
    );
    if (!pine) throw new Error("Missing a production pine image");
    const oldAngle = camera.rotation;
    const oldFrame = loop.frame;
    const savedView = [view.x, view.y, view.width, view.height];
    const savedPine = [pine.x, pine.y];
    const { cos, sin } = Math;
    let trig = 0;
    Math.cos = (angle) => {
      trig++;
      return cos(angle);
    };
    Math.sin = (angle) => {
      trig++;
      return sin(angle);
    };
    const frame = () => {
      loop.frame++;
      return pine.willRender(camera);
    };
    try {
      camera.rotation = 0;
      view.setTo(0, 0, 120, 70);
      pine.setPosition(188, 35);
      frame();
      trig = 0;
      let alwaysCulled = true;
      for (let i = 0; i < 24; i++) {
        alwaysCulled = !frame() && alwaysCulled;
      }
      const still = trig;
      trig = 0;
      camera.rotation = Math.PI / 4;
      const turning = frame();
      const rotated = trig;
      trig = 0;
      let remainsVisible = true;
      for (let i = 0; i < 24; i++) {
        remainsVisible = frame() && remainsVisible;
      }
      const steadyRotation = trig;
      view.setTo(-80, 0, 120, 70);
      const panned = frame();
      view.setTo(0, 0, 154, 98);
      const expanded = frame();
      camera.rotation = 0;
      view.setTo(0, 0, 120, 70);
      const returned = frame();
      view.setTo(0, 0, 0, 0);
      const beforeFirstLayout = frame();
      return {
        alwaysCulled,
        still,
        turning,
        rotated,
        remainsVisible,
        steadyRotation,
        panned,
        expanded,
        returned,
        beforeFirstLayout,
      };
    } finally {
      Math.cos = cos;
      Math.sin = sin;
      camera.rotation = oldAngle;
      loop.frame = oldFrame;
      view.setTo(...savedView);
      pine.setPosition(...savedPine);
    }
  });
  expect(samples).toEqual({
    alwaysCulled: true,
    still: 0,
    turning: true,
    rotated: 2,
    remainsVisible: true,
    steadyRotation: 0,
    panned: false,
    expanded: true,
    returned: false,
    beforeFirstLayout: true,
  });
});
