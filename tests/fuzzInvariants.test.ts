import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeRle,
  deserializeWorld,
  encodeRle,
  packSparse,
  serializeWorld,
  unpackSparse,
} from "@/core/rleSaveCodec";
import { createRun, step } from "@/core/run";
import { resolveBlueprints } from "@/core/schema/blueprintResolver";
import { getSystems } from "@/core/systems";
import type { GameEvent, RunState } from "@/core/types";
import { INK_LIMITS, type InkActionKey } from "@/features/ink/sim/inkAbilityConfig";
import { inkAdjustedMaxHp } from "@/features/ink/sim/inkEffects";
import { dispatchInkAction } from "@/features/ink/sim/inkGridBake";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { tickInkWorld } from "@/features/ink/sim/inkWorldSim";
import { heroMaxHp } from "@/systems/itemEffects";
import { damageHero } from "@/systems/survival";
import { forceCycleWeather } from "@/systems/survival/weatherSystem";
import fc from "fast-check";

const seed = 0x583300;
const numRuns = 1000;
const coordinate = fc.integer({ min: -64, max: 64 });
const byte = fc.integer({ min: 0, max: 255 });
const elementValue = fc.integer({ min: 0, max: 120_000 }).map((n) => n / 1000);
const cells = fc.uniqueArray(
  fc.tuple(coordinate, coordinate, fc.integer({ min: 1, max: 120 }), elementValue, elementValue),
  { selector: ([x, y]) => (x + 64) * 129 + y + 64, maxLength: 32 },
);
const rowOrder = (a: readonly number[], b: readonly number[]) => a[1] - b[1] || a[0] - b[0];

test("RLE round-trips byte grids and checksummed sparse world saves (1000 cases)", () => {
  const bytes = fc.oneof(
    fc.uint8Array({ maxLength: 1024 }),
    fc.tuple(byte, fc.nat(1024)).map(([value, size]) => new Uint8Array(size).fill(value)),
  );
  fc.assert(fc.property(bytes, cells, fc.record({ day: fc.nat(100), weather: fc.string() }, { noNullPrototype: true }),
    (grid, rows, dynamic) => {
      assert.deepEqual(decodeRle(encodeRle(grid), grid.length), grid);
      assert.throws(() => decodeRle([...encodeRle(grid), 0, 1], grid.length), /invalid_rle/);

      const terrain = rows.map(([x, y, value]) => [x, y, value]);
      const water = rows.map(([x, y, value]) => [x, y, 255 - value]);
      const explored = rows.map(([x, y]) => [x, y, 1]);
      const layers = {
        terrain: packSparse(terrain), elements: packSparse(rows, 3),
        water: packSparse(water), explored: packSparse(explored),
      };
      const { worldGrid, ...rest } = JSON.parse(JSON.stringify(serializeWorld(dynamic, layers)));
      assert.deepEqual(rest, dynamic);
      const decoded = deserializeWorld(worldGrid);
      assert.deepEqual(decoded, layers);
      assert.deepEqual([...unpackSparse(decoded.terrain!)].sort(rowOrder), terrain.sort(rowOrder));
      assert.deepEqual([...unpackSparse(decoded.elements!, 3)].sort(rowOrder), rows.slice().sort(rowOrder));
      assert.deepEqual([...unpackSparse(decoded.water!)].sort(rowOrder), water.sort(rowOrder));
      assert.deepEqual([...unpackSparse(decoded.explored!)].sort(rowOrder), explored.sort(rowOrder));
      assert.throws(() => deserializeWorld({ ...worldGrid, checksum: "" }), /checksum_mismatch/);
    },
  ), { seed: seed + 1, numRuns });
});

const actions = {
  C: "step_stage", V: "revert_color", X: "reshape", R: "reshape_invert", Z: "toggle_seal",
} as const satisfies Record<string, InkActionKey>;
const impulse = fc.record({
  key: fc.constantFrom("C", "V", "X", "R", "Z", "E"),
  weather: fc.constantFrom("clear", "blizzard", "freezing_fog", "heavy_rain", "light_snow"),
  damage: fc.integer({ min: 0, max: 8 }),
  hunger: fc.integer({ min: 0, max: 100 }),
  wait: fc.integer({ min: 0, max: 48 }).map((n) => n / 8),
  moveX: fc.integer({ min: -1, max: 1 }),
  moveY: fc.integer({ min: -1, max: 1 }),
});
const sys = getSystems();

function assertInk(state: RunState) {
  const ink = getInkState(state);
  for (const [name, record] of Object.entries({
    hero: state.hero, weather: state.weather, ink, seal: ink.seal, clock: { elapsed: state.elapsedSec },
  })) {
    if (!record) continue;
    for (const [key, value] of Object.entries(record))
      if (typeof value === "number") assert.ok(Number.isFinite(value), `${name}.${key} = ${value}`);
  }
  assert.ok(Number.isInteger(ink.stage) && ink.stage >= 0 && ink.stage <= 4);
  assert.ok(ink.stageCooldownSec >= 0 && ink.stageCooldownSec <= INK_LIMITS.stageStepCooldownSec);
  assert.ok(ink.reshapeCooldownSec >= 0 && ink.reshapeCooldownSec <= INK_LIMITS.reshapeCooldownSec);
  if (ink.stage < 4) assert.equal(ink.inverted, false);
  if (ink.stage === 4) {
    const base = heroMaxHp(sys.data, state.inventory, state.heroId);
    assert.ok(inkAdjustedMaxHp(state, base) >= 4);
    assert.ok(ink.heroPolarity === "PAPER_WHITE" || ink.heroPolarity === "INK_BLACK");
  }
}

