import assert from "node:assert/strict";
import { computeStateDigest } from "@/core/commandTape";
import type { Input } from "@/core/commandTapeInput";
import { directorDirective } from "@/core/tensionDirector";
import { EVT } from "@/core/events";
import { createRun } from "@/core/run";
import { Simulation } from "@/core/simulation";
import { getSystems, systemsForArena } from "@/core/systems";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { acquireEnemy } from "@/systems/combat/spawnPopulation";
import { blockedAt } from "@/systems/world/collision";

export const tickCount = 3600;
export const seed = 42;
const enemyCount = 96;
const enemies = ["snow_weasel", "frost_rat", "ash_wolf", "frozen_guard"] as const;
const actions = new Map<number, Input["inkAction"]>([
  [241, "reshape"],
  [601, "step_stage"],
  [901, "step_stage"],
  [1201, "step_stage"],
  [1501, "step_stage"],
  [1801, "reshape_invert"],
]);

export function scenario(chemistry = true) {
  const run = createRun({ seed, runId: "x1-adventure" });
  run.elements.chemistry.enabled = chemistry;
  if (!chemistry) run.legacyDirector = true;
  const systems = systemsForArena(getSystems(), run.arenaSeed);
  const { hero } = run;
  const { tileSize } = systems.world;
  hero.invulnerableSec = 90;
  const positions = [];
  for (let dy = -8; dy <= 8; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const distance = dx * dx + dy * dy;
      if (distance < 9 || distance > 64) continue;
      const x = hero.x + dx * tileSize;
      const y = hero.y + dy * tileSize;
      if (!blockedAt(systems.world, run.changesByObjectId, x, y, 8))
        positions.push({ x, y });
    }
  }
  assert.ok(positions.length >= enemyCount, "stress fixture requires 96 open cells");
  for (let i = 0; i < enemyCount; i++) {
    const { x, y } = positions[Math.floor(i * positions.length / enemyCount)];
    const id = `bench-enemy-${i}`;
    run.enemiesById[id] = acquireEnemy(id, enemies[i % enemies.length], "eternal", x, y, 500, null);
  }

  let executed = 0;
  const sim = new Simulation(run, systems, () => { executed++; });
  const movement = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
  const input: Input = {};
  const stages = new Set([0]);
  const reshapes: { tick: number; modifiedCells: number; inverted: boolean }[] = [];
  let blizzardTicks = 0;
  const chemistryCues: Record<string, number> = {};
  const directorPhases = new Set<string>();
  let darkCues = 0;
  let minEnemies = Infinity;
  let maxEnemies = 0;

  function tick(index: number) {
    const [moveX, moveY] = movement[Math.floor((index - 1) / 60) % movement.length];
    input.moveX = moveX;
    input.moveY = moveY;
    input.attackPressed = index % 21 === 0;
    input.inkAction = actions.get(index);
    sim.queueInput(input);
    sim.stepTicks(1);
  }

  function observe(index: number) {
    if (run.weather.weatherId === "blizzard") blizzardTicks++;
    stages.add(getInkState(run).stage);
    if (chemistry) directorPhases.add(directorDirective(run).phase);
    for (const event of sim.state.drainEvents()) {
      if (event.type.startsWith("director.cue.")) darkCues++;
      if (event.type.startsWith("element.cue.")) chemistryCues[event.type] = (chemistryCues[event.type] ?? 0) + 1;
      if (event.type === EVT.inkWorldReshaped) reshapes.push({
        tick: index, modifiedCells: Number(event.payload.modifiedCells), inverted: event.payload.inverted === true,
      });
    }
    if (index === 1 || index % 60 === 0) {
      let active = 0;
      for (const id in run.enemiesById) if (run.enemiesById[id].hp > 0) active++;
      minEnemies = Math.min(minEnemies, active);
      maxEnemies = Math.max(maxEnemies, active);
    }
  }

  function evidence() {
    assert.equal(executed, tickCount, "every tick must execute real rules");
    assert.deepEqual([...stages], [0, 1, 2, 3, 4]);
    assert.ok(minEnemies >= enemyCount, `dense workload dropped to ${minEnemies} live enemies`);
    assert.ok(blizzardTicks >= 600, "blizzard must persist for at least ten simulated seconds");
    assert.deepEqual(reshapes.map(({ inverted }) => inverted), [false, true]);
    assert.ok(reshapes.every(({ modifiedCells }) => modifiedCells > 0));
    return { executed, stages: [...stages], blizzardTicks, minEnemies, maxEnemies, reshapes,
      ...(chemistry ? { chemistryCues, directorPhases: [...directorPhases], darkCues } : {}),
      digest: computeStateDigest(run, systems.data) };
  }

  return { tick, observe, evidence };
}
