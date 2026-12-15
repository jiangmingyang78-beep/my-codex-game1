import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const sheets = {
  alvin_scribe:
    "19f591d4ca78c46cfc0290136ab4d4f8bf93fe44edc95d6a84720f0474870255",
  corvus_hunt:
    "2f4a1a47c783b7a534e2ece7ad8e2f2c77b361d0a1af717d6b31c8eb87e337db",
  gale_smith:
    "fb148d5c000a3a2f8f486201d77f137aff8bc248cc2221c21c8211a417ae1c51",
  lin_tinder:
    "58f43f8ceea4fa76ff86062a41f68d0ef172f50a29ab53190123d8766eb7cd9d",
  suheng_herb:
    "99a37f07a5cf760ed4f63747172436bccead8687aadf7e9fe87bcfaa277b372f",
};

test("all five Phaser hero sheets retain their diffuse pixels and 16 frame crops", async ({
  page,
}) => {
  await restore(page, { elapsed: 30, weather: "clear" }, false);
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const load = factory.image;
    factory.image = function (...args: unknown[]) {
      const image = load.apply(this, args);
      if (args[2] === "hero_emissive:lin_tinder") {
        Reflect.set(window, "heroDiffuseTextures", image.scene.textures);
      }
      return image;
    };
  });
  await button(page, "Continue Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "heroDiffuseTextures"))),
    )
    .toBe(true);
  const results = await page.evaluate(async (ids) => {
    const textures = Reflect.get(window, "heroDiffuseTextures");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const g = canvas.getContext("2d");
    if (!g) throw new Error("Missing diffuse texture probe canvas");
    return Promise.all(
      ids.map(async (id) => {
        const sheet = textures.get(`hero_sheet:${id}`);
        const source = sheet.getSourceImage();
        g.clearRect(0, 0, 128, 128);
        g.drawImage(source, 0, 0);
        const pixels = g.getImageData(0, 0, 128, 128).data;
        const bytes = new Uint8Array(
          await crypto.subtle.digest("SHA-256", pixels),
        );
        return {
          id,
          key: sheet.key,
          dimensions: [source.width, source.height],
          digest: Array.from(bytes, (byte) =>
            byte.toString(16).padStart(2, "0"),
          ).join(""),
          frames: Array.from({ length: 16 }, (_, frame) => {
            const cut = sheet.get(frame);
            return [cut.name, cut.cutX, cut.cutY, cut.cutWidth, cut.cutHeight];
          }),
        };
      }),
    );
  }, Object.keys(sheets));
  for (const result of results) {
    expect(result.key).toBe(`hero_sheet:${result.id}`);
    expect(result.dimensions).toEqual([128, 128]);
    expect(result.digest).toBe(sheets[result.id as keyof typeof sheets]);
    expect(result.frames).toEqual(
      Array.from({ length: 16 }, (_, i) => [
        i,
        (i % 4) * 32,
        Math.floor(i / 4) * 32,
        32,
        32,
      ]),
    );
  }
});
