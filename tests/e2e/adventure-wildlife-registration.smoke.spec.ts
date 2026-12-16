import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const knownPoses = new Set(
  "amberbank-wagtail:rest,amberbank-wagtail:tail-up,amberfan-hoopoe:rest,amberfan-hoopoe:crest,amberline-newt:rest,amberline-newt:wade,ashneedle:twig,ashneedle:step,ashstripe-badger:sniff,ashstripe-badger:scrape,blueglass-ice-worm:coil,blueglass-ice-worm:reach,blushtrail-longtail:perched,blushtrail-longtail:flick,boglace-bug:rest,boglace-bug:step,brassclaw:rest,brassclaw:reach,cairncollar-thrush:watch,cairncollar-thrush:peck,chalkveil-lichen-moth:rest,chalkveil-lichen-moth:spread,cindercoil:rest,cindercoil:scuttle,cinderglass-rock-dove:stand,cinderglass-rock-dove:peck,coppercap-kinglet:perch,coppercap-kinglet:hover,embercrest-crossbill:look,embercrest-crossbill:feed,frostbristle-boar:watch,frostbristle-boar:root,frostvein-leafhopper:rest,frostvein-leafhopper:hop,galestripe-shrike:watch,galestripe-shrike:bob,ironpurl-weta:settled,ironpurl-weta:hop,milldust-silverfish:still,milldust-silverfish:creep,ochrecrest-lark:perch,ochrecrest-lark:peck,pearlthroat-dipper:watch,pearlthroat-dipper:bob,peatcrest-snipe:watch,peatcrest-snipe:probe,peatcrest-snipe:step,pineglass-strider:still,pineglass-strider:stroke,pinemask-badger:watch,pinemask-badger:sniff,rimecollar-jackdaw:perch,rimecollar-jackdaw:look,rimecrest-kestrel:perch,rimecrest-kestrel:scan,rimfin-sculpin:rest,rimfin-sculpin:flare,rosepine-grosbeak:perch,rosepine-grosbeak:nip,rosewhisker-snow-mole:peek,rosewhisker-snow-mole:tuck,russetband-woolly-bear:bask,russetband-woolly-bear:crawl,rustcrest-merganser:rest,rustcrest-merganser:preen,siltcurl-scud:open,siltcurl-scud:curl,silveroar-boatman:tuck,silveroar-boatman:row,silverseam-longhorn:rest,silverseam-longhorn:sweep,slateback-crawler:rest,slateback-crawler:step,slatecase-caddisfly:tuck,slatecase-caddisfly:reach,slatecrest-sandpiper:watch,slatecrest-sandpiper:probe,slateglint-snowfinch:rest,slateglint-snowfinch:preen,slateglint-snowfinch:wing,slatehorn-chamois:watch,slatehorn-chamois:nose,snowbell-cranefly:folded,snowbell-cranefly:raised,sootgold-salamander:still,sootgold-salamander:tail,sootlace-winter-gnat:rest,sootlace-winter-gnat:unfold,sootlace-winter-gnat:hover,sootstripe-shrew:crouch,sootstripe-shrew:run,tincrest-sturgeon:glide,tincrest-sturgeon:fan,willowback-moose:stand,willowback-moose:browse,embertail-midge:up,embertail-midge:down,ambercrest-waxwing:watch,ambercrest-waxwing:peck,barkstripe-chipmunk:watch,barkstripe-chipmunk:sniff,copperbark-pillbug:open,copperbark-pillbug:curled,copperthroat-accentor:watch,copperthroat-accentor:peck,cranberry-redpoll:perch,cranberry-redpoll:feed,duskstep-reindeer:stand,duskstep-reindeer:paw,emberwing-wallcreeper:cling,emberwing-wallcreeper:fan,rimeback-wolverine:watch,rimeback-wolverine:sniff,rimeface-owl:watch,rimeface-owl:blink,rimewire-stonefly:rest,rimewire-stonefly:step,silverleg-snow-fly:rest,silverleg-snow-fly:step,sootscale-skink:bask,sootscale-skink:alert".split(
    ",",
  ),
);

test("Adventure starts with the same ordered wildlife texture pixels and crops", async ({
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
      if (this.scene.session)
        Reflect.set(window, "liveWildlifeTextures", this.scene.textures);
      return Reflect.apply(step, this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "liveWildlifeTextures"))),
    )
    .toBe(true);
  const atlas = await page.evaluate(
    async (ids) => {
      const wanted = new Set(ids);
      const textures = Reflect.get(window, "liveWildlifeTextures");
      const keys = (textures.getTextureKeys() as string[]).filter((key) =>
        wanted.has(key),
      );
      const records = [];
      for (const key of keys) {
        const texture = textures.get(key);
        const canvas = texture.getSourceImage() as HTMLCanvasElement;
        const frame = texture.get("__BASE");
        const rgba = canvas
          .getContext("2d")!
          .getImageData(0, 0, canvas.width, canvas.height).data;
        records.push([
          key,
          frame.cutX,
          frame.cutY,
          frame.cutWidth,
          frame.cutHeight,
          canvas.width,
          canvas.height,
          ...rgba,
        ]);
      }
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(records)),
      );
      return {
        count: records.length,
        sha: Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join(""),
      };
    },
    [...knownPoses],
  );
  expect(atlas).toEqual({
    count: 121,
    sha: "42678ee1d655c18f0943fa816c8de8e62441f0a0cffd264b7e86efd063f8d388",
  });
});
