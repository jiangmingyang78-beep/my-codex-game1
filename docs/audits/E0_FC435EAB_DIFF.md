# E0 · fc435eab 内容审计

**结论选 C，建议补齐两条可见性与文案断言。** 未发现需回灌的玩法文件。旧首轮脚本的两个判定条件没有被新版完全覆盖，详见第 5 节。请勿整包重放前置提交。

## 1. 可复现的基线

完整提交历史的部分克隆（按需取 blob），浅库检查为 false，跳过 unshallow。已 fetch 三个 PR head。核读 AGENTS.md、docs/HANDOFF.md、[阶段 D 交接](../handoffs/pack-d-cutover.md) 和 PR 正文。下表固定取证对象，M 专指此次 origin/main。命令使用 Git 2.56.1。

|代号|提交|直接父提交（短 SHA）|树|
|---|---|---|---|
|F|fc435eabb329e2401aa30b7f2b61417a3d57b1fb|9ede854|262eeda7e6b03abc6a7f47d0aa8b1d9548e426e8|
|P · pr/53|2ca90c120fcdfb0f541dfeb720ef7162c72b4d8d|fc435ea|4ef0b01c45c20ed45a7849623bcaff0ac6629801|
|S · #53|97d11cb5b130dfee4ba0d0c61c698f366c597663|9ede854|4ef0b01c45c20ed45a7849623bcaff0ac6629801|
|I · pr/52|3209292f779fbcb6323b347cd64e683a59cc0777|605a094 97d11cb|c4182c3a985f6b7bc02907e8e0af47c1be236ec4|
|A · #52|a6d6e66c31346970a10d2fc9ef6a361741aa1509|97d11cb 3209292|c4182c3a985f6b7bc02907e8e0af47c1be236ec4|
|M|d0f25ab3d955b534f165bde355f9761cef4e1cdc|f28a2fe|f2d762d84d7723213f1a9a8cfdac9faa8a3ee479|
|pr/54|68cc72d6571f10b43cfafd466feb613fa8ea785a|a6d6e66|38bf32a028c6d829a97eeb4bf051a274e9e4b3e8|
|F^|9ede8542af5664acdb53cf3583e112cf21fe0139|5cd8318|11c6cf5b6930f190fdded042bd4eca8117a14d0f|

逐格执行 `git merge-base --is-ancestor 行 列`，是为退出 0，否为 1。含自身。

|行是列的祖先|F|P|S|I|A|M|
|---|---|---|---|---|---|---|
|F|是|是|否|否|否|否|
|P|否|是|否|否|否|否|
|S|否|否|是|是|是|是|
|I|否|否|否|是|是|是|
|A|否|否|否|否|是|是|
|M|否|否|否|否|否|是|

```mermaid
flowchart TD
  Base["9ede8542"] --> F["F · fc435eab"]
  F --> P["P · 2ca90c1"]
  Base --> S["S · 97d11cb5"]
  P -. "同树，非父子" .-> S
  Base --> Q["605a094"]
  Q --> I["I · 3209292f"]
  S --> I
  S --> A["A · a6d6e66c"]
  I --> A
  A --> H["f28a2fe3"]
  H --> M["M · d0f25ab3"]
```

