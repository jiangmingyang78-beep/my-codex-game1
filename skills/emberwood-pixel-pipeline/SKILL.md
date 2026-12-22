---
name: emberwood-pixel-pipeline
description: Inspect offline Emberwood sprites, stage Light2D normals and pixelfx sheets, or plan dual-grid exports without changing runtime inputs.
---

# Offline pixel pipeline

Read this file explicitly from the repository. No global installation or automatic
discovery is assumed. Run from the root with Node 22. Keep repository skills
as English instructions under skills/<name>/SKILL.md with name and description.
Never import them from game code or install external skills as part of a bake.

1. Read [AGENTS.md](../../AGENTS.md) and [licenses](../../docs/ASSET_LICENSES.md).
   Verify the assignment, base, exact tool revision, file licenses and rights to inputs.
   Exclude uncertain sources. Review external CLI code before execution. No network
   downloads, package changes, generator libraries or full fonts in the game.
2. Use fresh staging outside the repository. Keep TMPDIR/TEMP/TMP outside frontend
   and public roots. Preserve source masters. Record options and versions.
3. Run the following commands, substituting the intended grid and palette budget.

```sh
node tools/pixel-pipeline-check.mjs --help
node tools/pixel-pipeline-selftest.mjs
node tools/pixel-pipeline-check.mjs STAGING --grid 32x32 --colors 48 --strict
```

Use --no-normals for unlit sprites or FX. Keep one exact-case sibling stem_n.png
or stem_n.webp per lit stem. Check dimensions and review silhouettes manually.
Static PNG supports non-interlaced 8-bit channels and packed grayscale/indexed
samples up to 8 bits. For WebP supply --decoder with an explicitly reviewed
MIT/CC0 executable accepting one absolute filename and writing lossless PNG bytes
to stdout without resizing or compositing. Missing support fails inspection.

Count distinct nontransparent RGB triples, ignoring alpha variations. Thousands
of colors against a 48-color target warrant inspection at 1× and integer zoom.
Review partial alpha touching transparency or image bounds and foreground pixels
without an eight-connected neighbor. Inspect intentional glows and sparks manually.
Separate preview images from sheets. Never count normal vectors as palette entries.

## Bake and review

Follow [normal generation](../../tools/integrate-sprite-normals.md) for lit art
and the [dual-grid contract](../../tools/dual-grid-spec.md) for terrain planning.
For FX provide an existing trusted [pixelfx](https://github.com/patch-gg/pixelfx)
checkout. The wrapper runs its code with local permissions.

```sh
node tools/bake-pixelfx.mjs PATH_TO_PIXELFX ice/frost-nova
```

This runs node tools/render.mjs ice/frost-nova --sheet --out STAGING there.
Keep only the validated ice/frost-nova/frost-nova.png and matching JSON as
candidates. Exclude contact.png. Review frame rectangles, transparent margins,
pivot and timing against a frame-by-frame gameplay capture. Reject failed batches.

All three impact checks are mandatory before promoting a combat effect.

- Retime anticipation and burst separately. Readable windup leads into a quick peak.
- Align blade flash, hit detection and hit reaction on the same simulation frame.
  Record the frame number and check freeze timing against the event timeline.
- Reduce peak particle count and lifetime until the target silhouette stays legible.
  Record the peak before and after. Reject fog clouds.

Report outputs, hashes, warnings, visual findings and unresolved gaps. Import
requires separate authorization and player-facing review. For pipeline-only
changes compare sorted relative paths and SHA-256 for every src/frontend/dist
file after pnpm build on the base and candidate under identical conditions.
Require zero differences. Never stage generated files or raw captures in this task.
