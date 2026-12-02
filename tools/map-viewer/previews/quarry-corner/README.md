# Survival quarry corner

`quarry-corner.png` compares the same 12 × 7 tile mock-up in neutral light and under a modeled warm torch. Both panels use nearest-neighbor scaling at 2×. The terrain swatches are three 16 × 16 crops from Jason Perry's CC0 `ChipSet/Dungeon.png` at EasyRPG/RTP commit `993d88cbc78c658d348bbfa74a3b424d393d27e5`. Their zero-based atlas coordinates are floor (15, 5), wall (12, 6), and wall foot (13, 7). The two copper and two iron overlays are all four unmodified frames of Emberwood's `src/frontend/src/assets/survival/quarry-veins.png`.

The copper spots read warm and the iron streaks read pale in the torch panel. The wall's repeated contrast competes with the ore outlines. This preview stays in the map tools and leaves Survival terrain generation and collisions alone.

- [Credits for Dungeon.png](https://github.com/EasyRPG/RTP/blob/993d88cbc78c658d348bbfa74a3b424d393d27e5/AUTHORS.md)
- [Source atlas](https://github.com/EasyRPG/RTP/blob/993d88cbc78c658d348bbfa74a3b424d393d27e5/ChipSet/Dungeon.png)
