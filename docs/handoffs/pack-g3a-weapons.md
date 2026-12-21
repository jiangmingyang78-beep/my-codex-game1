# G3-A · Mechanism weapons

[Task](../prompts/g3a-weapons.md) · [Step 10](../EMBERWOOD_ROADMAP_v2.3.md) · feat/g3a-mech-weapons-data
baseSha `647a5e30fe1d0771e0c136fd60447f241ddaf9ed` (main).

## Inventory and extension points
Paths below are relative to src/frontend/src unless prefixed with scripts, docs or tests.
- data/balance.json supplies hero defaults. data/recipes.json crafts iron_spear in data/items.json.
- systems/combat/heroAttack.ts currentWeapon applies owned overrides, bonuses and traits.
- heroAttack handles cooldown, arc and riposte. enemyDamage.ts hitEnemy applies reactions and damage.
- loot.ts defeatEnemy settles kills. Keep these paths and all Adventure values intact.
- data/adventureGear.json defines slots, qualities and blades. survival/adventureQuests.js registers them.
- survival/adventureGear.js owns equipItem, loadout and combatWeapon. Keep legacy imports out of simulation.
- core/gas/gameplayEffects.ts applyModifier supplies multiplication. Stack count alone cannot cap a product.
- tools/balance-report.mjs compares damage profiles. Use the offline tests below for G3 rules.
- Extend equipment selection with a gated definition lookup in G3-B. Never add an ability engine to timeline.

## Contract and limits
- mechWeapon(flags, id) reads frozen data. All world queries return null when disabled. No client import.
- 引渠钩 canalHook (B2/B3) proposes pulling a silt stone in the active past trip.
- followOldChannel describes fewer materials and one extra day. No route unlock, consumption or time advance.
- 听木铃 woodBell (B5) exposes a neutral deerPaths preview key only. No RNG input, command or event.
- 余烬灯芯 emberWick (B4/F1) targets final_beacon. Only the tag takes one slot, without attributes.
- migrationPath needs caller-confirmed evidence and future night. grove follows F3-A, with no ecology write.
- previewIntents replays one supplied batch against one verified journal. Retry with the original snapshot.
- Use distinct intent IDs per action. The single child uses mech:<intentId>:0 and the active descent txId.
- Conflicting payloads, occupied command IDs and stale parents fail. Pending output confers no evidence.
- cappedMultiplier clamps each of up to three products at the supplied finite cap. No balance value chosen.
- C2 preserves the existing ending. C8 adds no reward, punishment or ranking.

## Paths and line counts
- data/abilities/mechWeapons.json 32, core/schema/mechWeapons.ts 67, systems/combat/mechWeapons.ts 116
- scripts/lib/nested-content.mjs 284, scripts/validate-data.mjs 96, scripts/check-production-build.mjs 61
- tests/mechWeapons.test.js 144, docs/prompts/g3a-weapons.md 13, docs/handoffs/pack-g3a-weapons.md 43

## Verification and next steps
- Linux Node 24.22.3, pnpm 10.26.1, working tree on baseSha. Targeted 64/64, full 1410/1410, data and five requested gates passed.
- All 98 dist paths and SHA-256 hashes match baseSha. Production scan covered 56 JS files. See draft for totals.
- Locks include all flags, save format, journal, UI, endings and G1/G2. Shared handoff index left untouched.
- G3-B must source durable IDs, confirm knowledge or blueprints, and use the existing journal and transactions.
- Cover ordered canal discovery, present confirmation, four-step relic transfer and seven failure classes.
- Playtest 2–3 replant previews (each ≤70%), light attribution (≥50%), repeat visits and sleep stability.
- No device or player evidence yet. Two distinct models must run Prompt R before owner adjudication.
