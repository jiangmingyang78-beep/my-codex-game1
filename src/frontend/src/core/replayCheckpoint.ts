import { readMemory, writeMemory } from "./checkpointMemory";
import { ElementGrid } from "./elementGrid";
import type { RunState } from "./types";

export function captureCheckpoint(state: RunState) {
  const { elements, ...run } = state;
  return structuredClone({
    run,
    grid: elements.checkpoint(),
    runtime: readMemory(state),
    enemies: Object.values(run.enemiesById).map(
      (enemy) => [enemy, readMemory(enemy)] as const,
    ),
  });
}

export function restoreCheckpoint(
  point: ReturnType<typeof captureCheckpoint>,
  tileSize: number,
): RunState {
  const { run, grid, runtime, enemies } = structuredClone(point);
  const elements = new ElementGrid(tileSize, run.seed);
  elements.resume(grid);
  const state = { ...run, elements };
  writeMemory(state, runtime);
  for (const [enemy, memory] of enemies) writeMemory(enemy, memory);
  return state;
}
