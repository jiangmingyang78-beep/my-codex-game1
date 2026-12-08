import { SimulationState } from "@/state/simulationState";
import { createRun, step } from "./run";
import { getSystems, systemsForArena } from "./systems";
import type {
  Command,
  GameEvent,
  RunConfig,
  RunState,
  StepRequest,
  Systems,
} from "./types";

export type SimulationSpeed = 1 | 2 | 4;

/** Simulation time is supplied by the caller. Paused frames add no time debt. */
export class SimulationClock {
  private pending = 0;
  private count = 0;
  private speed: SimulationSpeed = 1;
  private paused = false;

  constructor(
    readonly tickSec: number = 1 / 60,
    private readonly tick?: (sec: number) => void,
  ) {
    if (!Number.isFinite(tickSec) || tickSec <= 0)
      throw new RangeError("tickSec must be finite and positive");
  }

  get ticks(): number {
    return this.count;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  setSpeed(speed: SimulationSpeed): void {
    if (speed !== 1 && speed !== 2 && speed !== 4)
      throw new RangeError("Simulation speed must be 1, 2 or 4");
    this.speed = speed;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  advance(elapsedSec: number): number {
    if (this.paused || !Number.isFinite(elapsedSec) || elapsedSec <= 0)
      return 0;
    const pending = this.pending + (elapsedSec * this.speed) / this.tickSec;
    const whole = Math.floor(pending + 1e-9);
    this.stepTicks(whole);
    this.pending = Math.max(0, pending - whole);
    return whole;
  }

  /** Direct stepping ignores wall time, playback speed and pause. */
  stepTicks(n: number): void {
    if (
      !Number.isSafeInteger(n) ||
      n < 0 ||
      n > Number.MAX_SAFE_INTEGER - this.count
    )
      throw new RangeError("Tick count must be a nonnegative safe integer");
    for (let i = 0; i < n; i++) {
      this.tick?.(this.tickSec);
      this.count++;
    }
  }
}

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
      inkAction: input.inkAction ?? pending.inkAction,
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
