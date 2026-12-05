# 生存模式第四批 DawnLike 角色贴图方案

## 任务与基线

- **任务**　将独立 Survival 的主角与生存敌人切换为 DawnLike 精灵。沿用现有工具、受击、护盾和攻击预警的绘制行为。本文提供实施方案和基线源码，供 Gemini 审阅。
- **基线**　`42ecdaf3d6d5397472b3ca882abea37bdd8a9215`，即 PR #10 合并后的 `main`。附录从该 Git 对象读取源码。
- **工作区**　整理时另有野生动物互动反馈改动，涉及 `ecologyWildlife.js`、相应冒烟测试及原交接文档。第四批在此阶段只有本方案文档。
- **复现**　运行 `pnpm --dir src/frontend dev`，从标题页进入 **Survival**。在 **World** 中创建种子 `52`，观察出生、四向行走、工具动作和现有角色。敌人可在夜袭或野外遭遇中观察。确定性的测试入口见后文。
- **验收**　主角四个朝向及十种可生成的生存敌人在真实画布上使用新图集。工具、受击和攻击预警仍可辨识，旧存档可继续，图集加载失败时游戏可正常开始。Adventure、Eternal、标题界面和动物继续使用各自原有资产。

## 素材选择

DawnLikeAtlas 固定在 `b5898187c2253d9213e4ae02d7228e81cdace302`。沿用前三批的 `renamed/` 单帧文件和共享导入器。我核对了下表各候选的实际 PNG，均为有可见像素的 16×16 原图。候选是用于本游戏重着色的素材，最终选型以轮廓、方向和夜间可读性为准。  
[固定版本源码](https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302) · [固定版本命名表](https://github.com/tommyettinger/DawnLikeAtlas/blob/b5898187c2253d9213e4ae02d7228e81cdace302/image_names.tsv)

主角用四组原生方向帧 `rogue s_0..3`、`rogue n_0..3`、`rogue e_0..3`、`rogue w_0..3`，分别对应下、上、右、左。各组使用 `_0` 作为首版站立帧，行走以四帧轮播。实测 16 张源图的最底不透明像素均在第 15 行（从 0 起）。四个方向采用各自原图。

生存敌人从 `data/enemies.json` 中筛选共享且可由 `createSurvivalSeedEnemy` 创建的条目。夜袭和遭遇都使用这条创建路径，贴图用稳定的 `enemy.enemyId` 索引。运行期实例 ID 含 `night:` 前缀和序号，用于识别实例。下表的每个 DawnLike 文件名都拼接 `_0.png` 或 `_1.png`。

| 生存敌人 ID | DawnLike 文件名前缀 | 画面重点 |
| --- | --- | --- |
| `snow_weasel` | `fox` | 用冷白和浅灰重着色。集中试看尾巴和耳部，确保与灰鼠、狼、可投喂雪狐能区分。 |
| `frost_rat` | `giant rat` | 保留低伏身体和尾巴，使用冷灰。 |
| `ash_wolf` | `wolf` | 保留犬形剪影，用炭灰和余烬点色。 |
| `shadow_lynx` | `fierce lynx` | 保留猫科剪影，用暗紫灰与亮眼色。 |
| `rotted_woodcutter` | `human zombie` | 用木色和苔色区分近战人形。 |
| `cinder_husk` | `fire skeleton` | 留下肋骨空隙、焦黑与橙色轮廓重点。 |
| `frozen_guard` | `snow golem` | 先预览厚重冰蓝人形，检视夜间与积雪背景上的轮廓。 |
| `frost_crow` | `nighthawk` | 两帧翼形，使用冷黑与霜色，保留远程预警。 |
| `bog_spitter` | `salamander` | 保留贴地姿态和苔绿色，保留吐弹预警。 |
| `ember_wisp` | `wisp` | 保持小型浮空轮廓，使用暖色，并测试与营火的对比。 |

素材标注沿用前三批的格式。署名包含 DragonDePlatino、DawnBringer 和整理发布图集的 Tommy Ettinger，注明 CC BY 4.0、上游版本、实际采用的文件及改色、构图等改动。可在游戏或发布版可读的素材致谢位置列出。  
[作者发布页](https://lpc.opengameart.org/content/dawnlike-16x16-universal-rogue-like-tileset-v181) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## 离线生成与图集数据

1. 新建 `tools/character-art/build.mjs`，追加 `pnpm assets:characters`。复用 `tools/art-remap.mjs` 的 `loadDawnlike`、`remapSprite`、`blitCell` 和 `INK`，以及 `tools/hero-sheets/png.mjs` 的 `encodeRgbaPng`。目录可使用 `.cache/character-art/`。下载仅发生在构建素材时，游戏从 Vite 打包的本地 PNG 加载。
2. 以 `docs/ART_STYLE_SPEC.md` 的 32×32 角色画布和 `#141824` 外轮廓为参照。源像素按 1:1 放入透明画布。原始 Rogue 高度为 15–16 px，首版可先用原尺寸排查脚底和持物，最终主角的 18–22 px 站立高度可通过少量手修衣身和靴子达到。避免插值缩放和逐帧自动居中。以游戏原角色与周围 16 px 地块一起校对。
3. 主角沿用 `survivalSprites.json` 的 `heroCloth` 色板，生成 `cloak`、`leather`、`mail`、`hurt` 四组。将源 `140c1c` 映射到 `INK`，再区分衣物、皮肤、皮具、金属的颜色角色。Rogue 的同一源色可能同时出现在盔帽和身体，必要时按手工区域选择衣物像素。侧向帧的金色细节也需要与持物叠层一起预览，处理看起来像重复道具的像素。
4. 敌人使用每个 ID 的独立配色，生成普通帧和对应受击帧。受击变体沿用同一不透明轮廓、帧顺序和锚点。使用固定顺序打包，一并输出 `character-sprites.png`、`character-sprites.LICENSE.txt` 和 `survivalCharacterSheet.json`。PNG 与许可放 `src/frontend/src/assets/survival/`，JSON 放 `src/frontend/src/data/`。
5. 预期 104 个单元，含主角 4 套外观 × 4 个朝向 × 4 帧及敌人 10 种 × 2 个状态 × 2 帧。按每行 8 格、每格 32×32 打包时为 256×416。可用 `--preview` 生成带方向和敌人 ID 的最近邻放大预览，并检查两次构建输出一致。

建议的 JSON 契约用以下 TypeScript 表达。JSON 中各帧只存单元索引和绘制锚点，运行期根据索引裁图。

```ts
type Facing = "south" | "north" | "east" | "west";
type HeroLook = "cloak" | "leather" | "mail" | "hurt";
type Frame = { cell: number; anchorX: number; anchorY: number };
type Cycle = readonly [Frame, ...Frame[]];

type CharacterSheetData = {
  tile: 32;
  columns: number;
  frameCount: number;
  hero: Record<HeroLook, Record<Facing, Cycle>>;
  enemies: Record<string, {
    sourceFacing: "left" | "right" | "neutral";
    normal: Cycle;
    hit: Cycle;
  }>;
};
```

构建或数据校验应检查图集尺寸、索引范围、必需主角朝向、十个敌人 ID、普通帧与受击帧对应关系，以及有效的不透明区域。帧锚点按共同地基设定。现有 `links.shadow` 在角色坐标 `y + 3` 处画接地阴影，可先让角色鞋底约在 `y + 2`，随后按截图校正。鸟和灵体的实体锚点保持固定，让翅膀和外焰在画布内部变化。

## 接入现有渲染链

### 加载与缓存

- 新建 `game/textures/survivalCharacterArt.ts`，按 `survivalStructureArt.ts` 的思路实现可失败的异步加载。导出查找主角帧和敌人帧的接口，兼容 `links.sprite` 需要的 `{ image, anchorX, anchorY }`。缓存每个 atlas 单元的独立小型 Canvas 和固定帧描述符，避免每帧创建 Canvas、读像素和调色。
- 在 `survival/main.js` 的并行资源加载中加角色图集，将创建后的对象作为可选参数传给 `wireSurvivalRenderer`。该函数把它传进 `createSurvivalRenderer` 的依赖对象。**同时在 `renderer.js` 的绑定白名单列入该键**，才能让两个角色渲染器拿到它。该路径允许 `wireSurvivalRenderer(run)` 的原调用形式继续工作。
- 新图集无效时回落旧画法。某个角色未映射时仅回落该角色。使用现有 `links.sprite` 绘制小型 Canvas，`NormalSurface` 会按贴图对象生成、复用匹配 Alpha 的法线。保留已有 Canvas/LightGrid 回退、Light2D、阴影和 VFX 接口。

### 主角

在 `rendererHero.js` 用 `mode === "survival"` 选择新人物身体。动作期间继续以 `action.dx/dy` 决定方向，否则用 `player.dx/dy`。保留当前的方向阈值 `abs(dy) > abs(dx)`，然后把侧向拆成 east/west。用 `player.walk` 现有的 0–40 循环选 4 帧，站立、动作中或减少动态效果时可选站立帧，继续运用动作已有的抬升 `pose?.[3]`。走动时由新贴图本身表现腿部，原先矩形脚只在旧身体分支绘制。

继续使用同一套工具和物品手部轨迹、动作帧、挥砍弧、受击闪烁和阴影。朝上时手和工具先画，其他方向在身体后绘制手与工具，即显示在身体上层。保留原有 `drawHand()` 调用次序，预览四向斧、锄、镐、浇水壶以及持物。当前工具参数、`action.kind` 和攻击判定仍由原逻辑提供。

### 敌人

在 `rendererEnemies.js` 的身体绘制段按 `mode === "survival"` 与 `e.enemyId` 查询图集。复用现有相位 `Math.floor(tick * 7 + e.index) % 2`，减少动态效果时选第 0 帧。真实侧向素材按 `sourceFacing` 和 `e.dirX` 决定翻转，正面或左右近对称素材可用 `neutral`。纵向追逐时使用默认正向素材，不旋转图像。受击用当前 `(e.hurtTimer ?? e.stun) > 0` 切换同相位的受击帧。

保留已有的出入视野淡出、脚底阴影、受击挤压、燃烧标记和按 Y 排序。继续画冲撞线、近战预警圈、投射物和范围攻击标记、护盾与血条。旧的 `batUp`、`batDown`、`stone` 等兜底键留在现有查找分支，供未命中图集的实例与旧模式使用。主角与敌人的存档字段、逻辑坐标、AI、碰撞、掉落、伤害和平衡值保持现有契约。

## 验证步骤

1. 先检查图集预览。并排看 Rogue 四向站立和步态、四种衣物及受击配色，还有敌人的两帧。重点看雪地的 `frozen_guard`、夜里的 `shadow_lynx`、`snow_weasel` 与雪狐的区别，以及翻转时脚底是否横跳。
2. 生产版 Playwright 进种子 `52`。沿用 `tests/e2e/survival-structure-art.smoke.spec.ts` 的 Canvas 探针，在图集裁图时标记小画布，之后确认主角源帧和至少一只敌人的源帧真的被 `#game` 绘制。移动四向并捕获同一摄像机参考下的脚底、手部和工具，核对减少动态效果时的帧选择。
3. 建立确定性的夜袭或遭遇夹具。可以从正常游戏存出的有效测试档恢复活跃夜袭的 `survival.raiders`，按既有字段放置一只扑击类和一只远程类，随后观察预警、动画、受击和存档重载。十个 ID 各做一次可见样本检查，敌人的出现坐标或相位通过测试数据布置。
4. 验证图集加载失败时的旧角色路径、普通 Canvas、`/survival.html?renderer=canvas` 强制回退，以及 WebGL 可用时的 Light2D。确认 Adventure 和 Eternal 的外观保持原样。检查建造、采集和读档仍可操作。
5. 实施后依次运行 `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`、`pnpm build`，再运行相关生产版无头冒烟。按项目约定更新 `docs/AI_HANDOFF.md` 和 `docs/HANDOFF.md`，记录实测结果。

本方案已经核验基线的渲染和资源接线源码，以及上游 36 张候选 PNG 的尺寸和透明边界。成品重着色、动作对齐和运行时验收留待实施阶段。

## 基线源码附录

下面的代码来自 `42ecdaf3d6d5397472b3ca882abea37bdd8a9215`。标为摘录的小节只包含所列行，完整文件可用对应路径从 Git 基线读取。  
[基线 Git 树](https://github.com/jiangmingyang78-beep/my-codex-game1/tree/42ecdaf3d6d5397472b3ca882abea37bdd8a9215)

### src/frontend/src/survival/rendererHero.js

```js
import animationFrames from "../data/survivalAnimationFrames.json";
import { lerp } from "../systems/survival/survivalNoise.ts";
import {
  deep,
  heroArt,
  heroCloth,
  ink,
  ivory,
  slate,
} from "./characterSprites.js";
import { itemArt } from "./itemSprites.js";

const { walkFrames, actionFrames } = animationFrames;
export function createRendererHero(deps, links) {
  const { ctx, getState, heldQuickItem, heldTool, loadout, combatWeapon } =
    deps;
  function hero() {
    const { mode, survival, player, tick, flash, reducedMotion } = getState();
    const { x, y } = player;
    if (
      !reducedMotion &&
      player.hurt > 0 &&
      flash === 0 &&
      Math.floor(tick * 13) % 2 === 0
    )
      return;
    const action = player.action;
    const dx = action?.dx ?? player.dx;
    const dy = action?.dy ?? player.dy;
    const side = dx < 0 ? -1 : 1;
    const face =
      Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? "back" : "front") : "side";
    const [left, right, bob, arm] =
      walkFrames[
        player.moving ? Math.floor((player.walk / 40) * walkFrames.length) : 0
      ];
    const poses = action && actionFrames[action.kind];
    const progress = action ? action.elapsed / action.duration : 0;
    const pose =
      poses?.[Math.min(poses.length - 1, Math.floor(progress * poses.length))];
    const gear = loadout();
    const equipped = (slot) =>
      gear?.inventory.find((item) => item.id === gear.equipped[slot])?.base;
    const idleTool =
      mode === "survival" && heldTool() === "water" ? "can" : null;
    const heldItem =
      mode === "survival" && !idleTool && !action ? heldQuickItem() : null;
    const blade =
      equipped("weapon") ??
      (survival?.stock.emberBlade > 0
        ? "emberBlade"
        : survival?.stock.ironEdge > 0
          ? "sword"
          : "worn");
    const weaponId = (action ? action.tool : idleTool) ?? blade;
    const armor = flash > 0.13 ? "hurt" : (equipped("armor") ?? "cloak");
    const boot = equipped("boots");
    const bootColor =
      boot === "runner"
        ? "#a47754"
        : boot === "swift"
          ? "#8eb8c2"
          : mode === "survival" && survival?.stock.trailBoots > 0
            ? "#d1b780"
            : "#a9bbb6";
    links.shadow(x, y, 15);
    const lift = pose?.[3] ?? bob;
    const handX = pose
      ? x + dx * pose[0] + (face === "side" ? 0 : 3)
      : x + side * 5;
    const handY = pose ? y + dy * pose[0] * 0.63 + pose[1] : y - 3 + bob;
    const angle = pose
      ? Math.atan2(dy, dx) + Math.PI / 2 + pose[2]
      : side * arm;
    const drawHand = () => {
      if (pose) {
        const shoulderX = x + Math.sign(handX - x) * 3;
        const shoulderY = y - 4 + lift;
        for (let i = 1; i <= 3; i++) {
          links.rect(
            ink,
            lerp(shoulderX, handX, i / 4) - 1,
            lerp(shoulderY, handY, i / 4) - 1,
            3,
            3,
          );
          links.rect(
            heroCloth[armor].b,
            lerp(shoulderX, handX, i / 4),
            lerp(shoulderY, handY, i / 4) - 1,
            2,
            2,
          );
        }
      }
      if (heldItem) {
        ctx.drawImage(
          itemArt[heldItem.key].image,
          Math.round(handX) - 4,
          Math.round(handY) - 5,
          8,
          8,
        );
      } else links.heldWeapon(weaponId, handX, handY, side, angle);
      links.rect("#dba27d", handX - 1, handY - 1, 2, 2);
    };
    if (face === "back") drawHand();
    for (const [offsetX, offsetY] of [left, right]) {
      const footY = y + 1 + (pose ? 0 : offsetY);
      const footX = x + offsetX - 1 + (face === "side" ? side : 0);
      links.rect(ink, footX - 1, footY - 2, 4, 5);
      links.rect(deep, footX, footY - 2, 2, 2);
      links.rect(bootColor, footX, footY, 3, 1);
      links.rect(slate, footX, footY + 1, 3, 1);
    }
    links.sprite(
      heroArt[armor][face],
      x + (pose ? Math.round(dx * lift) : 0),
      y + lift,
      face === "side" && side < 0,
    );
    if (face !== "back") drawHand();
    const weapon = combatWeapon();
    if (action?.kind === "attack" && progress < 0.7) {
      const heading = Math.atan2(dy, dx);
      const span = weapon.arc > 0.4 ? 1.25 : weapon.arc < 0 ? 2.55 : 1.92;
      ctx.save();
      ctx.globalAlpha = 1 - progress / 0.7;
      for (let i = 0; i < 11; i++) {
        const edge = i / 10;
        const swingAngle =
          heading + (edge - 0.5) * span + (progress - 0.12) * 0.7;
        const radius = weapon.range * (0.48 + progress * 0.32 + edge * 0.07);
        links.rect(
          i > 5 ? ivory : weapon.color,
          x + Math.cos(swingAngle) * radius,
          y - 5 + Math.sin(swingAngle) * radius,
          2,
          i > 5 ? 2 : 1,
        );
      }
      ctx.restore();
    }
  }

  return { hero };
}
```

### src/frontend/src/survival/rendererEnemies.js

```js
import { despawnAlpha } from "../systems/combat/spawnRules.ts";
import { enemyArt } from "./characterSprites.js";
import { SIZE, clamp } from "./config.js";

export function createRendererEnemies(deps, links) {
  const {
    ctx,
    enemyProjectiles,
    enemyAoeZones,
    tuning,
    getState,
    shieldRaised,
  } = deps;
  function drawSeedTelegraph(e) {
    const { attack } = e._def;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#ff985f";
    ctx.fillStyle = "rgba(246,120,90,.20)";
    ctx.beginPath();
    if (e.seedType === "lunge") {
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(
        e.x + e.dirX * attack.distanceTiles * SIZE,
        e.y + e.dirY * attack.distanceTiles * SIZE,
      );
    } else if (e.seedType === "stalk_melee") {
      const { x, y } = e;
      const reach = attack.reachTiles * SIZE;
      ctx.ellipse(x, y, reach, reach * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.aimX !== undefined && e.aimY !== undefined) {
      if (attack.mode === "projectile") {
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.aimX, e.aimY);
        ctx.moveTo(e.aimX + 5, e.aimY);
        ctx.arc(e.aimX, e.aimY, 5, 0, Math.PI * 2);
      } else {
        const radius = (attack.radiusTiles ?? 1.2) * SIZE;
        ctx.arc(e.aimX, e.aimY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemyThreats() {
    ctx.save();
    for (const zone of enemyAoeZones) {
      if (!links.inView(zone.x, zone.y, zone.radius + 2)) continue;
      ctx.globalAlpha = clamp(zone.remaining / 0.28, 0, 1);
      ctx.strokeStyle = "#ffe0a4";
      ctx.fillStyle = "rgba(248,122,91,.36)";
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const shot of enemyProjectiles) {
      if (!links.inView(shot.x, shot.y, 8)) continue;
      links.rect("#bba4ec", shot.x - 2, shot.y - 6, 5, 4);
      links.rect("#fff4d3", shot.x - 1, shot.y - 5, 3, 2);
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    const { player, lit, tick } = getState();
    if (
      e.hp <= 0 ||
      !links.inView(e.x, e.y) ||
      (e.id === "keeper" && lit.size < 3)
    ) {
      return;
    }
    if (e._def) {
      const alpha = despawnAlpha(e, player, tuning.despawnRadius * SIZE, SIZE);
      ctx.save();
      ctx.globalAlpha *= alpha;
    }
    const { x, y } = e;
    const boss = e.id === "keeper";
    const bat = e.id === "bat";
    const shield = e.id === "shield";
    const elite = e.max > 2;
    const bob = Math.floor(tick * 7 + e.index) % 2;
    links.shadow(x, y, boss ? 21 : 14);
    if (e._def && e.phase === "windup") drawSeedTelegraph(e);
    if (e.wind > 0) {
      for (let i = 0; i < 8; i++) {
        links.rect(
          "#f7ae72",
          x + Math.cos(i * 0.785) * 13,
          y + Math.sin(i * 0.785) * 9,
          2,
          1,
        );
      }
    }
    const art =
      enemyArt[e.enemyId] ??
      enemyArt[bat ? (bob ? "batUp" : "batDown") : shield ? "stone" : e.id];
    const hurt = (e.hurtTimer ?? e.stun) > 0;
    links.sprite(
      hurt ? art.hit : art.normal,
      x,
      y - (bat ? 3 : 0) - bob,
      e._def ? e.dirX < 0 : !boss && !bat && player.x < x,
    );
    if (shield) {
      const angle = e.shieldAngle ?? Math.PI;
      const raised = shieldRaised(e);
      const sx = x + Math.cos(angle) * (raised ? 8 : 10);
      const sy = y + Math.sin(angle) * 5 - (raised ? 9 : 5);
      links.rect("#272a36", sx - 3, sy - 2, 8, 11);
      links.rect("#775e50", sx - 2, sy - 1, 6, 9);
      links.rect(raised ? "#ddd5b3" : "#929184", sx - 1, sy, 4, 6);
      links.rect("#8b786c", sx + 1, sy + 1, 2, 6);
      if (!raised) links.rect("#f2a477", x - 2, y - 16, 4, 2);
    }
    if (elite || e.hp < e.max) {
      const w = boss ? 26 : 15;
      const barX = x - w / 2;
      const barY = y - (boss ? 25 : 20);
      links.rect("#211923", barX, barY, w, 3);
      links.rect("#ed927a", barX, barY, Math.round((w * e.hp) / e.max), 2);
    }
    if (e._def) ctx.restore();
  }

  return { drawSeedTelegraph, drawEnemyThreats, drawEnemy };
}
```

### src/frontend/src/survival/characterSprites.js

```js
import survivalSprites from "../data/survivalSprites.json";
import { createSurvivalAnimalArt } from "../game/textures/survivalAnimalArt.ts";
import { ENEMY_TEXTURE_DEFS } from "../shared/monsterCatalog.js";
import { pixelArt } from "./colorAndPixelArt.js";

export const { ink, deep, shade, slate, silver, ivory } =
  survivalSprites.palette;
export const { heroCloth, shrineRunes, animalFeedTime } = survivalSprites;
const { sealRune } = survivalSprites;

export const heroArt = Object.fromEntries(
  Object.entries(heroCloth).map(([material, cloth]) => [
    material,
    Object.fromEntries(
      Object.entries(survivalSprites.heroPatterns).map(([face, pattern]) => [
        face,
        pixelArt(
          pattern,
          {
            o: ink,
            k: "#2d5c62",
            h: "#b5dec2",
            m: "#76b49e",
            ...cloth,
            n: "#ecb477",
            f: "#d99b76",
            s: "#f5cda1",
            e: "#354050",
            g: "#c38c58",
          },
          6,
          15,
        ),
      ]),
    ),
  ]),
);

const hitPalette = {
  o: ink,
  H: "#fff4d3",
  M: "#ffe4b6",
  D: "#b69285",
  O: "#634e60",
  E: "#fff9e3",
  d: "#b69285",
};

export const enemyArt = Object.fromEntries(
  Object.entries(survivalSprites.enemyPatterns).map(([id, pattern]) => {
    const [H, M, D, O, E] = survivalSprites.enemyColors[id];
    const rows = pattern.trim().split(/\s+/);
    const anchor = Math.floor(rows[0].length / 2);
    const bottom = rows.length - (id.startsWith("bat") ? 0 : 2);
    return [
      id,
      {
        normal: pixelArt(
          pattern,
          { o: ink, H, M, D, O, E, d: D },
          anchor,
          bottom,
        ),
        hit: pixelArt(pattern, hitPalette, anchor, bottom),
      },
    ];
  }),
);

for (const def of ENEMY_TEXTURE_DEFS) {
  const enemyId = def.key.slice("enemy:".length);
  const seedHit = Object.fromEntries(
    Object.keys(def.palette).map((key) => [
      key,
      key === "o" ? "#ffe4b6" : "#fff4d3",
    ]),
  );
  enemyArt[enemyId] = {
    normal: pixelArt(
      def.pattern,
      def.palette,
      def.anchorX,
      def.anchorY,
      def.size,
      def.refine,
    ),
    hit: pixelArt(
      def.pattern,
      seedHit,
      def.anchorX + 1,
      def.anchorY + 1,
      def.size + 2,
      false,
    ),
  };
}

export const animalArt = createSurvivalAnimalArt(pixelArt);
export const pedestalArt = pixelArt(
  survivalSprites.pedestalPattern,
  { o: ink, d: deep, s: shade, l: slate, h: silver },
  7,
  10,
);
export const shrineRune = (pattern, color) =>
  pixelArt(pattern, { r: color }, 2, 2, 0, false);
export const createSealRunes = (altars) =>
  altars.map(({ color }) => shrineRune(sealRune, color));
export const dullSealRune = shrineRune(sealRune, "#9599a0");
```

### src/frontend/src/data/survivalAnimationFrames.json

```json
{
  "walkFrames": [
    [[-2, 0], [2, 0], 0, -0.28],
    [[-3, -1], [2, 1], -1, -0.09],
    [[-2, -2], [1, 0], 0, 0.18],
    [[-2, 0], [2, 0], 0, 0.3],
    [[-2, 1], [3, -1], -1, 0.07],
    [[-1, 0], [2, -2], 0, -0.14]
  ],
  "actionFrames": {
    "attack": [
      [7, -6, -0.58, -1],
      [10, -5, 0, 0],
      [9, -4, 0.57, 0],
      [7, -3, 1.02, 1],
      [5, -4, 0.7, 0]
    ],
    "shoot": [
      [7, -6, 0, -1],
      [8, -6, 0, -1],
      [7, -5, 0.12, 0],
      [5, -4, 0.44, 0]
    ],
    "chop": [
      [8, -6, 0.12, 0],
      [10, -4, 0.85, 1],
      [7, -4, 1.25, 1],
      [5, -6, -0.7, 0],
      [5, -7, -1.03, -1]
    ],
    "dig": [
      [8, -5, 0.58, 0],
      [10, -3, 1.04, 1],
      [9, -4, 0.77, 1],
      [5, -6, -0.45, 0]
    ],
    "reach": [
      [5, -4, 0.8, 0],
      [8, -3, 1.27, 1],
      [9, -3, 1.36, 1],
      [5, -4, 0.7, 0]
    ],
    "pour": [
      [6, -5, 0.62, 0],
      [8, -4, 1.16, 0],
      [8, -4, 1.65, 1],
      [7, -5, 1.5, 0],
      [5, -4, 0.52, 0]
    ],
    "craft": [
      [5, -5, -0.6, 0],
      [6, -7, -0.92, -1],
      [9, -4, 0.5, 1],
      [7, -4, 1.07, 1],
      [5, -6, -0.54, 0],
      [8, -4, 0.82, 1],
      [6, -5, 0.34, 0]
    ]
  }
}
```

### src/frontend/src/survival/rendererPrimitives.js 第 1–29 行

```js
import { dullSealRune, pedestalArt } from "./characterSprites.js";
import { point } from "./config.js";

export function createRendererPrimitives(deps, actionState) {
  const { ctx, gate, survivalViews, getState, castShadow, getTerrainHelpers } =
    deps;
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function sprite(art, x, y, mirror = false) {
    const left = Math.round(x) - art.anchorX;
    const top = Math.round(y) - art.anchorY;
    if (!mirror) {
      ctx.drawImage(art.image, left, top);
      return;
    }
    ctx.save();
    ctx.translate(2 * Math.round(x) + 1, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(art.image, left, top);
    ctx.restore();
  }

  function shadow(x, y, w) {
    castShadow(x, y + 3, w * 0.67, 3, 0.55);
    rect("#121c25", x - w / 2, y + 3, w, 3);
  }
```

### src/frontend/src/survival/rendererFrameActors.js 第 1–43 行

```js
import { drawBurnStatus } from "./burnStatusArt.js";
import { itemArt } from "./itemSprites.js";

const byActorY = (a, b) => a.y - b.y;

export function createRendererFrameActors(deps, links) {
  const { survivalViews, drawParticles, drawArrows, addGearActors } = deps;
  const actors = [];
  const enemyActors = new WeakMap();
  let player;
  let survival;
  const playerActor = {
    y: 0,
    draw: () =>
      links.squashed(
        player.x,
        player.y + 3,
        player.sqx ?? 1,
        player.sqy ?? 1,
        links.hero,
      ),
  };

  function enemyActor(enemy) {
    let actor = enemyActors.get(enemy);
    if (!actor) {
      const drawEnemy = () => links.drawEnemy(enemy);
      actor = {
        y: 0,
        draw: () => {
          const hit = Math.min(1, (enemy.hurtTimer ?? enemy.stun ?? 0) * 3.5);
          links.squashed(
            enemy.x,
            enemy.y + 4,
            1 + 0.1 * hit,
            1 - 0.1 * hit,
            drawEnemy,
          );
          if (survival) drawBurnStatus(links.rect, enemy, survival.age);
        },
      };
      enemyActors.set(enemy, actor);
    }
```

### src/frontend/src/survival/main.js 第 50–74 行

```js
const { loadWorldTuning } = entryImports;
const [tuning, oreSheet, treeSheet, rockSheet, structureSheet] =
  await Promise.all([
    // Activities replace the placeholder after tuning has loaded.
    loadWorldTuning(() => assembly.clearRaidPaths()),
    loadQuarryVeins(),
    loadTreeSheet(),
    loadRockSheet(),
    loadStructureSheet(),
  ]);
assembly.tuning = tuning;
const state = Object.assign(assembly, initializeSurvivalEntryState(assembly));
initializeSurvivalEntrySession(state);
wireSurvivalEnvironment(state);
wireSurvivalWorld(state, treeSheet, structureSheet);
wireSurvivalSaveGear(state);
wireSurvivalProjects(state);
wireSurvivalActivities(state);
wireSurvivalCombat(state);
wireSurvivalEcology(state, oreSheet, rockSheet);
wireSurvivalHud(state);
const run = Object.assign(state, wireSurvivalFarming(state));
wireSurvivalTransparency(run);
wireSurvivalRenderer(run);
const drawWorld = run.draw;
```

### src/frontend/src/survival/survivalEntryRenderer.js 第 1–53 行

```js
// @ts-check
import { entryImports } from "./survivalEntryImports.js";

const { createSurvivalRenderer } = entryImports;

/** @param {import("./survivalRunContext").SurvivalRunContext} run */
export function wireSurvivalRenderer(run) {
  ({
    rect: run.rect,
    sprite: run.sprite,
    shadow: run.shadow,
    startAction: run.startAction,
    actionAt: run.actionAt,
    drawBuildBounce: run.drawBuildBounce,
    inView: run.inView,
    clearVisibleCells: run.clearVisibleCells,
    draw: run.draw,
    resetCamera: run.resetCamera,
  } = createSurvivalRenderer({
    basinFogEnabled:
      !import.meta.env.DEV ||
      !new URLSearchParams(globalThis.location?.search).has("noBasinFog"),
    terrainCacheEnabled:
      !import.meta.env.DEV ||
      new URLSearchParams(globalThis.location?.search).get("terrainCache") !==
        "0",
    /** @type {typeof run.clearCombatPath} */
    clearCombatPath: (from, to) => run.clearCombatPath(from, to),
    ctx: run.ctx,
    drawCoverage: run.drawCoverage,
    canvas: run.canvas,
    camp: run.camp,
    getWell: () => run.well,
    altars: run.altars,
    gate: run.gate,
    core: run.core,
    enemyProjectiles: run.enemyProjectiles,
    enemyAoeZones: run.enemyAoeZones,
    tuning: run.tuning,
    contentId: run.contentId,
    paintElementRect: run.paintElementRect,
    survivalViews: run.survivalViews,
    weatherRenderer: run.weatherRenderer,
    rainArt: run.rainArt,
    wildPlants: run.wildPlants,
    oreTypes: run.oreTypes,
    rockArt: run.rockArt,
    plantArt: run.plantArt,
    cultivatedPlantArt: run.cultivatedPlantArt,
    cultivatedPlantStages: run.cultivatedPlantStages,
    wildAnimalArt: run.wildAnimalArt,
    wildSpeciesById: run.wildSpeciesById,
    getState: () => run,
```

### src/frontend/src/survival/renderer.js 第 19–47 行

```js
export function createSurvivalRenderer(deps) {
  const bindings = {};
  for (const key of [
    "ctx",
    "drawCoverage",
    "basinFogEnabled",
    "clearCombatPath",
    "terrainCacheEnabled",
    "canvas",
    "camp",
    "getWell",
    "altars",
    "gate",
    "core",
    "enemyProjectiles",
    "enemyAoeZones",
    "tuning",
    "contentId",
    "paintElementRect",
    "survivalViews",
    "weatherRenderer",
    "rainArt",
    "wildPlants",
    "oreTypes",
    "rockArt",
    "plantArt",
    "cultivatedPlantArt",
    "cultivatedPlantStages",
    "wildAnimalArt",
```

### src/frontend/src/survival/renderer.js 第 102–124 行

```js
  ]) {
    bindings[key] = deps[key];
  }

  const actionState = {
    sealRunes: createSealRunes(bindings.altars),
    visibleCells: null,
    camSX: null,
    camSY: null,
  };
  const links = {};
  Object.assign(links, createRendererPrimitives(bindings, actionState));
  Object.assign(links, createRendererTerrain(bindings, links));
  Object.assign(links, createRendererHeroTools(bindings, links));
  Object.assign(links, createRendererHero(bindings, links));
  Object.assign(links, createRendererEnemies(bindings, links));
  Object.assign(links, createRendererWeatherFx(bindings, links));
  Object.assign(links, createRendererCursor(bindings, actionState, links));
  Object.assign(links, createRendererGroundItems(bindings, links));
  Object.assign(links, createRendererStructures(bindings, links));
  Object.assign(links, createRendererWildlife(bindings, links));
  Object.assign(links, createRendererSurvivalActors(bindings, links));
  Object.assign(links, createRendererWorldScenery(bindings, links));
```

### src/frontend/src/shared/monsterCatalog.js 第 11–62 行

```js
const ALL_SEED_ENEMIES = loadDataFiles().enemies.enemies.filter(
  (def) => def.seedType,
);
export { ENEMY_TEXTURE_DEFS, applyEnemyHit };

const enemyById = new Map(ALL_SEED_ENEMIES.map((def) => [def.id, def]));

function getEnemyDef(enemyId) {
  return enemyById.get(enemyId);
}

const sharedEnemies = ALL_SEED_ENEMIES.filter(
  (def) => def.scope === "shared" && def.seedType !== "warden_phase",
);
const earlyEnemies = sharedEnemies.filter((def) => def.maxHp <= 4);
const midgameEnemies = sharedEnemies.filter((def) => def.maxHp <= 6);

export function getSharedSurvivalEnemies(day = 1) {
  if (day <= 2) return earlyEnemies;
  if (day <= 5) return midgameEnemies;
  return sharedEnemies;
}

export function createSurvivalSeedEnemy(enemyId, x, y, index, enemy = {}) {
  const base = getEnemyDef(enemyId);
  if (base?.scope !== "shared" || base.seedType === "warden_phase")
    throw new Error(`The survival pattern is not available: ${enemyId}`);
  const tier = spatialTier(
    { x: x / SURVIVAL_TILE_SIZE, y: y / SURVIVAL_TILE_SIZE },
    SURVIVAL_CAMP,
    "survival",
  );
  const def = scaleEnemyDefinition(base, tier);

  enemy.id = `night:${enemyId}:${index}`;
  enemy.enemyId = enemyId;
  enemy.seedType = def.seedType;
  enemy._def = def;
  enemy.baseMax = base.maxHp;
  enemy.awareness = spatialScale("awareness", tier);
  enemy.x = x;
  enemy.y = y;
  enemy.index = index;
  enemy.home = { x, y };
  enemy.hp = enemy.max = def.maxHp;
  enemy.phase = "chase";
  enemy.phaseSec = 0;
  enemy.dirX = 0;
  enemy.dirY = 1;
  enemy.hitDone = false;
  enemy.stun =
    enemy.hurtTimer =
```

### src/frontend/src/survival/survivalEntryModeChange.js 第 104–165 行

```js
    if (!fallen && !run.clearAt(run.player.x, run.player.y)) {
      Object.assign(run.player, point(5, 16));
    }
    for (const site of run.seededWorld?.encounters ?? []) {
      if (run.survival.encounterProgress.spent.includes(site.id)) {
        run.spawnEncounterEnemies(site, run.survival.encounterEnemies ?? {});
      }
    }
    run.seedNearbyPlants();
    run.updateWildlife();
    run.dayTime = run.survival.age % run.DAY_SECONDS;
    run.updateCampShelter(
      0,
      winterPhase(run.dailyClock, run.dayTime) === "night",
    );
    run.$("weatherLabel").textContent = run.weatherMods.name;
    run.$("weatherLabel").hidden = false;
    run.setMessage(
      saved
        ? `Loaded ${run.worldLabel(run.getActiveWorld())}.`
        : "Hold left-click to gather and right-click to till. Press T at the campfire to add fuel or build defenses.",
    );
    if (run.survival.peacefulNight && run.survival.raid.stage === "active") {
      run.cancelCampRaid();
    }
    if (run.survival.raid.stage === "active") {
      for (const savedRaider of run.survival.raiders ?? []) {
        const mob = createSurvivalSeedEnemy(
          savedRaider.id,
          savedRaider.x,
          savedRaider.y,
          run.nightSerial++,
        );
        Object.assign(mob, {
          raid: true,
          persistent: true,
          hp: savedRaider.hp,
          stakeAt: savedRaider.stakeAt,
          raidApproachReached: savedRaider.raidApproachReached,
        });
        run.enemies.push(mob);
      }
    }
    run.$("worldSeed").textContent = run.worldLabel(run.getActiveWorld());
    run.registerWorld();
    if (!fallen) run.writeSave();
    run.saveTime = 0;
    run.clearSurvivalUiCache();
    for (const id of [
      "survivalPanel",
      "quickbar",
      "mapCoordinates",
      "oreFilterLabel",
      "biomeLegend",
      "mapLandmarks",
      "survivalKeys",
    ]) {
      run.$(id).hidden = false;
    }
    run.$("biomeLegend").innerHTML = biomes
      .map((b) => `<span><i style="background:${b.map}"></i>${b.name}</span>`)
      .join("");
```

### src/frontend/src/render/lighting/NormalSurface.ts 第 1–38 行

```ts
import { normals } from "../textures/NormalMapBaker";

const pairs = new WeakMap<CanvasImageSource, CanvasImageSource>();
export function associate(
  diffuse: CanvasImageSource,
  normal: CanvasImageSource,
) {
  pairs.set(diffuse, normal);
}

export function normalImage(image: CanvasImageSource, solid = false) {
  const paired = pairs.get(image);
  if (paired) return paired;
  if (
    !(image instanceof HTMLCanvasElement || image instanceof HTMLImageElement)
  )
    return;
  const width =
    image instanceof HTMLCanvasElement ? image.width : image.naturalWidth;
  const height =
    image instanceof HTMLCanvasElement ? image.height : image.naturalHeight;
  if (!width || !height) return;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const painter = canvas.getContext("2d")!;
  painter.drawImage(image, 0, 0);
  if (width <= 64 && height <= 64 && image instanceof HTMLCanvasElement) {
    const pixels = painter.getImageData(0, 0, width, height);
    painter.putImageData(normals(pixels, solid), 0, 0);
  } else {
    painter.globalCompositeOperation = "source-in";
    painter.fillStyle = "#8080ff";
    painter.fillRect(0, 0, width, height);
  }
  associate(image, canvas);
  return canvas;
}
```

### src/frontend/src/game/textures/survivalStructureArt.ts

```ts
import structureSheetUrl from "@/assets/survival/structure-sprites.png";
import structureSheetData from "@/data/survivalStructureSheet.json";

/** Frames of tools/structure-art/build.mjs, one 16x16 cell per camp prop. */
export interface StructureSheet {
  image: HTMLImageElement;
  tile: number;
  columns: number;
  fences: Record<string, number>;
  frames: Record<string, number>;
}

export interface StructureArt {
  /** Bed, chest, desk, wall and gate cells; null when the sheet is missing. */
  frame(name: string): HTMLCanvasElement | null;
  /** Fence cell for a N=1, E=2, S=4, W=8 neighbour mask. */
  fence(mask: number): HTMLCanvasElement | null;
}

export async function loadStructureSheet(): Promise<StructureSheet | null> {
  const image = new Image();
  image.src = structureSheetUrl;
  try {
    await image.decode();
  } catch {
    // The rectangle drawing in rendererStructures keeps the camp readable.
    return null;
  }
  const { tile, columns, fences, ...frames } = structureSheetData;
  if (image.naturalWidth !== columns * tile || image.naturalHeight % tile !== 0)
    return null;
  return {
    image,
    tile,
    columns,
    fences: fences as Record<string, number>,
    frames: frames as Record<string, number>,
  };
}

export function createStructureArt(
  makeCanvas: (width: number, height: number) => HTMLCanvasElement,
  sheet: StructureSheet | null,
): StructureArt {
  const cache = new Map<number, HTMLCanvasElement>();
  function cell(index: number) {
    const cached = cache.get(index);
    if (cached) return cached;
    const canvas = makeCanvas(sheet?.tile ?? 16, sheet?.tile ?? 16);
    const context = canvas.getContext("2d");
    if (sheet && context) {
      const { image, tile, columns } = sheet;
      context.drawImage(
        image,
        (index % columns) * tile,
        Math.floor(index / columns) * tile,
        tile,
        tile,
        0,
        0,
        tile,
        tile,
      );
    }
    cache.set(index, canvas);
    return canvas;
  }
  return {
    frame(name) {
      const index = sheet?.frames[name];
      return index === undefined ? null : cell(index);
    },
    fence(mask) {
      const index = sheet?.fences[String(mask)];
      return index === undefined ? null : cell(index);
    },
  };
}
```

### tools/art-remap.mjs

```js
/**
 * Shared helpers for importing DawnLike sprites into Emberwood's palettes.
 *
 * DawnLike paints every sprite on one fixed palette, so a sprite can be
 * recoloured by assigning each source colour a role and resolving that role
 * against the target ramp. The outline is always re-inked with the art-style
 * outline so imported art matches the rest of the game.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ENVIRONMENT_PALETTE } from "./hero-sheets/palette.mjs";

export const DAWNLIKE_COMMIT = "b5898187c2253d9213e4ae02d7228e81cdace302";
const DAWNLIKE_BASE = `https://raw.githubusercontent.com/tommyettinger/DawnLikeAtlas/${DAWNLIKE_COMMIT}/renamed/`;

export const INK = ENVIRONMENT_PALETTE.outline;

/** "#rrggbb" -> [r, g, b] */
export function rgb(code) {
  const v = code.replace("#", "");
  return [
    Number.parseInt(v.slice(0, 2), 16),
    Number.parseInt(v.slice(2, 4), 16),
    Number.parseInt(v.slice(4, 6), 16),
  ];
}

/** Nearest colour in a ramp, weighted towards perceived green luminance. */
export function nearest(colors, r, g, b) {
  let best = colors[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const color of colors) {
    const distance =
      (color[0] - r) ** 2 * 0.3 +
      (color[1] - g) ** 2 * 0.59 +
      (color[2] - b) ** 2 * 0.11;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = color;
    }
  }
  return best;
}

/** Downloads a DawnLike sprite once, then reads it back from the cache. */
export async function loadDawnlike(name, cacheDir) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const file = path.join(cacheDir, `${name}.png`);
  if (!fs.existsSync(file)) {
    const response = await fetch(`${DAWNLIKE_BASE}${encodeURIComponent(name)}.png`);
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/**
 * Recolours one RGBA sprite. `roles` maps a "#rrggbb" source colour to a role,
 * and `resolve(role)` returns the target [r, g, b]. Colours without a role fall
 * back to the nearest entry of `fallback`, so new source art still imports.
 */
export function remapSprite(source, { roles, resolve, fallback }) {
  const out = Buffer.alloc(source.length);
  let opaque = 0;
  for (let i = 0; i < source.length; i += 4) {
    if (source[i + 3] < 128) continue;
    const key = [source[i], source[i + 1], source[i + 2]]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    const role = roles[key];
    const color =
      role === undefined
        ? nearest(fallback, source[i], source[i + 1], source[i + 2])
        : resolve(role);
    out[i] = color[0];
    out[i + 1] = color[1];
    out[i + 2] = color[2];
    out[i + 3] = 255;
    opaque++;
  }
  if (!opaque) throw new Error("sprite is empty");
  return out;
}

/** Copies a source sprite into a sheet buffer at a cell origin. */
export function blitCell(sheet, sheetW, source, sourceW, sourceH, dx, dy) {
  for (let y = 0; y < sourceH; y++) {
    for (let x = 0; x < sourceW; x++) {
      const s = (y * sourceW + x) * 4;
      if (!source[s + 3]) continue;
      const tx = dx + x;
      const ty = dy + y;
      if (tx < 0 || ty < 0) continue;
      const d = (ty * sheetW + tx) * 4;
      if (d + 3 >= sheet.length) continue;
      sheet[d] = source[s];
      sheet[d + 1] = source[s + 1];
      sheet[d + 2] = source[s + 2];
      sheet[d + 3] = 255;
    }
  }
}
```

### tests/e2e/survival-structure-art.smoke.spec.ts 第 1–72 行

```ts
import { readFileSync } from "node:fs";
import { expect, test } from "./browser-fixture";

const atlases = ["rock", "structure", "tree"].map((name) => ({
  name,
  url:
    "data:image/png;base64," +
    readFileSync(
      `src/frontend/src/assets/survival/${name}-sprites.png`,
    ).toString("base64"),
}));

test("built camp props draw their atlas cells and fences meet both gate orientations", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  const tiles = {
    bed: [4, 16],
    chest: [5, 17],
    wall: [4, 15],
    northFence: [7, 15],
    verticalGate: [7, 16],
    southFence: [7, 17],
    horizontalGate: [12, 17],
  } as const;
  await page.addInitScript(
    ({ tiles, atlases }) => {
      const watched = new Set(
        Object.values(tiles).map(([x, y]) => `${x * 16},${y * 16}`),
      );
      const atlasCells = new WeakMap<HTMLCanvasElement, number>();
      const atlasSources = new WeakMap<HTMLCanvasElement, string>();
      const renderedAtlases = new Set<string>();
      type Sample = { atlasCell: number | null; edges: number[] };
      const canvasSamples = new WeakMap<HTMLCanvasElement, Sample>();
      const samples = new Map<string, Sample>();
      Object.defineProperty(window, "structureSamples", { value: samples });
      Object.defineProperty(window, "renderedAtlases", {
        value: renderedAtlases,
      });
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = new Proxy(drawImage, {
        apply(target, ctx: CanvasRenderingContext2D, args: unknown[]) {
          const [source, x, y] = args;
          if (source instanceof HTMLImageElement && args.length === 9) {
            const atlas = atlases.find(
              ({ name, url }) =>
                source.src === url || source.src.includes(`${name}-sprites`),
            );
            if (atlas) atlasSources.set(ctx.canvas, atlas.name);
            if (atlas?.name === "structure") {
              atlasCells.set(ctx.canvas, Number(x) / 16 + (Number(y) / 16) * 8);
            }
          }
          if (source instanceof HTMLCanvasElement && ctx.canvas.id === "game") {
            const atlas = atlasSources.get(source);
            if (atlas) renderedAtlases.add(atlas);
          }
          const key = `${x},${y}`;
          if (
            args.length === 3 &&
            ctx.canvas.id === "game" &&
            ctx.globalAlpha === 1 &&
            watched.has(key) &&
            source instanceof HTMLCanvasElement &&
            source.width === 16 &&
            source.height === 16
          ) {
            let sample = canvasSamples.get(source);
            if (!sample) {
              const pixels = source
                .getContext("2d")!
```