实线为选取的父子边，省略旁支。[#53](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/53) 明列整合 F 和首页切换。S 单父为 F 的父，提交标题带 #53，P 与 S 同树，两个原提交都不在 M 祖先链上，判定 squash。[#52](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/52) 集成林缘、交互与无障碍，保留 v6。[#54](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/54) 稳定六组浏览器回归，下列路径仅在 docs/HANDOFF.md 前置 7 行交接，M 另加三份规划文档。

## 2. 所有者的 27 项比较口径

按 `git diff --name-status -M fc435eab 97d11cb5` 排序。25 M、2 A，+429/−239。与提供的总数相差 0。未收到独立路径清单，以下编号供逐项勾对。旧、新模式为 100644（新增旧侧 000000），无权限变化、重命名、二进制。F→S 就是 F→P，不能用 F^→F 的 65 项或三点比较替换。

本表共 40 段。以下每个标记均为标准三行上下文 hunk，格式 `-旧行,长度 +新行,长度`，省略长度表示 1。文件名和列头共同指定提交与行号。分类字母与提交代号分列。A 为保留，B 为有意调整，C 为未找到删除依据的缺口，D 为重合并差异。分类以段为单位，混合段拆见下文。

|序号|状态|路径|F → S 各段|依据|
|---|---|---|---|---|
|1|M|`docs/HANDOFF.md`|`-1,37 +1,25`|B1|
|2|A|`docs/handoffs/pack-d-cutover.md`|`-0,0 +1,56`|B1|
|3|M|`scripts/check-runtime-perf.mjs`|`-74,7 +74,7`|B2|
|4|M|`src/frontend/src/adapters/worldText.ts`|`-1,10 +1,10` · `-28,10 +28,10`|B2|
|5|M|`src/frontend/src/features/forestEdge/view/eastArt.ts`|`-3,12 +3,7` · `-34,6 +29,10`|B3|
|6|M|`src/frontend/src/features/forestEdge/view/mapPainter.ts`|`-12,7 +12,7` · `-98,7 +98,7` · `-155,6 +155,7`|B3|
|7|M|`src/frontend/src/game/ui/LandingScreen.tsx`|`-22,12 +22,12` · `-37,17 +37,17` · `-64,7 +64,7`|B2|
|8|M|`src/frontend/src/game/ui/TitleModeOptions.tsx`|`-32,13 +32,11` · `-53,27 +51,31` · `-82,29 +84,13`|B2|
|9|M|`src/frontend/src/game/ui/TitleScreen.tsx`|`-223,7 +223,6`|B2|
|10|M|`src/frontend/src/game/ui/TitleShell.tsx`|`-1,16 +1,6` · `-34,14 +24,6`|B2|
|11|M|`tests/e2e/adventure-regression.spec.ts`|`-40,7 +40,7`|B2|
|12|M|`tests/e2e/adventure-save-fixture.ts`|`-9,7 +9,7`|B2|
|13|A|`tests/e2e/east-bank.ts`|`-0,0 +1,55`|B3|
|14|M|`tests/e2e/first-cycle.smoke.spec.ts`|`-1,131 +1,235`|B4/C1/C2|
|15|M|`tests/e2e/forest-edge.smoke.spec.ts`|`-1,12 +1,11`|B2|
|16|M|`tests/e2e/future-deer.smoke.spec.ts`|`-1,6 +1,7` · `-24,6 +25,7`|B3|
|17|M|`tests/e2e/game.smoke.spec.ts`|`-5,7 +5,8` · `-25,8 +26,7`|B2|
|18|M|`tests/e2e/quality-gate.spec.ts`|`-42,7 +42,8`|B2|
|19|M|`tests/e2e/save-crash-recovery.smoke.spec.ts`|`-99,7 +99,7`|B2|
|20|M|`tests/e2e/title-lossless-portraits.smoke.spec.ts`|`-15,7 +15,7` · `-55,7 +55,7`|B2|
|21|M|`tests/e2e/world-transitions.smoke.spec.ts`|`-62,9 +62,9`|B2|
|22|M|`tests/forestFutureDeer.test.ts`|`-95,3 +95,21`|B3|
|23|M|`tests/lighting-stress.mjs`|`-37,7 +37,7`|B2|
|24|M|`tools/map-viewer/verifyKeyboard.mjs`|`-126,7 +126,7`|B2|
|25|M|`tools/terrain-art/verify.mjs`|`-56,7 +56,7`|B2|
|26|M|`tools/terrain-art/verifyBatch7.mjs`|`-16,7 +16,7`|B2|
|27|M|`tools/terrain-art/verifyVariants.mjs`|`-1,7 +1,7` · `-16,7 +16,7`|B2|

### 2ca90c1 的删除和替换

- **B1**　F:docs/HANDOFF.md:1–4 旧标题与基线改由 P:docs/HANDOFF.md:1–3、pack-d-cutover.md:3–5 追溯。5–16 的文件表改成 P:5–14 的增量清单和完整统计命令，四包交接均保留。17–23 的共享契约压缩为 P:16–21，存储、时钟、回执可对照第 3 节适配层和时间线同 blob。25–33 的旧机型、计时及 1169 项记录由新验收替代（pack-d-cutover.md:14–56），旧结果仅作历史。34–37 的真机、矩阵和独立时钟待办见 P:23–25、19–21 与交接第 33–35 行。依据是 P 的交接明确指回 F 和新验收，未将旧性能数据视为本轮结果。
- **B2**　P 提交说明和 pack-d-cutover.md:9–11 明定单列、选角链接、独立 HTML 与局内 Controls。04、07–09 分别更换双语键、区分冒险档、移除旧回调和旧模式链接，解锁信息保留。10 的 F:TitleShell.tsx:4–13 删除键位数组，37–44 删除列表，P:first-cycle.smoke.spec.ts:206–235 检查首页无 WASD、暂停可展开。03、11–12、15、17–21、23–27 同步定位器或独立入口，21 改查三按钮和两个旧链接均消失。
- **B3**　P:docs/handoffs/pack-d-cutover.md:12、24–35、53 和 #53 正文要求树桩上方可见鹿迹、干湿对照及独立恢复。05–06 把 trail 参数从地形拆到独立绘制，13、16 加像素检查，22 追加营地日 2/3/4 恢复断言。
- **B4**　14 主流程的改道、计时、首页名称与库存细化有上述验收第 14–34 行支持。该意图不能自动证明旧断言强度，C1/C2 详见第 5 节。

## 3. 前置提交逐文件对象与逐段结论

`git diff -M -U3 fc435eab^ fc435eab` 共 125 段。四列为完整 blob SHA。
65 个路径全部存在，F 与 M 同 blob 的有 46 个。

|文件|F|S|A|M|
|---|---|---|---|---|
|`docs/HANDOFF.md`|`6ee108e14e5c4b3c79cc7df3746bd651cd983a31`|`0e901884ed51f789d05a34723d3b11b13b45cad4`|`5cf7ad8f6c90fe1f54cc874610743d60b7f2afe2`|`3f52267c67abb762f5ca6ceef91b07de0ba8cb40`|
|`docs/handoffs/pack-d-3b-present.md`|`a5356afc4d632bdc4103335c7b1d1e8e746e77b1`|`a5356afc4d632bdc4103335c7b1d1e8e746e77b1`|`a5356afc4d632bdc4103335c7b1d1e8e746e77b1`|`a5356afc4d632bdc4103335c7b1d1e8e746e77b1`|
|`docs/handoffs/pack-d-4-future.md`|`61ef1d1c77f1fd6f26c4d3e85772c2cc2e62a23b`|`61ef1d1c77f1fd6f26c4d3e85772c2cc2e62a23b`|`61ef1d1c77f1fd6f26c4d3e85772c2cc2e62a23b`|`61ef1d1c77f1fd6f26c4d3e85772c2cc2e62a23b`|
|`docs/handoffs/pack-d-5a-omen.md`|`437bb03750892b54b27b0b116bb2dd927365183e`|`437bb03750892b54b27b0b116bb2dd927365183e`|`437bb03750892b54b27b0b116bb2dd927365183e`|`437bb03750892b54b27b0b116bb2dd927365183e`|
|`docs/handoffs/pack-d-6a-past.md`|`8252b6633b0f4ef3b9833c68a5c223d0bf483ccb`|`8252b6633b0f4ef3b9833c68a5c223d0bf483ccb`|`8252b6633b0f4ef3b9833c68a5c223d0bf483ccb`|`8252b6633b0f4ef3b9833c68a5c223d0bf483ccb`|
|`src/frontend/src/adapters/campActions.ts`|`0b10cd8b72d1bb2e81ea8da149224f35eb831908`|`0b10cd8b72d1bb2e81ea8da149224f35eb831908`|`0b10cd8b72d1bb2e81ea8da149224f35eb831908`|`0b10cd8b72d1bb2e81ea8da149224f35eb831908`|
|`src/frontend/src/adapters/campPanel.ts`|`d926b1de942b030b37754364d13617379a0fcc1c`|`d926b1de942b030b37754364d13617379a0fcc1c`|`d926b1de942b030b37754364d13617379a0fcc1c`|`d926b1de942b030b37754364d13617379a0fcc1c`|
|`src/frontend/src/adapters/campText.ts`|`e062aec4d116a532d82e4cc7d2c5f605a3149355`|`e062aec4d116a532d82e4cc7d2c5f605a3149355`|`e062aec4d116a532d82e4cc7d2c5f605a3149355`|`e062aec4d116a532d82e4cc7d2c5f605a3149355`|
|`src/frontend/src/adapters/futureAdapter.ts`|`89b7570c237551d38d9303a95366631c199b760f`|`89b7570c237551d38d9303a95366631c199b760f`|`89b7570c237551d38d9303a95366631c199b760f`|`89b7570c237551d38d9303a95366631c199b760f`|
|`src/frontend/src/adapters/liveWorld.ts`|`f1128ae6533aed8d18a64b07a42284da54261c4c`|`f1128ae6533aed8d18a64b07a42284da54261c4c`|`f1128ae6533aed8d18a64b07a42284da54261c4c`|`f1128ae6533aed8d18a64b07a42284da54261c4c`|
|`src/frontend/src/adapters/pastAnchor.ts`|`b5912ec8c274d0ef9d3f88c0199e6a0b09a7dc78`|`b5912ec8c274d0ef9d3f88c0199e6a0b09a7dc78`|`b5912ec8c274d0ef9d3f88c0199e6a0b09a7dc78`|`b5912ec8c274d0ef9d3f88c0199e6a0b09a7dc78`|
|`src/frontend/src/adapters/storage/world.ts`|`84f56525b0af6794009a9570bce9b101b0699382`|`84f56525b0af6794009a9570bce9b101b0699382`|`84f56525b0af6794009a9570bce9b101b0699382`|`84f56525b0af6794009a9570bce9b101b0699382`|
|`src/frontend/src/adapters/transitionCoordinator.ts`|`829f987e57df8078e8e81edb95846e6450b4aaa0`|`829f987e57df8078e8e81edb95846e6450b4aaa0`|`829f987e57df8078e8e81edb95846e6450b4aaa0`|`829f987e57df8078e8e81edb95846e6450b4aaa0`|
|`src/frontend/src/adapters/worldActions.ts`|`667ad09dfe9d958e6da669d4b23292aae7289c67`|`667ad09dfe9d958e6da669d4b23292aae7289c67`|`667ad09dfe9d958e6da669d4b23292aae7289c67`|`667ad09dfe9d958e6da669d4b23292aae7289c67`|
|`src/frontend/src/adapters/worldMenu.ts`|`5df886cd9383263ca728cc162a984253e63d45e0`|`5df886cd9383263ca728cc162a984253e63d45e0`|`5df886cd9383263ca728cc162a984253e63d45e0`|`5df886cd9383263ca728cc162a984253e63d45e0`|
|`src/frontend/src/adapters/worldText.ts`|`be50245afc5ba9a333b4a84ea39d27ebdd2362b5`|`97431ac734076bca3396fa6c389ecddd4f584a53`|`97431ac734076bca3396fa6c389ecddd4f584a53`|`97431ac734076bca3396fa6c389ecddd4f584a53`|
|`src/frontend/src/features/forestEdge/sim/commands.ts`|`ba3c6f0319d23ab851d60aa889da53ffb270e9c6`|`ba3c6f0319d23ab851d60aa889da53ffb270e9c6`|`b0e6bd0d09bd708d149147c3b02f789064d2ca84`|`b0e6bd0d09bd708d149147c3b02f789064d2ca84`|
|`src/frontend/src/features/forestEdge/sim/deer.ts`|`ba9cf900459a18e34294ed234ef544961221f080`|`ba9cf900459a18e34294ed234ef544961221f080`|`ba9cf900459a18e34294ed234ef544961221f080`|`ba9cf900459a18e34294ed234ef544961221f080`|
|`src/frontend/src/features/forestEdge/sim/ecology.ts`|`0678a0621b193edb747d0356e67c8ac2c9f275e4`|`0678a0621b193edb747d0356e67c8ac2c9f275e4`|`0678a0621b193edb747d0356e67c8ac2c9f275e4`|`0678a0621b193edb747d0356e67c8ac2c9f275e4`|
|`src/frontend/src/features/forestEdge/view/DeerView.tsx`|`f8ed80d2413dac263029f6867e80b8edb8b52866`|`f8ed80d2413dac263029f6867e80b8edb8b52866`|`f8ed80d2413dac263029f6867e80b8edb8b52866`|`f8ed80d2413dac263029f6867e80b8edb8b52866`|
|`src/frontend/src/features/forestEdge/view/ForestEdge.tsx`|`c854820dae02cc5aa9b6622b2f75604c89055e05`|`c854820dae02cc5aa9b6622b2f75604c89055e05`|`8a396db1c4c844be6960c677a09a7baa6c7a3a37`|`8a396db1c4c844be6960c677a09a7baa6c7a3a37`|
|`src/frontend/src/features/forestEdge/view/ForestMap.tsx`|`8797a91012776528cfaa6c633841a7787e72a738`|`8797a91012776528cfaa6c633841a7787e72a738`|`33376446b17508cedd750eba3419af0c70c1e57e`|`33376446b17508cedd750eba3419af0c70c1e57e`|
|`src/frontend/src/features/forestEdge/view/deerText.ts`|`78619c1709122fb0015084e9655b1c0658ad5112`|`78619c1709122fb0015084e9655b1c0658ad5112`|`78619c1709122fb0015084e9655b1c0658ad5112`|`78619c1709122fb0015084e9655b1c0658ad5112`|
|`src/frontend/src/features/forestEdge/view/eastArt.ts`|`a3a36a9420bb16ba05eb9d340b83dfadfcd16da9`|`5f01bf5bb724877c4e89d3ed72bd8137ce8f9548`|`5f01bf5bb724877c4e89d3ed72bd8137ce8f9548`|`5f01bf5bb724877c4e89d3ed72bd8137ce8f9548`|
|`src/frontend/src/features/forestEdge/view/mapPainter.ts`|`2e229039378066d8677a0e4cdfa0621bd48c1007`|`d098ebbf75033fde18db87dc7b6eaa5a5a95dfff`|`65ce59bca73e13d12301ea972abc59411dfb49b1`|`65ce59bca73e13d12301ea972abc59411dfb49b1`|
|`src/frontend/src/features/forestEdge/view/session.ts`|`ebd52e10a66b386bf852fd8aa427f1a036dd78c6`|`ebd52e10a66b386bf852fd8aa427f1a036dd78c6`|`31efc3eb5ddb603a15f635b63a985b5d973f08d8`|`31efc3eb5ddb603a15f635b63a985b5d973f08d8`|
|`src/frontend/src/features/forestEdge/view/useForestControls.ts`|`7fa69604a4f8aababf60406b29c49a28b12a0267`|`7fa69604a4f8aababf60406b29c49a28b12a0267`|`493eba57a79e5bab58c6513625b5c84c5ca17b26`|`493eba57a79e5bab58c6513625b5c84c5ca17b26`|
|`src/frontend/src/game/scenes/GameSceneView.ts`|`4ac9ca6f34bbc3c12e718d2c2b90ff53cd1edb25`|`4ac9ca6f34bbc3c12e718d2c2b90ff53cd1edb25`|`4ac9ca6f34bbc3c12e718d2c2b90ff53cd1edb25`|`4ac9ca6f34bbc3c12e718d2c2b90ff53cd1edb25`|
|`src/frontend/src/game/scenes/presentSceneOutput.ts`|`0a94b00f9d7dfd8f8f9d6bbf92a01323652f4d65`|`0a94b00f9d7dfd8f8f9d6bbf92a01323652f4d65`|`0a94b00f9d7dfd8f8f9d6bbf92a01323652f4d65`|`0a94b00f9d7dfd8f8f9d6bbf92a01323652f4d65`|
|`src/frontend/src/game/ui/LandingScreen.tsx`|`6b85cd156b48deee60508520bd469f7da376522c`|`16fb5cb190109bcc51ad47371f62ead929048250`|`16fb5cb190109bcc51ad47371f62ead929048250`|`16fb5cb190109bcc51ad47371f62ead929048250`|
|`src/frontend/src/game/ui/TitleModeOptions.tsx`|`3b8f9aa19a9512879722f519be5444d02f57e4a3`|`8262c4b7c715b0d88617498178d2589ffcd5ff04`|`a8c46b7449be8fc0f6fa59840d591b2f2bb614a9`|`a8c46b7449be8fc0f6fa59840d591b2f2bb614a9`|
|`src/frontend/src/game/ui/TitleScreen.tsx`|`986f24014692dc8e7da5dda8f821d27325aa1127`|`6e7b4e5f64a384baa7580c1bfe59a553b745cc7d`|`3ad5b984cc52db219dbe1475b16c743dea04eda6`|`3ad5b984cc52db219dbe1475b16c743dea04eda6`|
|`src/frontend/src/game/ui/interactionGuidance.ts`|`38b7f23d38bea0d27f9bbbe94f3e0e62e88d71a5`|`38b7f23d38bea0d27f9bbbe94f3e0e62e88d71a5`|`38b7f23d38bea0d27f9bbbe94f3e0e62e88d71a5`|`38b7f23d38bea0d27f9bbbe94f3e0e62e88d71a5`|
|`src/frontend/src/game/world/PastAnchorView.ts`|`8f9a4abd9fe0399d07e6728aabbd376c629d16a0`|`8f9a4abd9fe0399d07e6728aabbd376c629d16a0`|`8f9a4abd9fe0399d07e6728aabbd376c629d16a0`|`8f9a4abd9fe0399d07e6728aabbd376c629d16a0`|
|`src/frontend/src/game/world/pastAnchorText.ts`|`35c6c99ec6a9dd3158cebc07418da46d6353c34f`|`35c6c99ec6a9dd3158cebc07418da46d6353c34f`|`35c6c99ec6a9dd3158cebc07418da46d6353c34f`|`35c6c99ec6a9dd3158cebc07418da46d6353c34f`|
|`src/frontend/src/main.tsx`|`d1ff243c8ccd3febe4db84f98b32aa687a3336fb`|`d1ff243c8ccd3febe4db84f98b32aa687a3336fb`|`d1ff243c8ccd3febe4db84f98b32aa687a3336fb`|`d1ff243c8ccd3febe4db84f98b32aa687a3336fb`|
|`src/frontend/src/survival/campDaisArt.ts`|`5df9b5367a1c89f9d15d43900a966d620b0d4406`|`5df9b5367a1c89f9d15d43900a966d620b0d4406`|`5df9b5367a1c89f9d15d43900a966d620b0d4406`|`5df9b5367a1c89f9d15d43900a966d620b0d4406`|
|`src/frontend/src/survival/campTravel.css`|`1835a1fc273b9f3c850ca84c104a9b920535d584`|`1835a1fc273b9f3c850ca84c104a9b920535d584`|`1835a1fc273b9f3c850ca84c104a9b920535d584`|`1835a1fc273b9f3c850ca84c104a9b920535d584`|
|`src/frontend/src/survival/farmCultivatedTools.js`|`6601af884175e6a3be6cc31f9b37463b00f3c7a2`|`6601af884175e6a3be6cc31f9b37463b00f3c7a2`|`64fb604342373f4bdd64d9998ce9b0556adcd277`|`64fb604342373f4bdd64d9998ce9b0556adcd277`|
|`src/frontend/src/survival/farmTerrainTools.js`|`203276912a3caa51924378067194f310b4351713`|`203276912a3caa51924378067194f310b4351713`|`33d32b8c6ee6ecc6d579f32ab541b19d90888a0c`|`33d32b8c6ee6ecc6d579f32ab541b19d90888a0c`|
|`src/frontend/src/survival/main.js`|`1b9fcaba8b39474370b21e34d57c836571c9067e`|`1b9fcaba8b39474370b21e34d57c836571c9067e`|`1b9fcaba8b39474370b21e34d57c836571c9067e`|`1b9fcaba8b39474370b21e34d57c836571c9067e`|
|`src/frontend/src/survival/omenPanel.js`|`f02d6564ae92a96baa05bcc77517354cb8d8d3ed`|`f02d6564ae92a96baa05bcc77517354cb8d8d3ed`|`f02d6564ae92a96baa05bcc77517354cb8d8d3ed`|`f02d6564ae92a96baa05bcc77517354cb8d8d3ed`|
|`src/frontend/src/survival/omenRuntime.js`|`aa91ff9814c420bb8eda7dc3e42e74adf35f122e`|`aa91ff9814c420bb8eda7dc3e42e74adf35f122e`|`aa91ff9814c420bb8eda7dc3e42e74adf35f122e`|`aa91ff9814c420bb8eda7dc3e42e74adf35f122e`|
|`src/frontend/src/survival/omenToday.js`|`e1d34c214e14f7bd0aa14f95393353495ea84426`|`e1d34c214e14f7bd0aa14f95393353495ea84426`|`e1d34c214e14f7bd0aa14f95393353495ea84426`|`e1d34c214e14f7bd0aa14f95393353495ea84426`|
|`src/frontend/src/survival/omenTodayText.js`|`02c4c3d62c038b108c1a73df0ad054371fe04f0b`|`02c4c3d62c038b108c1a73df0ad054371fe04f0b`|`02c4c3d62c038b108c1a73df0ad054371fe04f0b`|`02c4c3d62c038b108c1a73df0ad054371fe04f0b`|
|`src/frontend/src/survival/rendererWorldScenery.js`|`3cb8da77708e694005ead08c3396c9658ed72e5a`|`3cb8da77708e694005ead08c3396c9658ed72e5a`|`1db46c96f60e4515fc2daa90483c748e4718101e`|`1db46c96f60e4515fc2daa90483c748e4718101e`|
|`src/frontend/src/survival/survivalEntryLaunch.js`|`3b0216973c45975a87b2e542952111827292fa61`|`3b0216973c45975a87b2e542952111827292fa61`|`3b0216973c45975a87b2e542952111827292fa61`|`3b0216973c45975a87b2e542952111827292fa61`|
|`src/frontend/src/timeline/events.ts`|`e64f805c835e0c65b96b708c4ee43a6e1b313f7c`|`e64f805c835e0c65b96b708c4ee43a6e1b313f7c`|`e64f805c835e0c65b96b708c4ee43a6e1b313f7c`|`e64f805c835e0c65b96b708c4ee43a6e1b313f7c`|
|`src/frontend/src/timeline/projections/futureEcology.ts`|`c81e82241fbdcdaf11d13652bcc8eed1a32bbf9f`|`c81e82241fbdcdaf11d13652bcc8eed1a32bbf9f`|`c81e82241fbdcdaf11d13652bcc8eed1a32bbf9f`|`c81e82241fbdcdaf11d13652bcc8eed1a32bbf9f`|
|`src/frontend/src/timeline/projections/knowledgeGraph.ts`|`60a27508636d1833a875cff45f60cfc3aabbdd38`|`60a27508636d1833a875cff45f60cfc3aabbdd38`|`60a27508636d1833a875cff45f60cfc3aabbdd38`|`60a27508636d1833a875cff45f60cfc3aabbdd38`|
|`src/frontend/src/timeline/projections/visualEchoes.ts`|`600acb49b5c0dd9e6c22a875096ab2770baddee0`|`600acb49b5c0dd9e6c22a875096ab2770baddee0`|`600acb49b5c0dd9e6c22a875096ab2770baddee0`|`600acb49b5c0dd9e6c22a875096ab2770baddee0`|
|`src/frontend/src/timeline/types.ts`|`dcc79004ed3e334d766700ed5b15a82f8eb2035d`|`dcc79004ed3e334d766700ed5b15a82f8eb2035d`|`dcc79004ed3e334d766700ed5b15a82f8eb2035d`|`dcc79004ed3e334d766700ed5b15a82f8eb2035d`|
|`src/frontend/src/timeline/validate.ts`|`4679f4eb2ac866682faa138789f0f58a99f4ca40`|`4679f4eb2ac866682faa138789f0f58a99f4ca40`|`4679f4eb2ac866682faa138789f0f58a99f4ca40`|`4679f4eb2ac866682faa138789f0f58a99f4ca40`|
|`tests/e2e/first-cycle.smoke.spec.ts`|`8090991a40fc2996b7018a90d574cbf34ce280af`|`2cf3108886f1b02dfcdcb36ebf1d903a743e8d27`|`2cf3108886f1b02dfcdcb36ebf1d903a743e8d27`|`2cf3108886f1b02dfcdcb36ebf1d903a743e8d27`|
|`tests/e2e/future-deer.smoke.spec.ts`|`26cb8ee1e6d4d442942ee569eaa39de68ea3f093`|`b3e566efdaaad3351e36fadbbd85cf109a5266a7`|`b3e566efdaaad3351e36fadbbd85cf109a5266a7`|`b3e566efdaaad3351e36fadbbd85cf109a5266a7`|
|`tests/e2e/omen-today.smoke.spec.ts`|`763a97f7d22d8dc1f5c1204daa31cab15697ef01`|`763a97f7d22d8dc1f5c1204daa31cab15697ef01`|`763a97f7d22d8dc1f5c1204daa31cab15697ef01`|`763a97f7d22d8dc1f5c1204daa31cab15697ef01`|
|`tests/e2e/past-anchor.smoke.spec.ts`|`b4950816008c587d1dac0dbb4c1f7471f9cff779`|`b4950816008c587d1dac0dbb4c1f7471f9cff779`|`b4950816008c587d1dac0dbb4c1f7471f9cff779`|`b4950816008c587d1dac0dbb4c1f7471f9cff779`|
|`tests/e2e/past-anchor.ts`|`4c6088579ea33e543e659060a7868e8988faa8bb`|`4c6088579ea33e543e659060a7868e8988faa8bb`|`4c6088579ea33e543e659060a7868e8988faa8bb`|`4c6088579ea33e543e659060a7868e8988faa8bb`|
|`tests/e2e/present-camp.smoke.spec.ts`|`27fbd31b9cf60dc1801e17b0768c5af9210e13c2`|`27fbd31b9cf60dc1801e17b0768c5af9210e13c2`|`27fbd31b9cf60dc1801e17b0768c5af9210e13c2`|`27fbd31b9cf60dc1801e17b0768c5af9210e13c2`|
|`tests/e2e/world-transitions.smoke.spec.ts`|`7c68b337a8afb27669b761fa8d848370a3a894b6`|`3747a1a1a9aa4baa10194fd7cc00816bffe1d583`|`3747a1a1a9aa4baa10194fd7cc00816bffe1d583`|`3747a1a1a9aa4baa10194fd7cc00816bffe1d583`|
|`tests/eraCommands.test.ts`|`69dc622e88459186e6e33c585b97ffaf33882504`|`69dc622e88459186e6e33c585b97ffaf33882504`|`69dc622e88459186e6e33c585b97ffaf33882504`|`69dc622e88459186e6e33c585b97ffaf33882504`|
|`tests/forestFutureDeer.test.ts`|`640320a22812797abfeb32591199eebb5c7ac84a`|`80279a2d5521ec92b6f33546ad42500717d20f23`|`80279a2d5521ec92b6f33546ad42500717d20f23`|`80279a2d5521ec92b6f33546ad42500717d20f23`|
|`tests/omenToday.test.js`|`95eceb17475525370f6fa0ebda8cddb6a20bc062`|`95eceb17475525370f6fa0ebda8cddb6a20bc062`|`95eceb17475525370f6fa0ebda8cddb6a20bc062`|`95eceb17475525370f6fa0ebda8cddb6a20bc062`|
|`tests/pastAnchor.test.ts`|`19fdab4277230f16e8819098e460c5fd9f072b30`|`19fdab4277230f16e8819098e460c5fd9f072b30`|`19fdab4277230f16e8819098e460c5fd9f072b30`|`19fdab4277230f16e8819098e460c5fd9f072b30`|
|`tests/presentCamp.test.ts`|`3d8d28e3378b9a6b4a97d2238f600c0add9e25e5`|`3d8d28e3378b9a6b4a97d2238f600c0add9e25e5`|`3d8d28e3378b9a6b4a97d2238f600c0add9e25e5`|`3d8d28e3378b9a6b4a97d2238f600c0add9e25e5`|

### F^ → F 的 125 个 hunk

同一行内每段均按其前缀分类。A 的新增行保留，原删除仍生效。若文件改变但原段仍在，列出 M 位置或改变边界。D 仅指第 4 节实有的解决差异。

|文件|分类与 F^ → F 行号|核对位置或原因|
|---|---|---|
|`docs/HANDOFF.md`|B1 `-1,39 +1,37`|P:1–25 轮换简报，详见第 2 节|
|`docs/handoffs/pack-d-3b-present.md`|A `-0,0 +1,21`|F 与 M 同对象|
|`docs/handoffs/pack-d-4-future.md`|A `-0,0 +1,13`|F 与 M 同对象|
|`docs/handoffs/pack-d-5a-omen.md`|A `-0,0 +1,29`|F 与 M 同对象|
|`docs/handoffs/pack-d-6a-past.md`|A `-0,0 +1,19`|F 与 M 同对象|
|`src/frontend/src/adapters/campActions.ts`|A `-0,0 +1,139`|F 与 M 同对象|
|`src/frontend/src/adapters/campPanel.ts`|A `-0,0 +1,125`|F 与 M 同对象|
|`src/frontend/src/adapters/campText.ts`|A `-0,0 +1,57`|F 与 M 同对象|
|`src/frontend/src/adapters/futureAdapter.ts`|A `-1,7 +1,15` · A `-18,3 +26,45`|F 与 M 同对象|
|`src/frontend/src/adapters/liveWorld.ts`|A `-1,12 +1,19`|F 与 M 同对象|
|`src/frontend/src/adapters/pastAnchor.ts`|A `-0,0 +1,46`|F 与 M 同对象|
|`src/frontend/src/adapters/storage/world.ts`|A `-19,7 +19,6` · A `-37,7 +36,6` · A `-132,7 +130,7` · A `-140,14 +138,26`|F 与 M 同对象|
|`src/frontend/src/adapters/transitionCoordinator.ts`|A `-1,5 +1,5` · A `-7,6 +7,7` · A `-121,7 +122,10` · A `-129,12 +133,16` · A `-161,6 +169,8` · A `-188,6 +198,8` · A `-202,7 +214,7` · A `-218,16 +230,27`|F 与 M 同对象|
|`src/frontend/src/adapters/worldActions.ts`|A `-0,0 +1,61`|F 与 M 同对象|
|`src/frontend/src/adapters/worldMenu.ts`|A `-1,5 +1,6` · A `-116,21 +117,7`|F 与 M 同对象|
|`src/frontend/src/adapters/worldText.ts`|B2 `-1,4 +1,12` · B2 `-18,6 +26,14`|英中入口换名，Worlds 旧键仍在|
|`src/frontend/src/features/forestEdge/sim/commands.ts`|D `-14,7 +14,7` · D `-23,13 +23,13`|M:11 转导出 expeditionMoves.ts:13–29，asDeer 同时控制通行、时钟与免狼遭遇|
|`src/frontend/src/features/forestEdge/sim/deer.ts`|A `-0,0 +1,48`|F 与 M 同对象|
|`src/frontend/src/features/forestEdge/sim/ecology.ts`|A `-1,6 +1,7` · A `-79,7 +80,7` · A `-106,15 +107,16` · A `-139,15 +141,18` · A `-166,16 +171,17` · A `-192,12 +198,12` · A `-207,7 +213,7`|F 与 M 同对象|
|`src/frontend/src/features/forestEdge/view/DeerView.tsx`|A `-0,0 +1,71`|F 与 M 同对象|
|`src/frontend/src/features/forestEdge/view/ForestEdge.tsx`|A `-5,6 +5,7` · A `-28,6 +29,7`|M:6–32 鹿形独立返回，后续普通界面改动不覆盖它|
|`src/frontend/src/features/forestEdge/view/ForestMap.tsx`|A `-1,6 +1,8` · D `-23,12 +25,19` · A `-124,7 +133,7`|M:1–8、28–43、153 保留观察路线和停止文案|
|`src/frontend/src/features/forestEdge/view/deerText.ts`|A `-0,0 +1,50`|F 与 M 同对象|
|`src/frontend/src/features/forestEdge/view/eastArt.ts`|B3 `-0,0 +1,42`|M:6–41 地形与轨迹分层|
|`src/frontend/src/features/forestEdge/view/mapPainter.ts`|B3/D `-12,6 +12,7` · A `-80,6 +81,8` · B3 `-95,6 +98,7` · D `-114,7 +118,12` · A `-138,6 +147,11`|M:26、158–159、186/227、124、207–211 保留鹿标与树桩年龄|
|`src/frontend/src/features/forestEdge/view/session.ts`|A `-1,8 +1,13` · A `-16,6 +21,7` · A `-25,6 +31,12` · A `-45,7 +57,10` · D `-67,6 +82,8` · A `-138,7 +155,31` · A `-176,7 +217,7` · A `-194,6 +235,7` · A `-215,7 +257,7`|M:85 加 pendingPlan，86–87 保留 running 和 observing，跑动、观察、移动和夜间推进均保留|
|`src/frontend/src/features/forestEdge/view/useForestControls.ts`|D `-33,6 +33,7` · A `-42,6 +43,7` · A `-52,6 +54,10` · D `-61,21 +67,28`|M:30–34、52、64–66、77–101 保留冲刺与 E 观察|
|`src/frontend/src/game/scenes/GameSceneView.ts`|A `-23,6 +23,7` · A `-36,6 +37,7` · A `-80,6 +82,8` · A `-238,6 +242,7`|F 与 M 同对象|
|`src/frontend/src/game/scenes/presentSceneOutput.ts`|A `-148,6 +148,7`|F 与 M 同对象|
|`src/frontend/src/game/ui/LandingScreen.tsx`|A/B2 `-46,10 +46,7` · A/B2 `-70,14 +67,8`|M:48–75 仍移除 open 与无档提示，hasAdventureSave 改名|
|`src/frontend/src/game/ui/TitleModeOptions.tsx`|A `-1,5 +1,33` · B2/D `-10,45 +38,77`|M:1–29 校验保留，后段回调退出，增加可访问说明|
|`src/frontend/src/game/ui/TitleScreen.tsx`|A `-232,7 +232,7`|M:242 仍以 adventureOpen 限制无存档文案|
|`src/frontend/src/game/ui/interactionGuidance.ts`|A `-1,3 +1,5` · A `-6,6 +8,7` · A `-64,6 +67,16`|F 与 M 同对象|
|`src/frontend/src/game/world/PastAnchorView.ts`|A `-0,0 +1,98`|F 与 M 同对象|
|`src/frontend/src/game/world/pastAnchorText.ts`|A `-0,0 +1,21`|F 与 M 同对象|
|`src/frontend/src/main.tsx`|A `-48,7 +48,7`|F 与 M 同对象|
|`src/frontend/src/survival/campDaisArt.ts`|A `-0,0 +1,50`|F 与 M 同对象|
|`src/frontend/src/survival/campTravel.css`|A `-0,0 +1,45`|F 与 M 同对象|
|`src/frontend/src/survival/farmCultivatedTools.js`|A `-1,3 +1,4` · A `-198,6 +199,7`|M:1、205 砍树事件保留|
|`src/frontend/src/survival/farmTerrainTools.js`|A `-1,3 +1,4` · A `-117,6 +118,7`|M:1、121 地形伐木事件保留|
|`src/frontend/src/survival/main.js`|A `-1,4 +1,5`|F 与 M 同对象|
|`src/frontend/src/survival/omenPanel.js`|A `-10,6 +10,9` · A `-31,6 +34,12` · A `-52,6 +61,8` · A `-202,15 +213,18`|F 与 M 同对象|
|`src/frontend/src/survival/omenRuntime.js`|A `-129,7 +129,7` · A `-153,6 +153,7`|F 与 M 同对象|
|`src/frontend/src/survival/omenToday.js`|A `-0,0 +1,58`|F 与 M 同对象|
|`src/frontend/src/survival/omenTodayText.js`|A `-0,0 +1,76`|F 与 M 同对象|
|`src/frontend/src/survival/rendererWorldScenery.js`|A `-7,6 +7,7` · D `-85,6 +86,7`|M:10、104 降临台仍绘制|
|`src/frontend/src/survival/survivalEntryLaunch.js`|A `-1,4 +1,5` · A `-72,6 +73,8`|F 与 M 同对象|
|`src/frontend/src/timeline/events.ts`|A `-138,6 +138,22`|F 与 M 同对象|
|`src/frontend/src/timeline/projections/futureEcology.ts`|A `-65,7 +65,12`|F 与 M 同对象|
|`src/frontend/src/timeline/projections/knowledgeGraph.ts`|A `-15,10 +15,14`|F 与 M 同对象|
|`src/frontend/src/timeline/projections/visualEchoes.ts`|A `-13,6 +13,7`|F 与 M 同对象|
|`src/frontend/src/timeline/types.ts`|A `-39,6 +39,24`|F 与 M 同对象|
|`src/frontend/src/timeline/validate.ts`|A `-95,6 +95,27`|F 与 M 同对象|
|`tests/e2e/first-cycle.smoke.spec.ts`|A/B4/C1/C2 `-0,0 +1,131`|三条原场景仍在，逐条件核对见第 5 节|
|`tests/e2e/future-deer.smoke.spec.ts`|A/B3 `-0,0 +1,44`|M:4–46 加 info 与干岸像素校验|
|`tests/e2e/omen-today.smoke.spec.ts`|A `-0,0 +1,24`|F 与 M 同对象|
|`tests/e2e/past-anchor.smoke.spec.ts`|A `-0,0 +1,58`|F 与 M 同对象|
|`tests/e2e/past-anchor.ts`|A `-0,0 +1,39`|F 与 M 同对象|
|`tests/e2e/present-camp.smoke.spec.ts`|A `-0,0 +1,74`|F 与 M 同对象|
|`tests/e2e/world-transitions.smoke.spec.ts`|A `-5,6 +5,10` · A `-76,7 +80,7` · A `-138,7 +142,7` · A `-182,7 +186,7` · A `-197,7 +201,7` · A `-212,7 +216,7` · A `-237,7 +241,7` · A `-261,7 +265,7`|八段均保留，入口替换在独立的 62–70 行|
|`tests/eraCommands.test.ts`|A `-0,0 +1,104`|F 与 M 同对象|
|`tests/forestFutureDeer.test.ts`|A `-0,0 +1,97`|M:1–97 不变，99–115 追加恢复用例|
|`tests/omenToday.test.js`|A `-0,0 +1,151`|F 与 M 同对象|
|`tests/pastAnchor.test.ts`|A `-0,0 +1,59`|F 与 M 同对象|
|`tests/presentCamp.test.ts`|A `-0,0 +1,119`|F 与 M 同对象|

## 4. 隔离 #52 解决差异

`git show --remerge-diff a6d6e66c` 只有提交头，0 个差异。I 已包含 S，I 和 A 同树。继续对 I 的双亲 605a094、S 复算，合并基点 9ede8542。以两边自基点共同改动的 14 个路径限定 `git show --remerge-diff 3209292f -- <路径>`，得到 8 文件、21 段。左侧负号是 Git 临时重合并文本的位置（含冲突标记），右侧正号是 I 的实际位置。S→A 普通差异与 D 可能重叠，仅右列逐段列出的解决内容算 D。其余 B5 依据 #52 正文、I 的合并说明与 A:docs/HANDOFF.md:3–9。A→M 在本审计并集内仅 f28a2fe3:docs/HANDOFF.md 的 `-1,3 +1,10` 为 B6，依据 #54 的六项稳定性说明。

|路径|S → A 各段（B5，D 部分见右）|D · 重合并 → I|核对|
|---|---|---|---|
|`docs/HANDOFF.md`|`-1,5 +1,19`|`-1,6 +1,9` · `-11,21 +14,7`|并列记录 #52 和阶段 D，P 的阶段记录仍在|
|`src/frontend/src/features/forestEdge/sim/commands.ts`|`-1,76 +1,14`|`-8,67 +8,7`|step 抽到 expeditionMoves，见第 3 节|
|`src/frontend/src/features/forestEdge/view/ForestEdge.tsx`|`-25,7 +25,7` · `-121,7 +121,13` · `-177,13 +183,16`|无|普通形态界面和操作提示|
|`src/frontend/src/features/forestEdge/view/ForestMap.tsx`|`-29,7 +29,11` · `-46,7 +50,7` · `-59,25 +63,38` · `-130,7 +147,7`|`-32,12 +32,8` · `-46,7 +42,6`|合并离屏暂停、路线与观察快照|
|`src/frontend/src/features/forestEdge/view/mapPainter.ts`|`-7,19 +7,52` · `-77,6 +110,47` · `-91,9 +165,20` · `-112,52 +197,36` · `-169,6 +238,15`|`-21,15 +21,12` · `-121,7 +118,12` · `-137,7 +139,7` · `-195,7 +197,6` · `-203,48 +204,11` · `-258,12 +222,9`|深度缓存、鹿形树桩与角色、最后画鹿迹|
|`src/frontend/src/features/forestEdge/view/session.ts`|`-82,6 +82,7`|`-82,12 +82,9`|快照并入额外字段|
|`src/frontend/src/features/forestEdge/view/useForestControls.ts`|`-27,13 +27,19` · `-48,6 +54,7` · `-68,18 +75,19` · `-90,8 +98,7`|`-27,9 +27,11` · `-38,7 +40,6` · `-73,7 +74,7` · `-81,25 +82,12`|按键状态清理和跑动并存|
|`src/frontend/src/game/ui/TitleModeOptions.tsx`|`-57,6 +57,7` · `-65,6 +66,7` · `-84,16 +86,33`|`-50,55 +50,6` · `-106,6 +57,7` · `-114,6 +66,7` · `-133,18 +86,34`|单列与解锁说明关联|
|`src/frontend/src/game/ui/TitleScreen.tsx`|`-2,8 +2,9` · `-16,7 +17,6` · `-24,6 +24,7` · `-75,6 +76,18` · `-83,9 +96,17` · `-105,7 +126,7` · `-114,19 +135,23` · `-135,31 +160,13` · `-199,7 +206,8` · `-215,7 +223,7`|无|选角、存档覆盖确认与键盘可达性|
|`src/frontend/src/survival/farmCultivatedTools.js`|`-95,7 +95,7` · `-113,7 +113,10`|无|施肥反馈，未移除伐木|
|`src/frontend/src/survival/farmTerrainTools.js`|`-153,8 +153,10`|无|空地和缺种提示|
|`src/frontend/src/survival/rendererWorldScenery.js`|`-9,7 +9,9` · `-35,6 +37,20` · `-57,12 +73,13` · `-80,54 +97,45`|`-101,16 +101,11`|场景渲染与降临台同存|
|`tests/e2e/forest-edge.smoke.spec.ts`|`-150,8 +150,11`|无|增补 aria-pressed 三次校验|
|`tests/e2e/game.smoke.spec.ts`|`-70,6 +70,42`|无|添加剪贴板被拒的手动复制场景|

### I 的其余重合并差异

不限制路径复核 `git show --remerge-diff 3209292f` 共 18 文件、36 段。其中上表的 8 文件有 CONFLICT 标记。下列 10 文件、15 段属于同一合并中的主动配套编辑，没有冲突标记。按 B5 记录，依据 I:docs/AI_HANDOFF.md:1–7（仅查看）、I 的提交说明和 P:docs/handoffs/pack-d-cutover.md:9–11。行号指向 I，不将后来 #54 的钓鱼改动算入 I。

|文件|自动结果 → I|B5 依据对应的动作|
|---|---|---|
|`docs/AI_HANDOFF.md`|`-1,3 +1,11`|记录八处冲突与复验|
|`src/frontend/src/features/forestEdge/sim/expeditionMoves.ts`|`-10,7 +10,7` · `-19,13 +19,13`|移入鹿形参数、通行、时间、免狼遭遇|
|`tests/e2e/adventure-health-meter-precision.smoke.spec.ts`|`-32,7 +32,7`|选角链接|
|`tests/e2e/eternal-gear-descriptions.smoke.spec.ts`|`-6,7 +6,7`|选角链接|
|`tests/e2e/survival-crash-modal.smoke.spec.ts`|`-43,6 +43,6`|返回首页的链接|
|`tests/e2e/survival-fishing-fixture.ts`|`-1,3 +1,4` · `-10,9 +11,7` · `-38,7 +37,7`|直接启动生存|
|`tests/e2e/survival-title-destination.smoke.spec.ts`|`-1,3 +1,4` · `-47,8 +48,8`|返回首页和直接启动生存|
|`tests/e2e/title-exact-portrait-pixels.smoke.spec.ts`|`-27,7 +27,7`|选角链接|
|`tests/e2e/title-mode-labels.smoke.spec.ts`|`-4,35 +4,26`|替换三旧入口键盘顺序和描述，保留 Enter 进入选角|
|`tests/e2e/winter-quarry-art.smoke.spec.ts`|`-1,3 +1,4` · `-70,7 +71,7`|直接启动生存|

## 5. 测试留存与补齐清单

F 新增五份单测文件（16 例）、五份浏览器用例文件（7 例）及 past-anchor.ts 辅助文件，另修改 world-transitions。逐文件对象见第 3 节。A 至 M 这些文件均相同。新增测试名全部保留，以下行号在 tests 或 tests/e2e 下。

|F 原段|M 对应段与结论|
|---|---|
|eraCommands、omenToday、pastAnchor、presentCamp|A，四份单测同 blob，分别 2、4、2、4 例。|
|forestFutureDeer.test.ts:1–97|A，原 4 例未动，B3 追加第 5 例。|
|omen-today、past-anchor、present-camp 与 past-anchor.ts|A，三份 spec 和图纸辅助文件同 blob。|
|future-deer:1–44|A/B3，保留原位置、跑动、本地日与重载，M:28 加干岸像素对照。|
|world-transitions:8–11 及七处调用|A，修台步骤均保留。B2 改的是既有首页入口断言。|
|first-cycle:4–39、46–61|A/B4，M:5–47、65–100 保留 15 分钟、无档禁用、图纸与水流，库存由不相等加强到逐项扣费，新增首次回执重载。|
|first-cycle:40–42|**C1**，M:53–59 检查正文与免费库存，但隐藏元素也能满足文本断言。关闭按钮可点不能证明正文可见。|
|first-cycle:63–69|B4 改走伐木路线。**C2**，M:102–130 验证缺口、东岸与像素，未再测试修渠但未伐木时的完整林带提示。|
|first-cycle:70–101|A/B4，M:132–174 保留转化、东岸、两张回执、库存、事件唯一、刷新与 Continue 同一事务，另核对角色和两类额外事件。|
|first-cycle:103–131|A/B2，M:176–204 保留独立永恒、recent 空、390×844 触控、鹿按钮在视口内和宽度上限。206–235 另测中文、纵排与按需帮助。|

### 建议另开测试补丁，本次不修改

1. **C1**　在 M:first-cycle.smoke.spec.ts:54 前恢复 F:41 的 `#omenBody` 可见性，保留两条文本检查与库存检查。omen-today:13–18 也只检查内容、按钮数和关窗。
2. **C2**　增加“修渠、不伐木、进入未来”对照，同时验证有水和 F:67 的 `shelterbelt is intact` 可见。保留现有干岸和伐木路线。M:future-deer:26–28、45 只检查干岸与 western meadow。forestFutureDeer.test.ts:39–51 验证了模拟组合，DeerView.tsx:57–59 与 deerText.ts:15 仍实现该提示。两处缺口都属于回归保护，不能据此推断玩法已坏。

### 执行证据

- M 独立取出测试与构建所需对象，逐一校验 2409 个输入文件与 Git blob 相符，使用锁定依赖。Node 24.24.0 执行 `node tests/run-unit-tests.mjs tests/eraCommands.test.ts tests/forestFutureDeer.test.ts tests/omenToday.test.js tests/pastAnchor.test.ts tests/presentCamp.test.ts`，17/17，无跳过。[M 单测日志](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153525372502) 共 1251/1251。按上述文件顺序匹配到 ok 381–382、451–455、715–718、726–727、743–746。
- 本地生产构建使用 Vite 和 env.json。未取未使用的 pixel-zh-full.woff2 源字库，包含运行时中文子集。系统 Chromium 启动脚本指向缺失的二进制，16 例均在启动前失败，官方浏览器下载返回 403。另以独立安装的 Chromium 147 通过项目支持的 PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH 执行 Playwright 1.58.2，限定上述六份 spec，单 worker、零重试。全部 16/16 通过（2.1 分钟），首轮到 Continue 为 24.194 秒。
- [上一轮 main 的 first-cycle 四例](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49815900072/job/153487941902)、[鹿、占验、过去、营地各一例](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49815900072/job/153487941827)、[转场八例](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49815900072/job/153487941966) 均逐名通过。该轮 f28a2fe3 到 M 仅三份文档不同。分片 8 另有 forest-silt-toe-water-bat.smoke.spec.ts:6 失败，整轮失败，[部署跳过](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49815900072/job/153503441470)。
- M 的 [首轮 4 例](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153528366329)、[鹿、占验、过去、营地 4 例](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153528366141)、[转场 8 例](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153528366186) 均逐名通过。分片 8 日志中对应序号为 41、86、95、96，不能把该分片的失败归给这四例。

## 6. 发布与只读冒烟

2026-12-16 15:28 UTC 复核。[M 的 Pages](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209) 于 15:27:37 UTC 完成，结论 failure。[release](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153545376155) 和 [deploy](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153545377975) 均 skipped，M 未上线。

- [分片 2](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153528366200) 的 tests/e2e/adventure-feedback-multi-tab.smoke.spec.ts:19 超过 30 秒。[分片 8](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153528366141) 的 tests/e2e/forest-ochrepore-sponge.smoke.spec.ts:87 预期 4 个水流状态，只看到 3 个。两项在上述本地环境分别单跑 1/1 通过（19.7 秒、4.7 秒），未确定根因，未重跑远端。
- [Deployments](https://github.com/jiangmingyang78-beep/my-codex-game1/deployments/github-pages) 的[最新记录 8597917949](https://api.github.com/repos/jiangmingyang78-beep/my-codex-game1/deployments/8597917949/statuses) 显示 success。与 [A 的 deploy 日志](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49757648538/job/153375399750) 的 pages_build_version 和环境地址相符。线上 SHA 为 `a6d6e66c31346970a10d2fc9ef6a361741aa1509`，page_url 为 https://play.eyg99.hidns.cc/ 。下列冒烟仅对应此版本。

- 2026-12-16 15:11–15:13 UTC 对 [首页](https://play.eyg99.hidns.cc/)、[生存](https://play.eyg99.hidns.cc/survival.html)、[林缘](https://play.eyg99.hidns.cc/forest-edge.html) 做 GET，三份 HTML、survival-balance.json 和去重后 42 个 JS、5 个 CSS 均为 200。主脚本为 main-CDPCVd1l.js、survival-C3bi9olb.js、forestEdge-CL8asIVa.js。覆盖入口静态引用，不推及全部按需加载资产。
- 浏览器显示 v5.0.0。New Game、Continue、Eternal Mode 的左边界均为 489.5 px，顶部约 529、585、641 px。空档 Continue 禁用，Recover saves 和 Heroes & saves 可见。生存显示 Game settings，林缘显示 Expedition map。三页未观察到站点加载错误，各有浏览器扩展上报元数据的报错，来源为 chrome-extension。未点击游戏操作。
- 建议在 C1/C2 及部署复核、真机签字后，再为通过的主线 SHA 评估 v5.1.0。CHANGELOG 分列三时代首轮、首页与键盘、林缘与无障碍、回归稳定性。保留 v5.0.0，未改版本、标签或发布状态。

### Android 真机回填

使用测试档，手机启用 USB 调试，电脑 Chrome 打开 `chrome://inspect/#devices` 选择该页 Inspect。保留 Network 和 Console 日志，检查后断开调试。以下留给所有者。

|项目|结果、证据或异常|
|---|---|
|机型、Android、Chrome、日期、线上 SHA| |
|纵横屏三按钮及中文换行，无横向溢出，空档禁续| |
|独立生存、林缘可见，关键 JS/CSS/字体 200，控制台无加载错误| |
|触控免费占验正文可见，关窗修台后鹿按钮可达| |
|过去图纸、修渠未砍树的有水完整林带、砍树后鹿迹对照| |
|回营、后台恢复、刷新、继续，回执不重复，库存不漂移| |
|所有者签字及日期| |
