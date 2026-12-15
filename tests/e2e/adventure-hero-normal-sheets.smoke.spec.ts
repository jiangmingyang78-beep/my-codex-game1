import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const heroes = [
  "alvin_scribe",
  "corvus_hunt",
  "gale_smith",
  "lin_tinder",
  "suheng_herb",
];

test("All five hero normal sheets reach the real Light2D texture manager unchanged", async ({
  page,
}) => {
  const delivered = new Set<string>();
  page.on("response", (res) => {
    const path = new URL(res.url()).pathname;
    if (res.ok() && path.endsWith("_n.webp")) {
      delivered.add(path.split("/").at(-1)!);
    }
  });
  await page.goto("/?light2d=1");
  await adventure(page).click();
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.session)
        Reflect.set(window, "heroNormalScene", this.scene);
      return Reflect.apply(step, this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "heroNormalScene"))),
    )
    .toBe(true);
  const result = await page.evaluate(async (ids) => {
    const scene = Reflect.get(window, "heroNormalScene");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const maps = [];
    for (const id of ids) {
      const texture = scene.textures.get("hero_sheet:" + id);
      const normal = texture.dataSource[0]?.source;
      if (!(normal instanceof HTMLImageElement))
        throw new Error("Missing Light2D normal for " + id);
      ctx.clearRect(0, 0, 128, 128);
      ctx.drawImage(normal, 0, 0);
      const hash = await crypto.subtle.digest(
        "SHA-256",
        ctx.getImageData(0, 0, 128, 128).data,
      );
      const frames = texture.getFrameNames().map((name: string) => {
        const f = texture.get(name);
        return [f.cutX, f.cutY, f.cutWidth, f.cutHeight];
      });
      maps.push({
        id,
        dimensions: [normal.naturalWidth, normal.naturalHeight],
        sha: Array.from(new Uint8Array(hash), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join(""),
        frames,
      });
    }
    const hero = scene.view.entities.hero;
    const pipeline = hero.pipeline;
    const wasFlipped = hero.flipX;
    hero.setFlipX(false);
    const forward = pipeline.getNormalMap(hero);
    hero.setFlipX(true);
    const mirrored = pipeline.getNormalMap(hero);
    hero.setFlipX(wasFlipped);
    return {
      maps: maps,
      renderer: scene.game.renderer.type,
      pipeline: pipeline.name,
      mirrored: Boolean(forward && mirrored && forward !== mirrored),
    };
  }, heroes);
  const frames = Array.from({ length: 16 }, (_, i) => [
    (i % 4) * 32,
    Math.floor(i / 4) * 32,
    32,
    32,
  ]);
  expect(result.renderer).toBe(2);
  expect(result.pipeline).toBe("Light2D");
  expect(result.mirrored).toBe(true);
  for (const map of result.maps) {
    expect(map.dimensions).toEqual([128, 128]);
    expect(map.frames).toEqual(frames);
    expect(delivered.has(map.id + "_n.webp")).toBe(true);
  }
  expect(result.maps.map((x) => x.sha)).toEqual([
    "89dc02090121a311ceaf39501c3a25b2624abc39575e08599f77ecdd00faaf6f",
    "888e3eb9b411cafaa6f5c12dafdd8cbb2fe57b3b77d42056f47de8443b4fd30a",
    "c7fd475fc1e0b80e9c0856d28f96fad1869324c30e42ba9b975287f562e3c0eb",
    "9daac19f5a34c350ca2355bcac4b8e1f64c8a7d311aa935951198545f28fe6bd",
    "5e35ffe65f9b3d15347fb8415fa18e34ed077f79d218bd6739d33dddde37359d",
  ]);
});
