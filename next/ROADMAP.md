# Roadmap

Finish a milestone and pass its gate before starting the next. Cards marked **strong** set foundations that later cards depend on. Give them to a stronger model. M0 and M1 cards are written in [tasks/](tasks/README.md). The owner passed the M0 gate on 2026-12-31. Write each later milestone's cards after the previous gate, using what was learned.

## M0 Foundation

| Card | Result |
| --- | --- |
| [0.1](tasks/0.1-workspace.md) | Separate workspace, four pages, checks and CI |
| [0.2](tasks/0.2-atlas.md) **strong** | Shared map data and coordinate conversion |
| [0.3](tasks/0.3-chronicle.md) **strong** | Event log, saves and replay |
| [0.4](tasks/0.4-graybox.md) | The same lighthouse in three grey-box scenes |

**Gate.** The owner opens all three scenes on a computer and a phone and records the frame rate. If the Future runs below 30 fps on the phone, reduce hexes or effects before M3.

## M1 Past: the last fire watch

The light around a fire is the safe area. Staying is safe but poor. Walking into the dark pays more.

| Card | Result | Acceptance |
| --- | --- | --- |
| [1.1](tasks/1.1-combat-core.md) **strong** | Port the fury-survivors combat core with 6 weapons, 12 upgrades, 8 enemies and 2 bosses, and remove its 15-minute ending | 100 bot runs with different seeds all end in defeat. The same seed gives the same run. |
| [1.2](tasks/1.2-snow-map-and-fire.md) | Snow map from the atlas, obstacles, fire light and fuel. Fresh water is frozen and can be walked on. The sea blocks. | Leaving the light has a clear risk and reward. Nothing walks through walls. A test walks from the camp to the lighthouse with the obstacles in place. |
| [1.3](tasks/1.3-creatures-and-loot.md) | A behaviour and a drop for each of the 7 protected animals and `cinder_husk`; boss schedule | Every protected animal can be fought and drops loot |
| [1.4](tasks/1.4-art-and-feel.md) | Pixel art, hit feedback, touch controls | 60 fps with 300 enemies on the owner's computer |
| [1.5](tasks/1.5-between-runs.md) | Progress between runs, written to the chronicle | Fall, see results, spend and start again |
| [1.6](tasks/1.6-loadout-start.md) | Eternal's loadout choice as another way to start a run | Standard and free loadouts both work |

**Gate.** After three runs in a row the owner wants a fourth.

## M2 Present: rekindling

| Card | Result | Acceptance |
| --- | --- | --- |
| 2.1 **strong** | 128×128×32 voxel map, split into chunks | Digging and placing cause no visible stutter. Save and load give the same map. |
| 2.2 | Character, oblique camera, see-through walls and trees | The character is always visible, including indoors |
| 2.3 | Clock, stamina, inventory, 8 crops | One full season can be played |
| 2.4 | Gathering, crafting, 12 buildings, one of them a bridge. Fresh water blocks until the player bridges it. The sea blocks. | Everything is placed by pointing, never by typing coordinates. A test shows the camp cannot reach the lighthouse on foot before bridging and can after. |
| 2.5 | 3 residents with needs and jobs | Residents carry, water and cook without help |
| 2.6 | Choices for canal, mill, grove and hearth | Each choice changes the map and is written to the chronicle |
| 2.7 | One ruin and a few night attacks | Farming and building progress never requires combat |

**Gate.** A new player plants a crop, builds shelter and knows the next goal within 30 minutes without outside help.

## M3 Future: the age of herds

The simulation advances one day at a time. Tidal's live ecology is too slow to drive this pace, so only its terrain is reused.

| Card | Result | Acceptance |
| --- | --- | --- |
| 3.1 **strong** | Population simulation with no graphics | 100 seeds run for 20 years with no invalid numbers. The same seed gives the same result. Different choices lead to different outcomes. |
| 3.2 | Full hex map, strategy camera, fog, pause and speed 1/2/4 | Smooth zoom from the whole map to one animal |
| 3.3 | Deer, otter and eagle | Goals, movement and effect on the land clearly differ |
| 3.4 | Range, dens and a habit tree | Every choice gives something up |
| 3.5 | Individual traits, ageing and descendants | Play continues with a descendant after a death |
| 3.6 | 15 ruins and natural events | At least 5 depend on choices made in the Present |
| 3.7 | The Long Cold | Decline is understandable and recoverable and never an instant loss |

**Gate.** The owner plays 3.1 as plain text and numbers first. Do not build 3D art until the decisions are interesting.

## M4 One world

| Card | Result | Acceptance |
| --- | --- | --- |
| 4.1 | Travel between eras through a landmark | Players recognise the place |
| 4.2 | Future effects of the four Present choices | Changing one choice alone makes a visible difference |
| 4.3 | The six revelations in the narrative spine | The main story can be finished without finding them all |

## M5 Switch over

The owner approved retiring Adventure, Survival and the Tidal interface here, with Eternal folded into the Past.

| Card | Result | Acceptance |
| --- | --- | --- |
| 5.1 | New title page and routing | `/`, `/survival.html` and `/forest-edge.html` lead somewhere useful. Old saves can still be downloaded. |
| 5.2 | Remove the old game in separate PRs | Each PR can be reverted alone. Remaining references are checked. |

## Sources to reuse

| Source | Commit | Licence | Use |
| --- | --- | --- | --- |
| [loyalj/hex-world](https://github.com/loyalj/hex-world) | `e9989671b827bfa5b3dc1516f5b7a040a85e3861` | ISC | Future map, camera, rivers, seasons, paths |
| [leinstay/fury-survivors](https://github.com/leinstay/fury-survivors) | `05ba43309c60da52f64f6cc1b90a236a56db74d7` | MIT | Past combat core. Code only, not its art. |
| [qmw/aeon](https://github.com/qmw/aeon) | `c4e4134a4f450575d5be5ea421b3732c6746cd42` | MIT | Reference for territory, turns and AI |
| [three.js voxel example](https://github.com/mrdoob/three.js/blob/dev/manual/examples/voxel-geometry-culled-faces-with-textures.html) | pin when used | MIT | Starting point for 2.1 |
| Kenney [Nature](https://kenney.nl/assets/nature-kit), [Survival](https://kenney.nl/assets/survival-kit), [Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon) | none | CC0 | Present and Past art |
| Tidal animal models | none | [Made by the owner](../docs/OWNER_DECISIONS.md#tidal-animal-models) | First choice for Future animals. GLB files packed in `src/frontend/public/tidal/valley-9ece12d93f93.bin` at the offsets in `src/frontend/tidal/engine/resources.js`. |
| [Quaternius animals](https://quaternius.com/packs/ultimateanimatedanimals.html) | none | CC0 | Fallback for animals Tidal lacks |

From the old game, reuse the data for enemies, heroes, boons, items, recipes, plants and weather, plus hero portraits and sprites. Check [CREDITS.txt](../src/frontend/public/assets/CREDITS.txt) before copying art.
