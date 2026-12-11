import assert from "node:assert/strict";
import { test } from "node:test";
import { TraitWorld } from "@/core/ecs/traitWorld";
import { publishHudTraits } from "@/core/hud";
import { step } from "@/core/run";
import {
  encodeRun,
  parseEnvelope,
  parseSnapshot,
} from "@/core/runSaveEnvelope";
import type { GameEvent } from "@/core/types";
import { INK_LIMITS, INK_RESONANCE } from "@/features/ink/sim/inkAbilityConfig";
import { INK_CUE } from "@/features/ink/sim/inkCues";
import { applyInkDrain, inkTags } from "@/features/ink/sim/inkEffects";
import { dispatchInkAction } from "@/features/ink/sim/inkGridBake";
import {
  getInkState,
  heroCombatPolarity,
  scarKey,
} from "@/features/ink/sim/inkPolarity";
import {
  enemyInkPolarity,
  inkResonance,
} from "@/features/ink/sim/inkResonance";
import { InkStatusTrait } from "@/features/ink/sim/inkStatusTrait";
import { tickInkWorld, toggleInkSeal } from "@/features/ink/sim/inkWorldSim";
import { heroAttack } from "@/systems/combat/heroAttack";
import { releaseInkBursts } from "@/systems/combat/inkBurst";
import { spawnEnemyProjectile } from "@/systems/combat/projectilePool";
import { strike } from "@/systems/combat/enemyThreats";
import {
  survivalInkKey,
  tickSurvivalInk,
  survivalInkAbsorb,
  survivalInkBreak,
  survivalEnemyInkPolarity,
} from "@/survival/inkCombat.js";
import { TILE } from "@/systems/world/worldTypes";
import {
  addTestEnemy,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

const wolf = "snow_weasel";
const blackId = "coal_shade";
const cfg = INK_RESONANCE;

function arena() {
  const base = getTestSystems();
  const enemies = new Map(base.data.enemies);
  for (const [id, inkPolarity] of [
    [wolf, "white"],
    [blackId, "black"],
  ] as const) {
    const def = enemies.get(id);
    assert.ok(def);
    enemies.set(id, { ...def, inkPolarity });
  }
  const sys = {
    ...base,
    world: {
      ...base.world,
      tiles: base.world.tiles.slice().fill(TILE.snow),
      objectList: [],
    },
    data: { ...base.data, enemies },
  };
  const size = sys.world.tileSize;
  const state = createTestRun({
    systems: sys,
    enemiesById: {},
    hero: {
      x: size * 10.5,
      y: size * 10.5,
      facingX: 1,
      facingY: 0,
      light: 10,
    },
  });
  getInkState(state).stage = 4;
  const events: GameEvent[] = [];
  return {
    state,
    sys,
    events,
    size,
    tick: (sec: number) => tickInkWorld(state, sys, sec, events, () => true),
  };
}

test("terrain polarity, inversion and the seal feed GAS and the existing HUD trait", () => {
  const { state, sys, events, tick } = arena();
  const hud = new TraitWorld();
  assert.equal(heroCombatPolarity(state, sys), "white");
  tick(0);
  assert.ok(inkTags(state, sys).has("ink.polarity.white"));
  getInkState(state).inverted = true;
  tick(0);
  assert.equal(heroCombatPolarity(state, sys), "black");
  assert.ok(inkTags(state, sys).has("ink.polarity.black"));
  toggleInkSeal(state, sys, events);
  publishHudTraits(hud, 1, state, sys);
  assert.equal(hud.read(1, InkStatusTrait)?.combatPolarity, "neutral");
  assert.ok(inkTags(state, sys).has("ink.polarity.neutral"));
  assert.ok(!inkTags(state, sys).has("ink.polarity.black"));
  assert.equal(getInkState(state).stage, 4);
});

test("same-color damage restores fuel, charges the rift and pauses only paper drain", () => {
  const { state, sys, events, tick } = arena();
  const foe = addTestEnemy(state, sys, wolf);
  const hp = state.hero.hp;
  tick(0);
  const drain = applyInkDrain(4, inkTags(state, sys));
  assert.equal(
    strike(state, sys, state.hero, 4, events, foe.id, foe, wolf),
    true,
  );
  assert.ok(
    Math.abs(state.hero.hp - (hp - 4 * (1 - cfg.absorbReduction))) < 1e-9,
  );
  assert.equal(state.hero.light, 10 + cfg.absorbFuel);
  assert.equal(inkResonance(state).riftCharge, cfg.absorbRiftCharge);
  assert.equal(inkResonance(state).chainCount, 1);
  assert.ok(events.some(({ type }) => type === INK_CUE.absorb));
  assert.ok(
    Math.abs(
      drain -
        applyInkDrain(4, inkTags(state, sys)) -
        INK_LIMITS.paperSoulDrainPerSec,
    ) < 1e-9,
  );
  tick(cfg.paperGraceSec);
  assert.equal(applyInkDrain(4, inkTags(state, sys)), drain);
  toggleInkSeal(state, sys, events);
  state.hero.invulnerableSec = 0;
  const before = state.hero.hp;
  strike(state, sys, state.hero, 1, events, foe.id, foe, wolf);
  assert.equal(state.hero.hp, before - 1);
  assert.equal(inkResonance(state).chainCount, 1);
});

test("opposite attacks increase damage and knockback through the normal weapon path", () => {
  const { state, sys, events } = arena();
  const foe = addTestEnemy(state, sys, blackId, {
    x: state.hero.x + 7,
    hp: 99,
  });
  const paper = addTestEnemy(state, sys, wolf, { x: state.hero.x + 7, hp: 99 });
  assert.equal(heroAttack(state, sys, events), true);
  const paperHit = 99 - paper.hp;
  assert.ok(
    Math.abs(99 - foe.hp - paperHit * cfg.breakDamageMultiplier) < 1e-9,
  );
  assert.equal(
    foe.knockbackVx,
    (sys.data.enemies.get(blackId)?.knockbackSpeed ?? 120) *
      cfg.breakKnockbackMultiplier,
  );
  assert.ok(events.some(({ type }) => type === INK_CUE.polarityBreak));
  assert.equal(inkResonance(state).chainCount, 0);
});

test("matching absorbs and opposite kills form a burst, charge E and expire", () => {
  const { state, sys, events, size, tick } = arena();
  const same = addTestEnemy(state, sys, wolf, { x: state.hero.x + 5 * size });
  for (let n = 0; n < 2; n++) {
    state.hero.invulnerableSec = 0;
    strike(state, sys, state.hero, 1, events, same.id, same, wolf);
  }
  getInkState(state).inverted = true;
  const victim = addTestEnemy(state, sys, wolf, {
    x: state.hero.x + 8,
    hp: 0.5,
  });
  assert.equal(heroAttack(state, sys, events), true);
  assert.equal(state.enemiesById[victim.id], undefined);
  const chain = inkResonance(state);
  assert.equal(chain.chainLevel, 1);
  assert.equal(chain.chainCount, cfg.chainLength);
  assert.equal(chain.riftCharge, 1);
  const first = addTestEnemy(state, sys, wolf, {
    x: state.hero.x + 2 * size,
    hp: 100,
  });
  const second = addTestEnemy(state, sys, wolf, {
    x: state.hero.x + 3 * size,
    hp: 100,
  });
  const offAxis = addTestEnemy(state, sys, wolf, {
    y: state.hero.y + 3 * size,
    hp: 100,
  });
  releaseInkBursts(state, sys, events);
  assert.equal(first.hp, 100 - cfg.burstDamage);
  assert.equal(second.hp, 100 - cfg.burstDamage);
  assert.equal(offAxis.hp, 100);
  assert.equal(chain.pendingBursts, 0);

  getInkState(state).scarMask.add(scarKey(10, 10));
  const rift = step(state, { sec: 0, input: { interactPressed: true } }, sys);
  assert.ok(rift.some(({ cues }) => cues?.includes(INK_CUE.rift)));
  assert.equal(chain.riftCharge, 0);
  const black = addTestEnemy(state, sys, blackId, { hp: 5 });
  state.hero.invulnerableSec = 0;
  strike(state, sys, state.hero, 1, events, black.id, black, blackId);
  assert.deepEqual(
    [chain.chainPolarity, chain.chainCount, chain.chainLevel],
    ["black", 1, 1],
  );
  tick(cfg.chainDecaySec);
  assert.deepEqual(
    [chain.chainPolarity, chain.chainCount, chain.chainLevel],
    [null, 0, 0],
  );
});

test("perfect R consumes one real incoming strike and waives its health cap cost", () => {
  const { state, sys, events, tick } = arena();
  const foe = addTestEnemy(state, sys, wolf, { x: state.hero.x + 8 });
  const hp = state.hero.hp;
  spawnEnemyProjectile(state, sys, foe, -80, 0, 2, 4);
  assert.equal(state.projectiles[0].inkPolarity, "white");
  dispatchInkAction(state, sys, "reshape_invert", events);
  const ink = getInkState(state);
  const chain = inkResonance(state);
  assert.ok(ink.inverted);
  assert.equal(ink.reshapeCooldownSec, INK_LIMITS.reshapeCooldownSec);
  assert.ok(chain.heldHpPenalty > 0);
  assert.equal(ink.maxHpPenalty, 0);
  assert.equal(
    strike(
      state,
      sys,
      state.hero,
      4,
      events,
      foe.id,
      foe,
      "projectile",
      state.projectiles[0],
    ),
    false,
  );
  assert.equal(state.hero.hp, hp);
  assert.equal(chain.riftCharge, cfg.perfectRiftCharge);
  assert.equal(chain.chainCount, 1);
  assert.equal(chain.chainPolarity, "white");
  assert.equal(ink.maxHpPenalty, 0);
  assert.ok(events.some(({ type }) => type === INK_CUE.perfectInvert));
  tick(cfg.perfectWindowSec);
  assert.equal(ink.maxHpPenalty, 0);
  assert.equal(
    strike(
      state,
      sys,
      state.hero,
      2,
      events,
      foe.id,
      foe,
      "projectile",
      state.projectiles[0],
    ),
    true,
  );
});

test("missed R pays on expiry, old saves default safely, and polarized shots round trip", () => {
  const { state, sys, events, tick } = arena();
  const foe = addTestEnemy(state, sys, wolf, {
    x: state.hero.x + 8,
    category: "elite",
  });
  spawnEnemyProjectile(state, sys, foe, -80, 0, 2, 4);
  const shot = state.projectiles[0];
  assert.equal(shot.inkPolarity, "white");
  tick(cfg.eliteSwapSec);
  assert.equal(enemyInkPolarity(state, sys, foe), "black");
  dispatchInkAction(state, sys, "reshape_invert", events);
  assert.equal(getInkState(state).maxHpPenalty, 0);
  const held = inkResonance(state).heldHpPenalty;
  assert.ok(held > 0);
  const load = () => {
    const envelope = parseEnvelope(encodeRun(state, 20, true));
    assert.ok(envelope.ok);
    const parsed = parseSnapshot(envelope, sys);
    assert.ok(parsed.ok);
    return parsed.snapshot;
  };
  const saved = load();
  assert.equal(saved.projectiles[0].inkPolarity, "white");
  assert.equal(getInkState(saved).maxHpPenalty, held);
  assert.equal(inkResonance(saved).invertSec, 0);
  delete shot.inkPolarity;
  const legacy = load();
  assert.equal(legacy.projectiles[0].inkPolarity, undefined);
  assert.equal(inkResonance(legacy).chainCount, 0);
  tick(cfg.perfectWindowSec);
  assert.equal(getInkState(state).maxHpPenalty, held);
  assert.equal(inkResonance(state).riftCharge, 0);
});

test("standalone Survival keeps enemy colors stable and shares absorb and break tuning", () => {
  const badge = { hidden: true, textContent: "" };
  let light = 15;
  const run = {
    mode: "survival",
    player: { x: 0, y: 0 },
    survival: { fuel: 30 },
    syncSurvivalLight: () => ({ getLightLevel: () => ({ effective: light }) }),
    $: () => badge,
    setMessage() {},
    sound() {},
    sparks() {},
    invalidateHeatSources() {},
  };
  const elite = {
    boss: true,
    enemyId: wolf,
    id: "elite",
    _def: { inkPolarity: "black" },
  };
  for (let i = 0; i < 3; i++) {
    assert.ok(survivalInkKey(run, "c"));
    tickSurvivalInk(run, INK_LIMITS.stageStepCooldownSec);
    assert.equal(survivalEnemyInkPolarity(run, elite), undefined);
    assert.equal(survivalInkAbsorb(run, "white", 4), 4);
  }
  survivalInkKey(run, "c");
  assert.equal(badge.textContent, "White · Paper");
  assert.equal(survivalEnemyInkPolarity(run, elite), "black");
  assert.equal(survivalInkBreak(run, elite), "black");
  tickSurvivalInk(run, cfg.eliteSwapSec * 5);
  assert.equal(survivalEnemyInkPolarity(run, elite), "black");
  assert.equal(
    survivalInkAbsorb(run, "white", 4),
    4 * (1 - cfg.absorbReduction),
  );
  assert.equal(run.survival.fuel, 30 + cfg.absorbFuel);
  survivalInkKey(run, "z");
  assert.equal(survivalInkAbsorb(run, "white", 4), 4);
  assert.equal(survivalInkBreak(run, elite), undefined);
  assert.equal(badge.textContent, "Cinnabar");
  survivalInkKey(run, "z");
  light = 0;
  tickSurvivalInk(run, 1);
  assert.equal(badge.textContent, "Black · Ink");
  survivalInkKey(run, "v");
  assert.ok(badge.hidden);
});

test("tiers 0 through 3 keep their original incoming damage and weapon damage", () => {
  for (const stage of [0, 1, 2, 3] as const) {
    const { state, sys, events } = arena();
    getInkState(state).stage = stage;
    const paper = addTestEnemy(state, sys, wolf, {
      hp: 99,
      x: state.hero.x + 8,
    });
    const ink = addTestEnemy(state, sys, blackId, {
      hp: 99,
      x: state.hero.x + 8,
    });
    assert.equal(heroCombatPolarity(state, sys), null);
    assert.equal(enemyInkPolarity(state, sys, paper), undefined);
    assert.equal(heroAttack(state, sys, events), true);
    assert.equal(paper.hp, ink.hp);
    const before = state.hero.hp;
    strike(state, sys, state.hero, 1, events, paper.id, paper, wolf);
    assert.equal(state.hero.hp, before - 1);
    assert.equal(state.hero.light, 10);
    assert.ok(events.every(({ type }) => !type.startsWith("ink.cue.")));
  }
});
