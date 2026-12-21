# G1-C · Wolf scent view

Base `450ccd58ea4e48fa419bf95afdca3d0db803c927` on main.
See [wolf projection](pack-g1a-wolf.md) and [session field](pack-g1b-scent-field.md).
Future · Where do wolves range under the valley canopy? The grove echo pairs
ash and hunger with dispersing deer tracks, wolf prints and fresh boot prints.

## Read-only contract

- No production imports or flag changes. A disabled wolf returns null before history replay.
- In a future compile-time gated caller, render
  `<WolfScentCard flags={flags} history={days} scentField={field} />`.
  Use one world's consecutive Ecology snapshots starting at day one, with a fixed seed.
- The session owner maps passages to cells, deposits once per visit and steps once
  per consecutive local tick. Re-render after changes, even for the same field object.
  Discard the field on exit. The view owns no clock, input, journal or save writes.
- The static Canvas uses eight pixels per grid cell. Both motion preferences
  get the same still view. For now the center represents the observer.
  Sight extends 36% of the shorter side. Beyond it scent and heat remain at 55% opacity.
  Valley cover modulates the muted background. Population values remain private.
- Deer dots, human bars and wolf slashes fade with intensity. Tile shading
  reflects cumulative footprint heat. Wolf intensity ≥ 0.2 defines the default
  outline, including holes and map edges. Tune against actual deposits later.
- Copy comes from wolf.json and uses the existing Forest Edge language selection.
  No new evidence, rewards, combat or progression.

## Measurements

Run `pnpm test tests/wolfScentView.test.ts tests/wolfEcology.test.ts tests/scentField.test.ts`.
Cloud Linux, Node 24.22.3, pnpm 10.26.1, 23 passed including the runner's nested content tests.
Dense 128×128 grid, three layers, defaults, 160 warm-up ticks and 800 measured ticks.

| step | samples | mean ms | p95 ms |
| --- | ---: | ---: | ---: |
| decay | 700 | 0.1042 | 0.2112 |
| decay with diffusion | 100 | 0.4615 | 0.7812 |

Both p95 values met the 1 ms target on this run. Timings are diagnostic and
exclude history replay, territory extraction, Canvas drawing and browser composition.

## Follow-up

- [ ] Independent Prompt R before merge. Owner acceptance remains pending.
- [ ] Before DeerView integration, decide entry, return, observer coordinates,
      path mapping and redraw cadence. Preserve D5 night pressure and noncombat deer.
      Gate imports at compile time and repeat disabled bundle checks.
- [ ] On real desktop and touch devices check both languages, small screens,
      grayscale overlap, fading versus persistent heat, threshold crossings,
      outer edges, holes, reduced motion and no flicker.
- [ ] Profile full redraws on dense fields and long histories. Verify session
      disposal, unchanged saves and stable travel receipts on return.
