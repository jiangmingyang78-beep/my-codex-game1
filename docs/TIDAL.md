# Explore · Tidal 2.4

Open Explore · Tidal or forest-edge.html. Click or tap to travel, drag to pan, use arrows or WASD to move. Switch between deer, otter and eagle. Watch follows live animals. Inspect reports known ground, nutrients, depth and visible masonry. Rain and fire change the valley. Use the journal to save before leaving. Automatic saves are asynchronous and closing a tab can interrupt them.

Each seed and width has a separate IndexedDB checkpoint. Reload on a stale-tab warning. Without storage, play is temporary. Try ?seed=32191&size=336 or ?size=80 (6047 only). Default is 6047 at width 448. Earlier Forest Edge storage remains available for raw export only. It has no lossless mapping to a valley. Camp travel still opens the world deer view, requires actual observation and returns through world receipts. Standalone sightings never award world progress.

## Scope and provenance

The owner approved retirement of the independent expedition, including its cabin, garden, fences, nursery, logging, tides, islands, caves, weirs, species-specific observation scripts and inheritance loop. See the [earlier tests](https://github.com/jiangmingyang78-beep/my-codex-game1/tree/5a8d550c29391bddfd6a6e20186d4f91bc71a239/tests/e2e), [file inventory](handoffs/tidal-exploration-files.tsv) and [successor tests](../tests/e2e/forest-edge.smoke.spec.ts). Shared world simulation and unit coverage remain. This port uses real-time play and a new English interface. Experimental debug panels, turn controls and multi-slot management are outside this integration.

SHA-256 of owner archives

- Tidal-2.4-Source.zip `64ca818117cc6af050a66246b5e0be16d2631c5020e9cdf00a3ad514e0c25dc5`
- Recorded parent Tidal-2.3-Source (1).zip `360372219e55a86b6f01a7575ea6839ddbd623b843c6efb08b4fc4ace51b55dc`
- Earlier Tidal-2.3-Source.zip `ef782e99cee699b13d4a4eef27c32f73793214c3db42e22fc180c44e8c679f59`

The two 2.3 packages differ in main, river, save, shelf, stock, valley, world and src/{life,lineage,nest,population,pursuit,world}. Use 2.4 directly. Keep v8 as a separate research baseline. No v8 rerun here.

Run `node tests/tidal-check.mjs`. Set TIDAL_SOURCE to the unpacked original 2.4 directory (module path relative to tests or file URL) for independent comparison. On Windows four paired runs across widths 80/336/384/448 matched full snapshots after rain, different camera work, save/restore and 19 offline steps. Peak absolute ledger residual was 3.32e-9. These short runs do not establish seasonal population balance or CPU improvement.

Geometry and terrain are loaded separately (5,749,509 bytes). Production checks both digests. See [notices](../src/frontend/public/tidal). Preserve the upstream module boundaries for comparison. When refactoring large modules, split by hydrology, population, snapshot and rendering responsibilities with the same paired test.

## Pulse integration

The owner requested integration of the Pulse experiment. Retain the 2.4 IndexedDB namespace, existing journal version, camp boundary and genuine observation requirements. A pre-Pulse journal gets its native species list from the generated valley even if a species has already disappeared. Saved lifespans stay intact. New wild animals get deterministic individual variation within 6% or three game days, whichever is smaller. Mortality can cluster during shared hazards. Recovery depends on time, habitat and available prey. It can fail or take longer than a season.

The live and offline clocks run the same world steps. Calm adults reconsider heading in groups. Full terrain neighbourhoods refresh on landscape passes. A separate fixed-position kernel is used only for sandbox experiments. Roll back by reverting this integration and retaining the database. Never overwrite an incompatible save. For the full equality check above, TIDAL_SOURCE must point to a matching Pulse implementation. An unmodified 2.4 runtime deliberately differs.

The owner’s isolated Pulse study paired 64 seeds for three years with recovery on and off in a four-species sandbox. With recovery enabled, simultaneous old-age events fell from 281 to zero, but total aquatic absence rose from 78 to 465 game hours. The two-map 900-step Node comparison averaged 7055 to 6305 ms live and 5266 to 4922 ms offline. The six-map 120-step live mean rose 1.1%. These measurements describe the experiment, not a full-world annual run or browser frame rate. See [the pack](handoffs/pack-tidal-pulse.md).

## Field Signs

Local text uses recorded births, hatching, predation and immigration within six tiles on explored ground. A trace expires after three game hours. Grass recovery requires growth across the forage threshold. No sighting credit, reward or penalty is attached. Earlier community events without positions remain readable and produce no local trace.

A native otter can return alone after one day of confirmed absence when trout are scarce and two neighbouring water cells support benthic feeding. Normal pair recovery still requires prey. Existing journals retain their namespace and schema. See the [field tests](../tests/tidal-signs.test.js) and [integration record](handoffs/pack-tidal-field-signs.md).
