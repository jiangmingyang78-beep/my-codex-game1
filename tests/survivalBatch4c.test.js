import assert from "node:assert/strict";
import test from "node:test";
import { ATTACK_PATH_STEP, createSurvivalCombat } from "@/survival/combat.js";
import { createCombatInteract } from "@/survival/combatInteract.js";
import { createCombatStrikes } from "@/survival/combatStrikes.js";
import { createCombatThreats } from "@/survival/combatThreats.js";
import { SIZE } from "@/survival/config.js";

function makeBaseDeps(overrides = {}) {
  const noop = () => {};
  const state = {
    mode: "adventure",
    phase: "play",
    player: { x: 100, y: 100, dx: 1, dy: 0, hp: 10, hurt: 0, cooldown: 0 },
    enemies: [],
    lit: new Set(),
    drops: [],
    survival: { age: 0, fuel: 10, stock: { emberBlade: 0 } },
    elapsed: 0,
    hitStop: 0,
    navigation: { senses: () => false, steer: noop, ignite: noop },
  };
  return {
    camp: { type: "camp", x: 500, y: 500 },
    altars: [],
    gate: { type: "gate", x: 600, y: 600 },
    core: { type: "core", x: 700, y: 700 },
    commissionBoard: { type: "board", x: 800, y: 800 },
    landmarks: [],
    actionTiles: [],
    keys: new Set(),
    enemyProjectiles: [],
    enemyAoeZones: [],
    nightMobPool: { release: noop },
    contentId: (g, id) => `${g}:${id}`,
    getState: () => state,
    clearAt: () => true,
    move: noop,
    startAction: noop,
    sound: noop,
    impact: noop,
    sparks: noop,
    rect: noop,
    renderHud: noop,
    setMessage: noop,
    say: noop,
    finish: noop,
    healingDrop: (e) => ({ x: e.x, y: e.y }),
    loadout: () => ({ arrows: [], stats: { guard: 0 } }),
    combatWeapon: () => ({ range: 30, power: 1, delay: 0.3, arc: 0.3 }),
    maxHealth: () => 10,
    renderAdventureQuests: noop,
    interactCommissions: noop,
    discoverLandmark: noop,
    interactLoot: noop,
    nearIceFishingSpot: () => null,
    fishAt: noop,
    nearNightVisitor: () => null,
    feedNightGuest: noop,
    interactCell: () => null,
    heldTool: () => "hand",
    examineSite: () => false,
    cultivatedAt: () => false,
    actSurvival: noop,
    attackToward: noop,
    campProjectDone: () => false,
    exposeRaider: noop,
    approaches: () => ({ marker: null, routes: new Map() }),
    raidRecoveryPaths: () => new Map(),
    worldCell: () => ({ x: 0, y: 0 }),
    sameTile: () => false,
    invalidateHeatSources: noop,
    writeSave: noop,
    dropGroundItems: noop,
    tickRaid: noop,
    biomeAt: () => null,
    presentElements: noop,
    onDefeated: noop,
    setFlash: noop,
    clearAttackBuffer: noop,
    ...overrides,
  };
}

test("combat facade preserves exact public exports and clearCombatPath", () => {
  assert.equal(ATTACK_PATH_STEP, 3);
  const openDeps = makeBaseDeps();
  const api = createSurvivalCombat(openDeps);
  assert.deepEqual(Object.keys(api).sort(), [
    "advanceArrows",
    "attack",
    "attackable",
    "automaticAttack",
    "clearCombatPath",
    "clearNightThreats",
    "drawArrows",
    "enemyUpdate",
    "hurtFromEnemy",
    "interact",
    "releaseRaidProjectiles",
    "shieldRaised",
    "strikeEnemy",
    "strikeFeedback",
    "strikeSurvivalEnemy",
    "target",
    "updateEnemyThreats",
    "zoneAt",
  ]);
  assert.equal(api.clearCombatPath({ x: 0, y: 0 }, { x: 24, y: 0 }), true);

  const blocked = createSurvivalCombat(
    makeBaseDeps({ clearAt: (x) => x < 10 || x > 14 }),
  );
  assert.equal(blocked.clearCombatPath({ x: 0, y: 0 }, { x: 24, y: 0 }), false);
});

test("combatStrikes gates keeper on lit altars and enforces shield facing", () => {
  const deps = makeBaseDeps();
  const state = deps.getState();
  const strikes = createCombatStrikes({ ...deps, ATTACK_PATH_STEP });

  const keeper = { id: "keeper", hp: 5 };
  assert.equal(strikes.attackable(keeper), false);
  state.lit = new Set(["a", "b", "c"]);
  assert.equal(strikes.attackable(keeper), true);
  assert.equal(strikes.attackable({ id: "slime", hp: 0 }), false);

  const shielded = {
    id: "shield",
    x: 20,
    y: 20,
    hp: 4,
    max: 4,
    shieldAngle: Math.PI,
  };
  assert.equal(strikes.shieldRaised(shielded), true);
  const blocked = strikes.strikeEnemy(shielded, 2, 1, 0);
  assert.equal(blocked.power, 0);
  assert.equal(shielded.hp, 4);

  shielded.shieldAngle = 0;
  const hit = strikes.strikeEnemy(shielded, 2, 1, 0);
  assert.ok(hit.power > 0);
  assert.equal(shielded.hp, 2);
});

