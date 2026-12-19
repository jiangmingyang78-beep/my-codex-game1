# Emberwood: Last Torch MVP Verification Checklist

Use this checklist for browser automation or manual playtesting. The game runs client-side in Phaser 3.90.0 and saves to `localStorage`. Rule systems live in `src/frontend/src/core` and `src/frontend/src/systems`. JSON files under `src/frontend/src/data` are the source of truth.

## R4 性能回归验收

| 操作 | 预期 |
| --- | --- |
| 触屏打开 Adventure 菜单后开始游戏并点击 Attack | Phaser 在开局时加载，攻击、画面和 HUD 正常就绪。 |
| Forest Edge 点按地图移动、尝试拖动，再保存并刷新 | 点按落到缩放后的正确格子，拖动不触发移动，刷新恢复已保存进度。 |
| 打开 Survival 世界列表，切换有效存档，再选择一个已损坏的世界 | 有效世界恢复原进度。损坏世界显示提示，当前世界仍可继续。 |
| 在触屏软件渲染、桌面 Light2D 和强制 Canvas 下启动 Survival | 各路径均能显示世界与光照。桌面 Light2D 丢失上下文后回退到 LightGrid。 |

## A5 回归验收

| 操作 | 预期 |
| --- | --- |
| 执行 `pnpm check:tapes` | 战斗、水墨和保存后继续的逐 Tick 摘要一致。 |
| 在 Adventure 中静止、移动并切换水墨 | 背包和 HUD 外壳提交次数保持稳定。水墨面板更新，离开场景后 HUD 随新场景重新绑定。 |
| 运行 `E2E_TARGET=hmr` 的 Playwright 套件 | 合法 AI 编辑替换当前实体的计划。错误操作、继承环和缺失引用显示字段路径，继续使用上一份有效数据。 |
| 在 Stage IV 移动后分别使用 `R` 和 `X` | 普通照明重烘焙跨两帧，反转和重塑同步刷新，两技能共用冷却。 |

## Survival 神话设施验收

| 操作 | 预期 |
| --- | --- |
| 用木地板连通火祭坛与进料、出料箱，放入足量酥油或小麦与干药草 | 祭品按完整组合扣除。仪式持续 12 秒，六格内能看到暖光。圣灰送到出料箱。 |
| 填满出料箱后再跑一轮，保存重载并徒手打开祭坛 | 圣灰可用 **Collect Sacred Ash** 取出。拆掉连接地板后，断开的进料箱不再被扣料。 |
| 修复营地水井后建造 Baoli Stepwell | 玩家进入五格内时自动补满水壶。冬季邻近太平缸可补水，暑季观察体温与已携带寒晶的充能。 |
| 相隔 3 至 8 格建两座 Torii Ward，各交一份御札，按两次 G | 影响层显示两端范围及连线。御札效力持续 11 天，中途重载保留剩余天数，任一端到期或拆除后连线消失。 |
| 模拟浏览器存储写入失败后切换 Agni's Diya | 游戏保留当前标签页的开关状态并提示重试。恢复存储后手动保存，刷新核对。 |

## 代码简化回归

| 操作 | 预期 |
| --- | --- |
| 冒险中打开制作面板，核对缺料配方，备齐材料后再开面板并制作 | 材料提示、可制作状态和命令结果一致，材料只扣一次。赴任务地点并核对日志中的完成状态。 |
| 在触屏冒险暂停菜单中禁用再恢复触控，返回游玩 | 禁用后控件从画面移除，恢复后沿用所选手侧，暂停或离开画面时释放持有输入。 |
| Survival 持木材选 Fence 并放置，换成煤、徒手和工具 | 木材与煤各显示适用的蓝图，两种输入选择同步到放置状态。徒手或工具隐藏蓝图区。保存后只出现一格新栅栏。 |
| Survival 种植、浇水、等待小麦达到目标再收获 | 外观、提示与采收资格同步。拾取与故事同帧触发时，重读能同时看到库存和进度。 |
| 导出 Adventure 存档，依次尝试取消导入、导入篡改副本、导入原文件 | 取消和无效文件保留主备档。原文件可导入，原主档转为备份。未来版本保留在原槽位。 |

## 照明检视

| 操作 | 预期 |
| --- | --- |
| 打开 `/survival.html?atlas=1`，选择 **Check all** | 全部首帧漫反射与法线配对通过尺寸、可见像素和透明度检查。切换分类、地形变体和分页可看到不同样本。 |
| 选择 **Point light**，移动指针并切换 **Day cycle ×60** 与 **Campfire** | 支持 WebGL 时显示 Phaser Light2D，高光随指针和环境色变化。切换 **Rain**、**Thunderstorm**、**Cold** 和理智档位可单独预览边缘效果。 |
| 按 F9 或 Esc 关闭检视台，继续玩并保存 | 回到原游戏界面，预览状态复位。Adventure 进入实际场景后也可按 F9。 |
| 打开 `/survival.html?renderer=canvas` | 世界画布的 `data-lighting` 为 `lightGrid`，继续可以保存和重读。浏览器丢失 WebGL 上下文时也应切回此状态。 |

## 背包、合成与世界信息验收

