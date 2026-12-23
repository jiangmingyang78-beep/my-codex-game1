# A pen beside the wheat

Design proposal only. The present-day choice is how much of a harvest to reserve for another planting, food or a chicken. A resident has left the pen gate open towards the field. The bird scratches in the stubble where grain fell. Its movement makes the edge of the plot legible even between harvests.

## What works today

Paths below are relative to [the frontend](../src/frontend/src/). Keep all existing plans, species and modifiers available outside this introduction.

| Action | Existing evidence | What the player can try |
| --- | --- | --- |
| Build | `data/survivalCatalog.json`, `data/survivalConfig.json`, `survival/farmBuildingTools.js` | Animal Pen (`coop`) costs 6 wood and 2 stone before modifiers. Leave one side open. A successful placement gives a chicken its home and roost. A blocked roost rejects placement before payment. |
| Plant | `survival/farmTerrainTools.js`, `survival/farmPlotClock.js`, `survival/farmCoordinates.js` | Till, sow Wheat and water the plot. Moisture and daylight permit growth. Weather affects it, so inspect the soil instead of assuming a fixed harvest time. Harvest and gather the drops. Seeds can also be crafted from Wheat. |
| Tend | `survival/farmCareAndFood.js`, `data/survivalSprites.json`, `survival/survivalEntryFarmTick.js` | Feed one Wheat to a hungry chicken. Its feed timer starts at 17 simulation seconds. Interacting while fed reports time left. When ready, interact to drop two Eggs before bonuses, then approach to collect. Sheep, wool and the camp trough bonus already exist outside this slice. |

## One repeatable turn

Start with a buildable site, materials and seed. Place one pen beside one plot, leaving a walking lane. Sow, water and wait for a ripe crop. Pick up the harvest. Reserve seed for the next sowing before deciding whether to feed the bird or keep grain for bread. A player without spare grain can plant again first. Collect eggs for provisions, sow the next crop and reuse the same pen. The first turn ends when the next crop is in the soil. Later turns need no building purchase.

**Proposed additions.** Offer a contextual hint in the existing camp panel for the next available action. Derive it from the selected plot, current stock and hen state on every open. Show the open-side rule before placement and a reminder to gather the dropped eggs. Add the stubble scratching as a cosmetic idle action near a harvested plot, with no inventory changes. Leave the current recipes, simulation timers, saves and controls intact. No new completion flag or offline clock.

## One possible echo

Past sluice plans teach the camp where water once ran. If residents reopen the channel and tend wheat beside it, the future deer can see a worn footpath beside volunteer grain on the east bank. If the channel stays closed, the old stones remain visible beside a dry bend. Preserve the existing east-bank water state independently of planting. Both routes stay observable without combat or a reward rating.

Reuse the plan discovery, repair and deer observation concepts in [the camp text](../src/frontend/src/adapters/campText.ts) and [future adapter](../src/frontend/src/adapters/futureAdapter.ts). The seeded farm and era journey need an explicit same-world connection before any such echo. The path would require approved evidence of cultivation at the channel. Never infer it from a wheat balance, a travel receipt or a deer sighting. Leave unknown history unknown. This proposal adds no event or migration.

## Verification for a later implementation

- Reuse [pen placement](../tests/e2e/survival-animal-pen-placement.smoke.spec.ts) and [wheat weather](../tests/e2e/survival-wheat-weather-moisture.smoke.spec.ts). Check zero charge on blocked placement and one bird on success.
- Repeat with a dry plot, no seeds, no spare grain and a full pack. Let the player recover without a compulsory second pen. Verify the ground drop separately from inventory credit.
- Save and reload before and after feed, ready, pickup and replant. Verify one debit per feed and one drop per ready cycle, including with the existing trough bonus. Repeat on touch and keyboard.
- Compare dry, flowing with unknown planting history, and flowing with verified planting. Leave every route open. Require owner approval and independent theme review before implementation and integration as applicable.
