# Survival production preload and art provenance

## What triggers the requests

Windows, Node 22.23.5, pnpm 10.26.1, frozen offline install, default base. From src/frontend run `node --input-type=module` with this input to inspect the in-memory production output.

```js
import {build} from "vite"
const {output} = await build({build:{write:false}})
console.log(output.find(x=>x.fileName==="survival.html").source.match(/<link[^>]+phaser[^>]+>/g))
for(const x of output.filter(c=>/\/(survival|lookupIndex|phaser-.*)-.*\.js$/.test(c.fileName)))
  console.log(x.fileName,Buffer.byteLength(x.code),x.imports,Object.keys(x.modules))
```

[HTML](../src/frontend/survival.html) starts diagnostics and Survival. The emitted survival-DJkFwcNX.js statically imports lookupIndex-DqzuBnFk.js (60,868 bytes). That shared chunk includes core/lookupIndex.ts, shared/lookupDialog.js and game texture code. Survival uses the lookup modules via survivalLookupIndex.js and survivalTransparency.js. Vite generateBundle getModuleInfo reported Phaser dependencies for [staticCanvasTexture](../src/frontend/src/game/textures/staticCanvasTexture.ts) and [registerTextures](../src/frontend/src/game/textures/registerTextures.ts) within that chunk. The lookup class name alone does not identify the importer.

The chunk imports phaser-core-HeBLqng9.js (511,496 bytes), which imports phaser-render-CqPTw4q-.js (233,575) and phaser-objects-CtBRY0rd.js (323,528). All three appear as modulepreload in built HTML. Together 1,068,599 minified bytes before transport compression. [Production groups](../src/frontend/phaser-source-build.mjs) split Phaser. [Vite](https://vite.dev/guide/features.html#preload-directives-generation) emits preload hints for direct dependencies and their static imports. The dev optimizer include list is separate. Removing hints alone leaves the static dependency. This establishes neither game initialization nor measured network or frame costs.

If separately commissioned, compare an isolated texture chunk against this graph and cold browser traces on all three entries. Check texture registration, fallback, HMR and entry budgets. No change proposed to rendering or preload policy here.

## Asset evidence

Read WOFF2 name records 0, 1, 5, 13 and 14 from the four files in [pixelFonts.css](../src/frontend/src/game/ui/pixelFonts.css). Copyright and license fields establish declarations only. 待所有者确认 means the owner still needs to supply provenance or distribution evidence.

| Files | Evidence | Open item |
| --- | --- | --- |
| public/fonts/pixel-zh-full.woff2 and pixel-zh.woff2 | TakWolf Fusion Pixel 12px Prop zh-Hans 2026.11.10. The [bundled notice](../src/frontend/public/fonts/pixel-zh-OFL.txt) identifies Fusion Pixel. Full declares [OFL 1.1](https://github.com/TakWolf/fusion-pixel-font/blob/master/LICENSE-OFL). [Subset script](../scripts/subset-font.mjs) derives the small file, which lacks Windows license fields. | 待所有者确认 for upstream binary, notice coverage and subset naming. Ark Pixel in ASSET_LICENSES is a separate reference. |
| public/assets/fonts/JetBrainsMono.woff2 | JetBrains Mono 2.211, [OFL 1.1](https://github.com/JetBrains/JetBrainsMono) | 待所有者确认 for distribution notices. |
| public/assets/fonts/GeneralSans.woff2 | Indian Type Foundry General Sans Variable 2.000, points to [Fontshare terms](https://fontshare.com/terms) | 待所有者确认 for applicable agreement, hosting and redistribution. |
| Five public/assets/portraits WebPs | [Overlays](../src/frontend/src/game/ui/Overlays.tsx) selects by hero ID. [Pipeline](../tools/process-hero-portraits.mjs) uses assets/portraits-backup originals. | 待所有者确认 for original artist, acquisition and rights. Pixel tests demonstrate fidelity only. |
| Five hero sheets (PNG), five emissive maps (PNG) and five normal maps (WebP) | [Loader](../src/frontend/src/game/world/heroAnimations.ts), [sheet generator](../tools/generate-hero-sheets.mjs), [normal generator](../tools/generate-normal-maps.mjs), docs/art/hero-sprite-masters introduced in 1cc8d57. | 待所有者确认 for master art and permission for derivatives. |
| Survival rocks, structures and trees | Adjacent rock-, structure- and tree-sprites.LICENSE.txt in src/frontend/src/assets/survival identify [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Public credits](../src/frontend/public/assets/CREDITS.txt) identify DawnLike ice chests separately. | 待所有者确认 for shipped attribution and remaining unpaired sprites. A DawnLike planning document cannot identify every shipped character. |

No rights inferred from the repository license. No assets, save data, build files or runtime code changed.