| 输入 | 复现与预期 |
| --- | --- |
| `I` → 悬停物品 → `R` | 打开 Survival 背包，悬停种子。来源中能看到由小麦合成；点小麦打开关联条目，按 Back 回到种子。 |
| 悬停物品 → `U` | 检查木材用途，核对合成、营火燃料、蓝图、营地项目与运输需求。弹窗内用 `R` / `U` 切换页签，用 `Esc` 回到原面板。Adventure 快捷栏也支持查询。 |
| 点击配方、`Shift` + 点击 | 普通点击合成一批。按住 Shift 点击种子配方，以两份小麦得到四份种子。材料扣完后点配方标题或 Preview，材料槽出现小麦虚影和 `−1`。满包时批量数量以可容纳的成品为准，材料先计入能释放的空间。 |
| 左键选中堆叠 → 右键拖过格子 → 释放 | 物品尽量平分，重复经过只计一次，其他物品占用的格子跳过。刷新后布局仍在。 |
| 手持木材 → 蓝图选择 Storage Chest → 右键建造 | 徒手点击箱子打开储物区。Shift 点击一个背包堆叠先存入对应物品，再点 Stack matching items。只有箱里已有的同类物品入箱，超出容量的数量仍在背包。点击箱中的物品可取回。 |
| 悬停世界实体 → `F1` | 作物显示当前倍率、进度和剩余时间估算。敌人显示当前掉落表，Survival 使用固定保底掉落，Adventure 显示受区域影响的概率。设施显示耐久或状态，加工设备可显示进度与等待原因。再次按 F1 或按 Esc 关闭。 |
| 手持材料并选择功能蓝图；按 `G` | 悬停世界格时看到放置预览。Survival 依次切换光照、影响与关闭，影响层的图例对应灌溉、驱怪、防御与加工设施操作范围。Adventure 用 `H` 在光照和关闭之间切换，持有中继套件时可预览未点亮的基座。 |
| 保存、刷新、继续 | 用当前版本新建游戏、建设设施并保存。刷新后用同版继续，验证箱内物品、加工进度和整理布局保留。对比范围重叠处，颜色混合且透明度加深。 |

## 0. Setup

- [ ] Run `pnpm test:simulation`, `pnpm validate:data`, and `pnpm typecheck` from the repository root. Verify the 1,000-tick replay, the startup registries, and the browser and headless typechecks.
- [ ] Run `node tests/run-unit-tests.mjs tests/attributeProgression.test.ts`. Verify rain extinction, heat conduction, tool hardness, and near/far loot using the same seeded draw.
- [ ] Run `pnpm typecheck` and `pnpm fix` from `src/frontend`.
- [ ] Check the developer console for errors at startup and during gameplay.
- [ ] Click **New Game** once to begin.
- [ ] At 1280×720, 1024×600, and 800×600, verify that the HUD, quick bar, and panel text stay readable and do not overlap.

## 1. Main gameplay loop

1. [ ] Start a game near the campfire. Verify the health, fullness, and torch bars and values, the clock and day, Fireside Woods region, and objective with 0/2 Ember Seals.
   - After collecting ore, craft an Anchor Compass at a level 2 campfire with one iron ingot and one ember dust. Verify its bearing and glow as you approach the Eastern Beacon.
2. [ ] Approach wood, stone, fiber, and berry nodes. Press E or click the interaction prompt. Verify the pickup notification, inventory increase, and disappearance of each node.
3. [ ] Press E at the campfire or click **Campfire: Craft**. In the original MVP, the panel shows nine recipes. Verify missing materials disable crafting and show the shortfall.
4. [ ] Craft an item such as a Baked Berry Cake. Materials are deducted once, counts update, and crafting and autosave notifications appear.
5. [ ] Craft the Level 2 campfire upgrade. The recipe card shows the level change, the light radius grows, and the panel shows Level 2.
6. [ ] Close the panel and wait for dusk. Check the screen tint, nightfall cue, and campfire light.
7. [ ] Step outside firelight at night to drain torchlight, then return to recharge. Verify night enemies spawn and attack.
8. [ ] Verify autosaves after dusk, dawn, and crafting. Select **Save progress** from the pause menu and verify its confirmation.
9. [ ] Reload and select **Continue Game**. Compare position, health, fullness, torchlight, inventory, campfire level, gathered nodes, defeated enemies, lit braziers, clock, and buffs with the saved state.

## 2. Key interactions

- [ ] **Full inventory.** Fill a material stack and gather again. The game rejects the pickup and keeps the resource node or dropped item.
- [ ] **Old Mill gate.** Press E before the campfire reaches Level 2 and check the rejection reason. Upgrade the campfire, then verify the gate opens and can be crossed.
- [ ] **Bandage at full health.** Press 4 or click the fourth slot. The game reports full health and keeps the Bandage.
- [ ] **Quick slots.** Keys 1–4 and clicking or tapping slots 1–4 behave alike. A stack of zero shows a notice. Quick use is disabled while paused or when a panel is open.
- [ ] **Pause.** Esc and the pause button open the menu with resume, save, sound, and return-to-title actions. Time, hunger, torchlight, and enemy positions stay fixed while paused.
- [ ] **Lost focus.** Switching tabs autosaves and pauses. Resume manually and check that no simulation jump occurred.
- [ ] **Invulnerability after a hit.** Check blinking or translucency, brief damage immunity, screen shake, and hit particles.
- [ ] **Drops.** Defeating an enemy leaves loot in place. Walk over it to collect it. A full inventory rejects pickup without losing the drop.
- [ ] **First Ember Seal.** Defeat the Old Mill guardian and collect the seal. Check the 1/2 HUD objective count, pickup notification, and new camp note.
- [ ] **Relay Brazier.** Craft it after upgrading the campfire to Level 2. Press E at the Old Mill socket. Fire and light appear, the count of available sockets decreases, and it remains lit after loading.
- [ ] **Death or storm.** At zero health, check The Fire Goes Out and the cause of death. After 75 in-game minutes without lighting the beacon, check The Storm Arrives. The summary offers restart and return to title. Death clears the run save but keeps camp notes.

