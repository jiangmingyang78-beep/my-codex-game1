import { SimulationState } from "@/state/simulationState";
import { createRun, step } from "./run";
import { SimulationClock } from "./simulationClock";
import { getSystems, systemsForArena } from "./systems";
import type {
  Command,
  GameEvent,
  RunConfig,
  RunState,
  StepRequest,
  Systems,
} from "./types";

type Input = NonNullable<StepRequest["input"]>;
type AfterTick = (
  state: RunState,
  systems: Systems,
  sec: number,
  events: GameEvent[],
) => void;

/** Drives the same rule step in Node and in the Phaser session. */
export class Simulation {
  readonly clock: SimulationClock;
  readonly state: SimulationState;
  private movement: Input = {};
  private edges: Input = {};
  private commands: Command[] = [];

  constructor(
    run: RunState,
    systems: Systems,
    private readonly afterTick?: AfterTick,
  ) {
    this.state = new SimulationState(run, systems);
    this.clock = new SimulationClock(
      Math.min(1 / 60, systems.data.balance.clock.maxStepSec),
      this.tick,
    );
  }

  clearInput(): void {
    this.movement = {};
    this.edges = {};
    this.commands = [];
  }

  advanceFrame(
    sec: number,
    input: Input = {},
    commands: readonly Command[] = [],
  ): number {
    if (this.clock.isPaused) return 0;
    this.movement = { moveX: input.moveX, moveY: input.moveY };
    const pending = this.edges;
    this.edges = {
      attackPressed: pending.attackPressed || input.attackPressed,
      dashPressed: pending.dashPressed || input.dashPressed,
      interactPressed: pending.interactPressed || input.interactPressed,
      torchStancePressed:
        input.torchStancePressed ?? pending.torchStancePressed,
      itemId: input.itemId ?? pending.itemId,
    };
    this.commands.push(...commands);
    return this.clock.advance(sec);
  }

  stepTicks(n: number): void {
    this.clock.stepTicks(n);
  }

  snapshot() {
    return this.state.snapshot(this.clock.ticks);
  }

  private readonly tick = (sec: number): void => {
    if (
      this.state.view.status !== "playing" ||
      this.state.view.emberBoons?.offers.length
    )
      return;
    const input = { ...this.movement, ...this.edges };
    const commands = this.commands;
    this.edges = {};
    this.commands = [];
    this.state.apply((state, systems) => {
      const events = step(state, { sec, input, commands }, systems);
      this.afterTick?.(state, systems, sec, events);
      return events;
    });
  };
}

export function createSimulation(
  config: RunConfig & { seed: number },
): Simulation {
  const seed = config.seed >>> 0;
  const run = createRun({
    ...config,
    seed,
    runId: config.runId ?? `run-${seed.toString(36)}`,
  });
  return new Simulation(
    run,
    systemsForArena(config.systems ?? getSystems(), run.arenaSeed),
  );
}