test("combatThreats applies guard damage reduction and releases only raid projectiles", () => {
  let flashes = 0;
  let hudRenders = 0;
  const enemyProjectiles = [
    { x: 1, y: 1, raid: true },
    { x: 2, y: 2, raid: false },
    { x: 3, y: 3, raid: true },
  ];
  const deps = makeBaseDeps({
    enemyProjectiles,
    loadout: () => ({ arrows: [], stats: { guard: 0.25 } }),
    setFlash: () => {
      flashes += 1;
    },
    renderHud: () => {
      hudRenders += 1;
    },
  });
  const threats = createCombatThreats({
    ...deps,
    ATTACK_PATH_STEP,
    chaseStep: { x: 0, y: 0 },
    clearCombatPath: () => true,
  });

  const hit = threats.hurtFromEnemy({ x: 90, y: 100 }, 4);
  assert.equal(hit, true);
  assert.equal(deps.getState().player.hp, 7);
  assert.equal(deps.getState().player.hurt, 1.05);
  assert.equal(flashes, 1);
  assert.equal(hudRenders, 1);

  threats.releaseRaidProjectiles();
  assert.equal(enemyProjectiles.length, 1);
  assert.equal(enemyProjectiles[0].raid, false);
});

test("combatInteract resolves zones and nearest target under 26px", () => {
  let biomeName = null;
  const deps = makeBaseDeps({
    camp: { type: "camp", x: 10, y: 10 },
    landmarks: [{ type: "landmark", x: 9, y: 10 }],
    biomeAt: () => (biomeName ? { name: biomeName } : null),
  });
  const state = deps.getState();
  state.player.x = 156;
  state.player.y = 168;
  const interact = createCombatInteract(deps);

  assert.equal(interact.target()?.type, "landmark");
  state.player.x = 120;
  assert.equal(interact.target(), null);

  state.mode = "survival";
  state.player.x = 10 * SIZE;
  state.player.y = 12 * SIZE;
  assert.equal(interact.zoneAt(), "Woodland Camp");
  biomeName = "Amber Grove";
  assert.equal(interact.zoneAt(), "Amber Grove");

  state.mode = "adventure";
  state.player.x = 37 * SIZE;
  assert.equal(interact.zoneAt(), "Sealed Ruins");
  state.player.x = 10 * SIZE;
  state.player.y = 22 * SIZE;
  assert.equal(interact.zoneAt(), "Frost Pool");
  state.player.y = 15 * SIZE;
  assert.equal(interact.zoneAt(), "Campfire Camp");
});

test("bow release is separate from wall, shield and exposed-target feedback", () => {
  for (const [target, expected] of [
    ["wall", ["bowRelease"]],
    ["shield", ["bowRelease", "block"]],
    ["enemy", ["bowRelease", "hit"]],
  ]) {
    const sounds = [];
    const gear = { arrows: [] };
    const deps = makeBaseDeps({
      loadout: () => gear,
      combatWeapon: () => ({ ranged: true, power: 1, range: 60, delay: 0.3 }),
      clearAt: () => target !== "wall",
      sound: (name) => sounds.push(name),
    });
    if (target !== "wall") {
      deps.getState().enemies.push({
        id: target, x: 106, y: 100, hp: 3, shieldAngle: Math.PI,
      });
    }
    const combat = createSurvivalCombat(deps);
    combat.attack(1, 0);
    combat.attack(1, 0);
    assert.deepEqual(sounds, ["bowRelease"]);
    combat.advanceArrows(0.1);
    assert.deepEqual(sounds, expected);
    assert.equal(gear.arrows.length, 0);
  }
});

test("melee presents only the first strongest kill, with distinct shield and hurt ordering", () => {
  const calls = [];
  const deps = makeBaseDeps({
    sound: (...args) => calls.push(["sound", ...args]),
    impact: (...args) => calls.push(["impact", ...args]),
    setMessage: () => calls.push(["message"]),
    setFlash: (amount) => calls.push(["flash", amount]),
    renderHud: () => calls.push(["hud"]),
  });
  const state = deps.getState();
  state.survival.rngState = 44;
  state.enemies = [2, 1, 1].map((hp, i) => ({ x: 110 + i, y: 100, hp }));
  const combat = createSurvivalCombat(deps);
  combat.attack();
  assert.deepEqual(
    state.enemies.map((e) => e.hp),
    [1, 0, 0],
  );
  assert.equal(state.survival.rngState, 44);
  assert.deepEqual(calls.splice(0), [
    ["sound", "swing"],
    ["impact", "finisher", 111, 100, 1, 0],
    ["sound", "finisher", 11 / 48],
  ]);
  combat.strikeFeedback({ power: 0, x: 76, y: 100 }, 1, 0);
  assert.deepEqual(calls.splice(0), [["sound", "block", -0.5], ["message"]]);
  combat.hurtFromEnemy({ x: 90, y: 100 }, 1);
  assert.equal(state.player.hp, 9);
  assert.deepEqual(calls, [
    ["flash", 0.27],
    ["hud"],
    ["sound", "hurt"],
    ["impact", "hurt", 100, 100, -1, -0],
  ]);
});