## 3. Saves and recovery

Use saves created by the build under test. Earlier checked results below document past runs. See the [development save policy](OWNER_DECISIONS.md#development-builds-and-saves).

- [ ] Run saves and camp notes use separate run and meta keys.
- [ ] Corrupt the primary save JSON. With no usable backup, Continue Game is disabled and the title reports that a new run started. With a valid backup, it reports recovery and allows continuing.
- [ ] Change `schemaVersion`. The game reports the version problem and keeps running.
- [ ] Disable `localStorage`. The title says progress will not be saved. Gameplay continues, and saving reports failure.
- [ ] Mute is stored in `emberwood-torch:muted` and survives a reload.

## 4. Performance

- [ ] Particle count stays within `particleBudget`: `balance.limits.maxParticles` normally and `reducedMotionMaxParticles` under reduced motion.
- [ ] At 1280×720, check for 55–60 FPS during nights with fire, snow, and several enemies.
- [ ] Play for more than one full night and watch heap usage. Destroyed enemies, drops, and projectiles should leave no steady growth in the Phaser object count.
- [ ] Repeatedly return to title and restart. Check for duplicate listeners, leaked textures, or “key already in use” errors.

## 5. Common failure points

- [ ] **Audio unlock.** No sound or errors before a user gesture. Gathering, crafting, hits, pickups, and nightfall sound after it. Muting silences all cues.
- [ ] **React StrictMode.** The development build leaves one Phaser canvas after mounting and destroys the game on unmount.
- [ ] **Storage exceptions.** Read and write failures should leave the main loop usable.
- [ ] **Large frame delta.** Resuming a background tab or dropping frames caps delta to 0.1 seconds in the scene and `maxStepSec` in the core, preventing sudden loss of health or fullness.
- [ ] **Stale input.** Clicking buttons removes focus so Space and E cannot retrigger them. Keys pressed while paused do not replay after resuming.
- [ ] **Resize.** Integer camera scaling keeps pixels sharp. The camera follows the hero and stays within map bounds.

## 6. Original MVP limitations

- Art used runtime-generated placeholder sprites and terrain. The initial scope excluded a formal Tiled map and hand-drawn atlas.
- Web Audio synthesized the placeholder sounds without bundled audio files.
- The original 30-second development shortcut was pending. Day and night lengths use `daySec` and `nightSec` from `balance.json`.
- The Ice Gorge, Ridge Beacon, final guardian, and beacon victory were outside the initial MVP.
- The campfire panel had no sleep action. Autosave triggers were dusk, dawn, region changes, crafting, campfire upgrades, and hiding the tab.
- The initial version supported touch on quick slots and buttons. Touch movement and attack controls were outside that scope.

## 7. v3.2.0 Survival art regression

- [x] In Chrome with seed 2048, checked grass, rock, and ice shoreline textures, animated water, and ice edges.
- [x] Checked four growth states from saves. Harvested mature wheat with E and observed the drop notice.
- [x] Checked fence lines, corners, and both gate orientations. Opened an east-west gate and verified it remained open after reload.
- [x] Checked pause, resume, mode menu, inventory, technology tree, world switching, and vein selection.
- [ ] Walk shoreline corners across several seeds. Inspect seams after removing a neighboring fence, and verify passage through a north-south gate.

## 8. v3.2.0 Livestock, mineral icons, and trees

- [x] Fed a hen and sheep. Verified both feeding poses, freezing on pause, continuing on resume, and returning to idle.
- [x] Verified distinct 12×12 icons for Coal, Quartz, Copper Ore, Clay, Iron Ore, Frost Crystal, and Rock Salt, consistent in the inventory and on the ground.
- [x] Verified separate wetland, tundra, and fungal forest tree sprites in seed 2048. The fungal forest test used streamed terrain.
- [ ] Play through the full feeding-to-egg or wool cycle and inspect canopy sway at different wind speeds.

## 9. Survival rain impacts

- [x] A rainy seed 2048 save showed water ripples, rock splashes, wet grass, and highlights on ice in the same viewport.
- [x] Impacts froze on pause and resumed afterward. Reduced motion drew fewer impacts, and a clear-weather reload showed none.
- [ ] Play along a shoreline and near the campfire at night to check the effects.

## 10. Plant growth and fence previews

- [x] Three saved growth stages showed nine distinct silhouettes for Snowberry, Ice Bog Reed, and Frost Fungus. Harvesting restored seedling art and reset growth to 0 in the save.
- [x] Horizontal and vertical gate previews differed. Occupied tiles showed a blocked preview and refused construction. Vertical gate and connected fence art matched their previews.
- [ ] Playtest touch previews, drag-to-build, and natural growth transitions.

## 11. Dusk warnings, camp repairs, and landmarks

- [x] Walked through dusk and a two-wave raid in Chrome. Checked dimming, countdown, next-wave notice, and the no-more-waves notice. Leaving the 18-tile range hid beacon protection. Unit tests cover one wave and skipped nights.
- [x] Loaded a save without the new fields, contributed part of the well materials, and reloaded to verify progress. After completing the repairs, checked three decorations and that excess Wood stayed in inventory.
- [x] Filled the can manually before repairs and automatically near the restored well. Sleeping in the camp bed consumed 6 fullness. The camp hen yielded 3 eggs.
- [x] Placed and updated a landmark, selected it, checked direction and distance arrows outside the map range, deleted it to fall back to camp, and verified independent persistence after world switching.
- [x] Chrome touch emulation at 375 px covered marker placement and map controls, and Adventure started. Type checks, formatting, build, and 64 unit tests passed in that round.
- [ ] On a real phone, gather during daylight and defend through the night. Check the repair material curve and return-to-camp directions after dark.

## 12. Survival saves, encounters, and weather

- [x] Ran the `origin/v1` archive to create a legacy-layout save and loaded another cached legacy save with seed 1055306422. Both disk saves used format 8. Verified player, inventory, buildings, tilled ground, and dropped loot. The same archive save produced matching 50×32 terrain in both versions.
- [x] Created a version 2 world fixture with seed 23456. Loaded it through the normal entry point and verified player position, inventory, and 50×32 terrain, with an empty encounter list.
- [ ] Obtain original player saves for world version 2 and save formats 1 and 2.
- [x] Seed 42 exercised eight templates covering caches, traps, ambushes, and healing. After a reload, loot could be collected from the ground. Retrying after another reload granted no new items, trap damage, or spring healing. Ambush health persisted on reload, defeated enemies stayed gone, and living ambushers persisted across world switching and dawn.
- [x] Seed 3 entered White Abyss Blizzard and seed 4 entered Black Fog. Weather transitions survived reload. Time acceleration only approached the transition, while normal browser frames measured the transition and fullness. With `coldHungerPerSecond=1`, blizzard drain was 0.30 inside a heat source and 1.30 outside. Black Fog and the default blizzard both used 0.30 inside and outside.
- [x] The [November 27 screenshots](../tmp-visual-audit/survival-retest-2026-11-27/) cover eight encounters and the ambush before and after the fix. The earlier 82 screenshots were retained.

## 13. Winter phases, raids, and camp defenses

- [x] Unit tests cover day rollover, cold fronts, three phases, seeded scheduling, three warnings, wave budgets, watch beacon angles, prerequisites, windbreak fuel savings, auto-feeding hearths, and one-time dawn rewards.
- [x] A seed 42 save entered dusk in Chrome. The clock changed and the return-to-camp cue appeared. Day 2 warnings appeared around 40, 16, and 6 seconds. Seven enemies spawned after entering the long night, and surviving enemies restored after saving and reloading.
- [x] Fueled the hearth and completed all six facilities across four tiers. Used the inventory to make charcoal and medicine and consume a Warming Herb Pouch. Tier 4, fuel, products, and cold resistance expiry persisted on reload.
- [x] Moved remaining raiders onto the Stake Trap strip at just enough health for the finishing hit. Verified the trap repelled them and dawn awarded 5 Ember Dust. A reload kept the settled amount.
- [x] The production build displayed seven raiders and the T4 aura at 390 px without horizontal page overflow. Offline audio rendering covered dusk and all three raid cues, which increased in RMS amplitude.
- [x] From a fresh seed 42 save, used ordinary keyboard and mouse play to gather, craft, and defend. Both T4 facilities were complete by day 4. The balance report records overnight fuel use and the first return-to-camp warning.
- [ ] Check that phone speakers distinguish wind howls and low growls during play.

## Eternal loadout keyboard follow-up

- [x] Switch Standard allowance / Free selection and use Select all / Clear with Enter; focus remains on the action.
- [x] Select gear with Space and navigate with Tab; arrows and quick-use keys inside the panel do not control the hero.
- [x] Escape pauses preparation; Resume restores loadout focus.
- [x] Earn a resupply pick in combat, open it with Enter, and close it with Escape or Close; focus returns to its trigger and combat time continues.
- [x] Claim the final pick with Space; exactly one item is equipped, the panel closes, and Pause receives focus without an attack.
- [x] Open resupply while holding movement, release inside it, then close it; movement stays stopped until a new gameplay press.
- [x] Accumulate two picks and claim both with Space / Tab; navigation stays with the remaining gear until the last pick closes the panel.
- [x] End the Eternal run and restart with Enter; the new loadout takes focus and supports Space selection.
- [ ] Verify these interactions on physical touch devices and in Firefox / Safari.

## Survival provision follow-up

- [x] Use a Bandage when missing one Health; consume one, report Health +1, and retain the result after reloading.
- [x] Eat near full Fullness; report the displayed gain to the cap rather than the item's nominal restoration.
- [x] Eat shorter-duration hot food while a longer cold resistance is active; keep the longer expiry through save/reload.
- [x] At full Health with sufficient warmth, reject redundant warm medicine; backpack availability and the refusal reason agree and stock stays unchanged.
- [x] Unit tests confirm Cozy hot food still clears shivering, raises low temperature, and applies its existing minimum Fullness recovery when needed.
- [x] Use an empty provision quick slot; explain the shortage without changing Health or saved stock.
- [ ] Repeat on physical mobile devices and Firefox / Safari.

## Adventure authored snow follow-up

- [x] Load the original 16x16 snow PNG through the existing Adventure terrain entry; decoded baked diffuse pixels match the asset.
- [x] Generate non-flat 16x16 snow normals only for WebGL Light2D; remove temporary loader inputs after baking.
- [x] Capture baseline and updated day/night/torch-out scenes at seed 42, hero (456, 600), fixed camera and frozen core time; let visual transitions settle.
- [x] Verify brighter daytime snow and brighter, warmer torch-lit snow than the extinguished sample in WebGL, `?light2d=0` and forced Canvas.
- [x] Return a deliberate 404 for the snow PNG; retain playable procedural snow and its normal bake.
- [x] Confirm the master, public asset and production output have identical SHA-256 hashes; production new-game and reload-to-title smoke tests pass (2/2).
- [x] Reduce large-area repetition with four deterministic snow frames (original, two interior offsets, quiet interior), preserving the source border and palette; inspect fixed-seed day/night comparison.
- [x] Verify every atlas diffuse/normal frame, all 7,327 snow-based placements and actual reload stability at seed 42 across WebGL, lighting-disabled, forced Canvas and PNG-missing fallback; each unlit/Canvas bake checks 5,207 exact snow crops.
- [x] Run the full unit suite (366/366), typecheck/fix/build, and production Adventure start/reload plus Eternal HUD smoke tests (3/3).
- [ ] Review variants on physical mobile devices, Firefox / Safari and long sessions / low-end GPUs.

## Batch 7 merge verification (baseline 91210b1)

- [x] Merge cumulative ZIP changes without replacing local snow atlas/loading, HEAD wind drift, backend, dependencies or unrelated untracked files.
- [x] Run typecheck/fix/build and all 370 unit tests, including actual trail-snow save/load, older-save default, decay and unchanged terrain IDs.
- [x] Reverify WebGL, Light2D-off, Canvas and missing-PNG terrain paths with native 400x225 viewport: day/night/unlit warmth, atlas normals, 7,327 stable selections and 5,207 exact crops per unlit/Canvas path.
- [x] Production viewport tests cover 800x450, 1200x675, 1001x613, 320x220, centering, 2x DPR, reduced motion and restoring title/Eternal sizing.
- [x] Browser feature probes confirm saved coverage drives trail alpha, both stance pulses paint/expire, one normal slash highlight (none under reduced motion), riposte suppression and legacy slash API compatibility.
- [x] Check actual parallax-snow layer uploads below entities, two snow groups and identical RNG counts/simulated positions with and without parallax. Reduced motion keeps the existing no-ambient policy.
- [x] Decode the quarry sheet and draw distinct chest open/closed art; distribute DawnLike credits and license reference.
- [ ] Replay seed-52 quarry mining, chest reward/open/reload persistence, live F/G input and real hit-stop/riposte timing in-game; current probes exercise rendering methods and existing production workflows, not all new gameplay paths.
- [ ] Visually review narrow-screen toast overlap, long storms/quality adaptation, snow/ice seams and physical mobile/Firefox/Safari rendering.

## Batch 12–13 merge verification (baseline 4374726)

- [x] Pass typecheck, Biome, dependency rules and budget, the full unit suite (378/378), and production build verification.
- [x] Start Adventure, reload to title, create a seeded Survival world and open Eternal in the production build.
- [x] Craft from the Survival pack, check missing ingredients and verify blueprint requirements.
- [x] Gather in two Adventure regions, fight night raids, resume the imported checkpoint after reload, verify its backup after saving, and finish the Adventure run.
- [x] Verify snow transitions, the camp pine under moonlight and torchlight, cottage occlusion, and the Ice Ram tell.
- [x] Trigger an ice riposte and verify pool recycling, result cleanup and scene shutdown.
- [x] Verify night blizzard lightning, persisted reduced motion, and weather and enemy tells with screen shake off.
- [x] Walk from snow to bare stone, verify decoded footstep playback and mute, and measure Canvas particle reuse under mining and combat load.
- [ ] Listen to footstep levels on physical devices and assess the quarry mock-up in a playable map if adopted.

## Batch 14–15 merge verification (baseline 6d1c0aa)

- [x] Pass typecheck, Biome, dependency rules and budget, 378 unit tests, and production build verification.
- [x] Start and reload Adventure, create a seeded Survival world, and verify blizzard settings in production Chromium.
- [x] Verify two-second Survival fog blending alongside the original weather modifiers.
- [x] Compare the Adventure torch bands and ice lance outlines at fixed camera positions. Check that the 50 ms pose hold preserves counter damage, simulation time, snow and floating damage text.
- [ ] Compare the feel of consecutive counterattacks with a 50 ms pose hold on a physical device. Review the quarry and snow edge previews in a playable map if adopted.

## Batch 16–17 merge verification (baseline 6d1c0aa plus Batch 14–15)

- [x] Pass typecheck, Biome, dependency rules and budget, 378 unit tests, and the production build and entry point checks.
- [x] Pass all 16 winter Chromium cases and eight production smoke cases.
- [x] Verify snow covers footprint pixels in world coordinates while clear weather fades the tracks. Check native lamp placement and the single-target weasel outline.
- [x] Trigger ice fishing on ice and in rain. Verify the splash and reduced-motion frame, and test pine wind crossfade, shelter and mute in the development build.
- [x] Record fresh calm and raid Chromium traces and verify the sample boundaries and named render scopes in both JSON files.
- [ ] Listen to the pine wind blend on a real speaker and headset, and review the snow weasel outline under low light.

## Batch 18–21 merge verification (baseline 25e772f)

- [x] Preserve existing CI/data/hygiene gates, Windows clock margins and the Adventure checkpoint regression fix when merging the cumulative archive.
- [x] Pass the ordered local gates, 383 unit tests, Knip, the 38-warning dependency budget, production build and production entry-point checks. No baseline is relaxed.
- [x] Pass all 24 winter Chromium cases and 10 production smoke/viewport cases, with clean process exits and no skips or retries.
- [x] Verify the mine gate sign in daylight/torchlight and the return flag from both branches; inspect native screenshots.
- [x] Verify the short-slash sprite pivot, frame and unchanged damage on snow and dark rock; check wet-mud recovery and burn-marker expiry.
- [x] Verify low fog stays in world coordinates below enemy tells, and Wisp edge cues survive mute and disappear on cancellation or expiry.
- [x] Verify opt-in mining vibration only at vein completion, disabled behavior without the API, activation gating and session-only preferences with blocked storage.
- [x] Re-record cache on/off across still, shore and mining scenes: every sampled RGBA hash matches, all mining runs remove the vein, and total image calls fall by 54–69% on this desktop.
- [ ] Check actual vibration timing/strength on Android Chrome, physical mobile performance and the dim return flag near the torch edge. Long-session play, touch, Firefox/Safari and hardware GPU coverage remain open.

## Optimization 161–200 and Snow/Bow verification

- [x] Review official Phaser 3.90 GitHub implementations and React memo guidance; adopt 38 applicable candidates and retain the current owners and APIs instead of restoring retired rendering paths.
- [x] Preserve the prior 57-file Batch 18–21 working tree, CI/hygiene/data gates, balance JSON, dependency versions, release migrations and development save generation.
- [x] Pass ordered gates and all 384 unit tests, Knip, production checks and the unchanged dependency budget of 0 errors / 38 warnings.
- [x] Compare 14 AI paths against the actual pre-merge snapshot: collision order, movement, hits, spawn locations, heat and elemental state all agree.
- [x] Compare native Canvas pixels across minimap, terrain, weather, water, canopies, foliage, rain, particles, stakes, shadows and structures; include cache saturation, pool reuse, RNG and callback checks.
- [x] Verify current winter features in 24 browser scenarios; verify a real short PCM bow clip, mute and audio-buffer reuse in another browser scenario.
- [x] Complete both development Adventure regressions through victory, including save scope, shield block, gathering and raids.
- [x] Verify HUD input after settings/focus restoration, workshop prerequisites, donation, Eternal quotas, icon cooldown, touch construction, map filtering and save restoration in production Chromium.
- [ ] Verify bow sound balance on speakers/headphones and real-device frame timing, Android vibration, Firefox/WebKit and long sessions. Local operation counts do not establish an overall FPS improvement.

## Bundle milestones and automation

- [x] At the campfire, open the technology panel and donate four of six Forest Goods. Complete Homestead Kit to unlock Grain Mill. Verify reload leaves completion and rewards intact.
- [x] Hover an eligible item and press U. Check the highlight and bundle usage against the authored quantity.
- [x] Run a machine with input-only and output-only chests. Verify full storage leaves one complete batch at the machine, and opening capacity transfers it once.
- [x] Hold left-click to remove a connecting Wood Floor and confirm the disconnected container stops feeding the machine. Replace the floor and confirm processing resumes.
- [x] Cycle G or the Coverage button through Light, Influence, Automation and Off. In Automation, green is working and amber is blocked.
- [ ] Play the economy through all four bundle groups and check path readability on physical touch hardware.

## TriMyth stages 07–08

- [x] Load a generation-six seed 52 checkpoint without mythology state and preserve camp and omen records. Independently reload a released generation-three world and preserve its progress.
- [x] Build and offer bread at a Kamakura. Compare seeded dry lightning with and without a Taiping Vat. Run Agni through connected input and output chests and verify Sacred Ash after reload.
- [x] Check all 48 mythology samples in F9, verify name filtering, diffuse and normal modes, pointer-controlled Light2D, and Canvas fallback after WebGL context loss.
- [x] Interrupt a collection bundle checkpoint, recover the in-session transaction and reload without duplicating the reward. Verify pointer changes leave the F9 texture upload count stable.
- [x] Grow a seed 52 Cozy Hearth camp with earned supplies. Complete all three sanctuary bundles, reach Hearth Caravan rank three, record omens from all three traditions and reload a mature Parijata on day 17.
- [x] Verify Washi Paper unlocks at the Windbreak Hearth and test switching system reduced motion while F9 is open.
- [x] Complete a fresh Standard seed 52 run through day 18 dawn. Repel five raids, reach Ridge Caravan rank three, earn a Kodama seedling, complete all three sanctuary bundles and reload.
- [x] Verify the hearth spends fullness to recover a critically injured player who still has wheat. Bake bread as usual after recovery.
- [x] Run a fresh seed 73 Standard camp with manual combat inputs through day 12. Repel the west and south raids, withdraw from the east raid without earning ash, and spend water to ice the marked north approach.
- [x] Fish up the Old Pocket Watch and Old Copper Bell, collect Yuki Marrow and Xirang Silt, deliver the four Ridge orders, and reload rank three with nine deliveries.
- [x] Verify movement returns keyboard attack to the canvas after the camp panel closes. Follow the cold-wave snow visitor clue and verify it clears after the persisted claim.
- [ ] Check lighting readability, reduced motion and raid input on physical phones and desktop GPUs.

## Coupled survival and forecast

- [x] Replay winter rain, chilling and campfire recovery through the fixed-step simulation. Reload the condition and thermal charge.
- [x] Cross the sanity thresholds and recover through light, fire and meals. Compare seeded combat variation.
- [x] Verify first raid and disaster warnings two days ahead, no early raid, the four seasonal modifiers and deterministic dry-lightning pulses.
- [x] Load a cold, soaked Survival save and verify warming, drying, sanity recovery and Warm Stone charging. Confirm the first raid forecast from a fresh Adventure run. Both production cases pass in Chrome, Firefox and WebKit.
- [x] Run seed 52 through all four seasons and back to Mild season with default rates, a prepared pantry, and Peaceful nights. Grow and bake wheat through the UI, recover from an extinguished hearth in a cold wave, and confirm a dry lightning fire in camp.
- [x] Validate distinct cold and storm Web Audio cues, quiet behavior when muted, and continued simulation after the sanity whisper. Measure the three cues as browser-generated PCM.
- [x] Complete a fresh Standard run with earned supplies and scheduled raids.
- [ ] Check the cues on physical speakers and headphones.
- Reproduction and production browser results are recorded in [AI_HANDOFF.md](AI_HANDOFF.md).

## Dual-device phase 1 (Codex, 2026-12-02)
- [x] Keep Phaser logical canvas pixels on DPR 3, pixelated CSS scaling, 100dvh viewport and canvas touch/selection/callout protection.
- [x] Verify 16ms normal / 500ms stalled Phaser step inputs become 16ms / 50ms; preserve existing Survival 35ms limit.
- [x] Verify real WebGL loss/restore, nonblack restored image, overlapping background reasons, audio suspension/resume, Survival BFCache return and no-WebGL Canvas Continue.
- [x] Add delayed AudioContext resume regression coverage, including suspension of pending browser unlocks.
- [x] Pass ordered static/unit/build/budget gates and desktop/mobile Chromium smoke; publish 4x CPU draw-FPS/JS-heap reports in CI.
- [x] Verify vendor cache isolation and production hook absence. Budget baseline uses fixed KiB ceilings and cannot rise relative to the Git base.
- [ ] Run the new workflow on GitHub and measure real phones/Safari, network caching and long-session memory. Emulation wall time varies around the 20-second target.
- Measurements and reproduction: [DUAL_DEVICE_PHASE1.md](DUAL_DEVICE_PHASE1.md).

## Emberwood archive rendering optimizations

- [x] Compare warmed shelter pixels against the baseline while changing opacity, camera offset and radius, and resetting edge fog.
- [x] Verify fire lamps refresh after extinction or a world swap, and plants that mature in place still begin to emit light.
- [x] Verify animal and visitor draw reuse, depth updates, animation and visibility, plus the existing particle pool regression.
- [x] Run production Chrome smoke for Light2D, WebGL context loss, Canvas fallback, F9, folklore weather, camp recovery and save reload. [AI_HANDOFF.md](AI_HANDOFF.md)

## Forest Edge expedition

- [x] Open Forest Edge from the title screen and walk to the stump. Verify the keep, window, and side-opening plans change the shelterbelt, canopy, and wildlife as expected.
- [x] Keep the nest island moored. Enter the low gate on water day 4, gather timber, tie the rope, reload in the cavern, and use the high well during return flow.
- [x] Let the island drift south on water day 7. Wait at the south mooring on day 8, observe the birds, and use the willow roots to reach the same high shelf. Verify automatic retreat when the entrance floods or loses its float.
- [x] Compare concentrated and split backbay drift, the landing birds, actual deer visits and the wolf route, the two return paths, and once-per-site harvests.
- [x] Confirm the primary action below the map agrees with E and that the field guide reports night travel and water conditions. Check touch movement at a phone viewport.
- [x] Inherit a reed nursery and field map from day 15, verify the old date survives reload, and retry a rejected save without losing the current expedition.
- [x] Spend wood to build a garden fence, wait at the cabin until dusk, reload during the night, sleep to dawn, and harvest.
- [x] Verify the path selection, dawn rations, gathering, replanting, and wolf encounter with deterministic unit scenarios.
- [x] Verify touch map input at 390 px, malformed save recovery, and restart confirmation in Chromium.
- [ ] Play multiple expeditions on physical phones and review long-run resource balance. [AI_HANDOFF.md](AI_HANDOFF.md)

## Batches 41–60 integration

- [x] Reconstruct the package's exact source tree from its published baseline and merge it with the A5, Forest Edge, and Windows CI work.
- [x] Verify the ink stage cap, seal boundaries, terrain resistance, Survival estimates and receipts, and wildlife definitions in the merged unit suite.
- [x] Verify all three production entries, dependency and gzip budgets, and the existing golden tapes.
- [x] Pass 45 targeted Chromium checks across Adventure, Eternal, Survival, and Forest Edge, including the ink-seal and resupply regressions.
- [ ] Complete the full cross-browser suite and physical-device playtest. [AI_HANDOFF.md](AI_HANDOFF.md)

## X1 performance checks

X-series measurements and outstanding reruns below describe their original revisions.
Use the [current simulation checks](ci-pages.md#adventure-simulation-evidence) for new candidates.
Physical device checks require separate evidence.

- [x] Run the 3,600-tick Adventure workload with dense combat, all ink stages, both reshape routes, and a blizzard. Verify the P95 gate accepts normal execution and rejects the intentionally slowed control run.
- [x] Run the AST hygiene fixtures, Knip, static data and dependency budgets, all three golden tapes, ink tests, the full unit suite, and the production gzip budgets.
- [x] Verify all three production entry points, the Vite browser-error forwarding, and pixel equality after lossless normal-map recompression.
- [ ] Confirm the first hosted Windows run within the committed P95 budget. [AI_HANDOFF.md](AI_HANDOFF.md)

## X2 startup and rendering checks

- [x] Compare the cold page and Adventure hero chooser on the same Chrome and production preview. Verify lazy portraits and full-font fallback for a missing glyph.
- [x] Observe all eight 1×1 WebGL draws and confirm the first C, X, R and stage IV windows render ink without shader compile/link calls. Record 120 consecutive RAF intervals and WebGL draw counts.
- [x] Verify keyboard selection, ink shortcuts, reduced-motion stamp, equipment tooltip bounds, saved quick slots, Survival entry, real WebGL loss recovery and Canvas fallback.
- [x] Pass static budgets, all three golden tapes, unit tests and the production build.
- [ ] Repeat the GPU measurements on other GPU drivers and physical phones. [AI_HANDOFF.md](AI_HANDOFF.md)

## X3 simulation and loading checks

- [x] Repeat the X1 workload five times and compare tick cost, garbage collection metrics, coverage and digest. Compare unrounded state hashes for all 3,600 ticks.
- [x] Exercise 3,000 fixed-seed RLE, ink and blueprint cases, plus 2,000 spatial and distance equivalence cases.
- [x] Verify the sliced Adventure and Eternal terrain canvases against the original painter by full pixel hash.
- [x] Pass 11 production Chromium smoke cases and rerun the X2 shader probe on the final build.
- [x] Run the 0.47288 ms P95 gate twice on hosted Windows and archive the raw evidence. Both runners exceeded the budget. [AI_HANDOFF.md](AI_HANDOFF.md)
- [x] Run X1, original X3 and optimized X3 on the same `windows-2025` VM per job. Archive each uninstrumented timing, CPU profile, allocation profile and job log. [Raw evidence](perf/x3-acceptance/README.md)
- [x] Pass all five formal 0.47288 ms P95 gate runs and the three golden tapes on the Xeon Platinum 8573C acceptance job at `977975e`. Record the separate paired sample above budget. [Results](AI_HANDOFF.md)
- [x] Pass five formal P95 gate runs and three golden tapes on each of EPYC 9V74 and 9V45 at `242dfab`. [Windows jobs](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48391811729)
- [ ] Recheck `242dfab` on EPYC 7763 when the hosted runner schedules that CPU.
- [ ] Measure terrain slices and the single ground-texture upload on a physical low-end device.

## Phase 4 integration checks

- [x] Match the source archive for 3,600 ticks in each of the legacy and chemistry scenarios. Compare unrounded hero and enemy state, RNG cursors, projectiles and ordered events. Check 12,000 collision inputs and all three golden tapes.
- [x] Run production Chrome coverage for Adventure cold start, startup recovery, ice and Cinder Stride, Forest Edge save and reload, Survival polarity and mobile touch. Verify ink gestures and WebGL and Canvas batching in development Chrome.
- [x] Pass the repository's type, lint, dependency, data, hygiene, unit, production entry and bundle checks.
- [ ] Repeat the integration's P95 gate on hosted Windows. Measure mobile performance on physical hardware. The allocation target of 5,000 B/tick remains open. [AI_HANDOFF.md](AI_HANDOFF.md)

## Post-baseline batches 89–131

- [x] Reconstruct all 43 batch patches and both Forest Edge compatibility patches against their recorded source blobs. Compare the resulting changes against the current Phase 4 worktree.
- [x] Pass type, lint, dependency, data, hygiene and build checks, 982 unit tests, three golden tapes and the local Windows simulation P95 gate.
- [x] Match Phase 4 for 7,200 ticks across the legacy and chemistry scenarios and for 12,000 collision cases.
- [x] Pass 43 targeted production Chromium cases, the mobile touch smoke, eight desktop development smokes and the blizzard fog visual regression. Targeted cases include both tide arrivals and all three stale Forest Edge save paths.
- [x] Complete all 304 production Chromium batch cases across the resumed runs. Recheck the submerged-shoal notice, kiln receipt and Adventure startup on the final build. [AI_HANDOFF.md](AI_HANDOFF.md)
- [ ] Repeat performance checks on hosted Windows and a physical mobile device.
