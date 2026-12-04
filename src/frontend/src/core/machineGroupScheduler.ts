import type {
  AutomationCell,
  FloodFillAutomationSystem,
} from "./floodFillAutomationSystem";
import {
  type MachineState,
  type ProcessRecipe,
  type ProcessSpec,
  advanceMachine,
} from "./machineProcessing";

type MachinePlant = {
  state: MachineState;
  spec: ProcessSpec;
  recipe: ProcessRecipe;
  freeOfferingEvery?: number;
};
type Capacity = { stackSize: number; chestTypes: number };

export class MachineGroupScheduler {
  private elapsed = 0;
  activityRevision = 0;

  constructor(
    private readonly topology: FloodFillAutomationSystem,
    private readonly interval: number,
    private readonly capacity: Capacity,
  ) {}

  step(
    dt: number,
    readMachine: (cell: AutomationCell) => MachinePlant,
    readContainer: (cell: AutomationCell) => MachineState,
  ): boolean {
    if (!(dt > 0) || !Number.isFinite(dt)) return false;
    this.elapsed += dt;
    let exhausted = false;
    while (this.elapsed + 1e-9 >= this.interval) {
      this.elapsed = Math.max(0, this.elapsed - this.interval);
      for (const group of this.topology.processingGroups()) {
        const containers = group.containers.map(readContainer);
        for (const cell of group.machines) {
          const { state, spec, recipe, freeOfferingEvery } = readMachine(cell);
          const previous = state.job;
          const wasWorking = state.hp > 0;
          advanceMachine(
            state,
            spec,
            recipe,
            containers,
            this.interval,
            this.capacity,
            freeOfferingEvery,
          );
          const isWorking = state.hp > 0;
          if (state.job !== previous || wasWorking !== isWorking)
            this.activityRevision++;
          exhausted ||= wasWorking && !isWorking;
        }
      }
    }
    return exhausted;
  }
}
