# Offline pixel asset sources

Scope checked against upstream license statements on 2026-12-22. No third-party code,
font or artwork is vendored by this inventory. Before use pin the exact revision,
inspect LICENSE, notices and file overrides, and record input provenance, command,
output hash and reviewer. Preserve MIT copyright and permission notices with copies
or substantial portions. CC0 does not clear trademarks or third-party rights.

| Source | Reviewed scope |
| --- | --- |
| [Hugo-Dz/spritefusion-sprite-normals](https://github.com/Hugo-Dz/spritefusion-sprite-normals) | MIT grid recovery |
| [Hugo-Dz/spritefusion-pixel-snapper](https://github.com/Hugo-Dz/spritefusion-pixel-snapper) | MIT normal generation |
| [Retro-Diffusion/pixel-art-fixer](https://github.com/Retro-Diffusion/pixel-art-fixer) | MIT classic image processing only. Exclude separate neural models and weights. |
| [Tezumie/Image-to-Pixel](https://github.com/Tezumie/Image-to-Pixel) | MIT code. Exclude third-party palettes and fonts. |
| [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) | MIT code and effects. Preserve [NOTICE](https://github.com/patch-gg/pixelfx/blob/main/NOTICE.md). Exclude Patch Pixel gallery font. |
| [LucasJRamos/spritekiln](https://github.com/LucasJRamos/spritekiln) | MIT code, docs and integrations. Only explicitly CC0 examples under REUSE.toml qualify. Showcase assets are reserved. |
| [itsjavi/autotiler](https://github.com/itsjavi/autotiler) | MIT dual-grid reference. No runtime dependency. |
| [TakWolf/ark-pixel-font](https://github.com/TakWolf/ark-pixel-font) | SIL OFL 1.1 font, MIT scripts. Reference only. No font import. |
| [sparklinlabs/superpowers-asset-packs](https://github.com/sparklinlabs/superpowers-asset-packs) | CC0 asset packs only. |
| [iamnbutler/world-kit](https://github.com/iamnbutler/world-kit) | MIT scripts. CC0 assets under export/, textures/, blend/ and docs/ images. |

Ark Pixel Font deprecated and removed 16px builds and materials in
[2026.11.10](https://github.com/TakWolf/ark-pixel-font/releases/tag/2026.11.10).
The last build with 16px was 2026.09.01. Any future font proposal needs separate
approval and OFL review including license text and reserved names.

Keep hybrid-voxel-sprite, unverified shaders and all ambiguous files out.
Use the [offline workflow](../skills/emberwood-pixel-pipeline/SKILL.md).