function settleInk(state: RunState, sec: number, events: GameEvent[]) {
  const ink = getInkState(state);
  const nextStage = Math.max(0, ink.stageCooldownSec - sec);
  const nextReshape = Math.max(0, ink.reshapeCooldownSec - sec);
  tickInkWorld(state, sys, sec, events, (amount, cause) =>
    damageHero(state, sys, amount, events, cause),
  );
  assert.equal(ink.stageCooldownSec, nextStage);
  assert.equal(ink.reshapeCooldownSec, nextReshape);
  assertInk(state);
}

function driveInkTo(state: RunState, stage: number, events: GameEvent[]) {
  const ink = getInkState(state);
  for (let expected = ink.stage + 1; expected <= stage; expected++) {
    settleInk(state, ink.stageCooldownSec, events);
    dispatchInkAction(state, sys, actions.C, events);
    assert.equal(ink.stage, expected);
  }
}

test("Ink retains caps, finite state and cooldown liveness under C/V/X/R/Z/E (1000 cases)", () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 4 }),
    fc.array(impulse, { minLength: 12, maxLength: 36 }), (initialStage, inputs) => {
      const state = createRun({ seed: 42, systems: sys });
      const events: GameEvent[] = [];
      const ink = getInkState(state);
      driveInkTo(state, initialStage, events);
      state.hero.hp = Math.min(state.hero.hp, 1 + inputs[0].damage);
      if (initialStage < 4) {
        dispatchInkAction(state, sys, actions.X, events);
        assert.ok(state.hero.hp >= 1);
      }
      for (const input of inputs) {
        events.length = 0;
        forceCycleWeather(state.weather, input.weather, 5 + input.wait);
        state.hero.hunger = input.hunger;
        if (input.damage > 0)
          damageHero(state, sys, input.damage / 4, events, "hunger");
        settleInk(state, input.wait, events);
        const hp = state.hero.hp;
        if (input.key === "X" && ink.stage < 4 && hp > 0) {
          dispatchInkAction(state, sys, actions.X, events);
          assert.ok(state.hero.hp >= Math.min(1, hp));
        } else {
          step(state, { sec: 1 / 60, input: {
            inkAction: input.key === "E" ? undefined : actions[input.key],
            interactPressed: input.key === "E",
            moveX: input.moveX, moveY: input.moveY,
          } }, sys);
        }
        assertInk(state);
      }

      // Wait without taking fresh environmental damage, then prove the same run can cast and revert.
      state.hero.invulnerableSec = 90;
      dispatchInkAction(state, sys, actions.V, events);
      assert.equal(ink.stage, 0);
      assert.equal(ink.inverted, false);
      driveInkTo(state, 4, events);
      for (const inverted of [true, false]) {
        settleInk(state, ink.reshapeCooldownSec, events);
        dispatchInkAction(state, sys, actions.R, events);
        assert.equal(ink.inverted, inverted);
        assert.equal(ink.reshapeCooldownSec, INK_LIMITS.reshapeCooldownSec);
      }
      dispatchInkAction(state, sys, actions.V, events);
      assertInk(state);
    },
  ), { seed: seed + 2, numRuns });
});

function nest(depth: number, payload: unknown): Record<string, unknown> {
  let row = { entries: payload } as Record<string, unknown>;
  for (let i = 0; i < depth; i++) row = { next: row };
  return row;
}

function entries(row: Record<string, unknown>, depth: number): unknown[] {
  for (let i = 0; i < depth; i++) row = row.next as typeof row;
  return row.entries as unknown[];
}

function deepFreeze(value: unknown): void {
  if (!value || typeof value !== "object") return;
  for (const item of Object.values(value)) deepFreeze(item);
  Object.freeze(value);
}

test("Blueprint patches isolate descendants and reject every cycle (1000 cases)", () => {
  const item = fc.record({ id: fc.string(), body: fc.jsonValue({ noNullPrototype: true }) }, { noNullPrototype: true });
  const items = fc.uniqueArray(item, { selector: (row) => row.id, maxLength: 12 });
  fc.assert(fc.property(items, items, fc.nat(31), fc.integer({ min: 1, max: 6 }),
    fc.integer({ min: 1, max: 12 }), fc.boolean(), (base, add, mask, depth, cycleSize, reverse) => {
      const remove = base.filter((_, i) => ((mask >>> (i % 5)) & 1) !== 0);
      const rows = [
        { id: "child", extends: "root", data: nest(depth, {
          $append: add, $remove: remove.map(({ id }, i) => i % 2 ? id : { id }),
        }) },
        { id: "root", data: nest(depth, base) },
        { id: "sibling", extends: "root" },
      ];
      const before = structuredClone(rows);
      deepFreeze(rows);
      const [child, root, sibling] = resolveBlueprints(rows, "fuzzBlueprint");
      const list = (row: typeof child) => entries(row.data as typeof child, depth);
      assert.deepEqual(list(child), [...base.filter((row) => !remove.includes(row)), ...add]);
      list(child).push("child-only");
      assert.deepEqual(list(root), base);
      assert.deepEqual(list(sibling), base);
      assert.deepEqual(rows, before);

      const cycle = Array.from({ length: cycleSize }, (_, i) => ({
        id: String(i), extends: String((i + 1) % cycleSize), data: nest(depth, base),
      }));
      if (reverse) cycle.reverse();
      deepFreeze(cycle);
      assert.throws(() => resolveBlueprints(cycle, "fuzzCycle"), /blueprint cycle:/);
    },
  ), { seed: seed + 3, numRuns });
});
