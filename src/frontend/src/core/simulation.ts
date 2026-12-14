import { SimulationState } from "@/state/simulationState";
import { settleContractEvents } from "@/systems/combat/difficultyContracts";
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

import { type Input, quantizeAxis } from "./commandTapeInput";
import { applyCommand } from "./commands";
import { SimulationClock } from "./simulationClock";
/** @public Preserve simulation clock and speed imports at their original path. */
export { SimulationClock, type SimulationSpeed } from "./simulationClock";

export interface TickObserver {
  input(tick: number, input: Input, commands: readonly Command[]): void;
  panel(tick: number, command: Command): void;
  completed(tick: number): void;
}
const noCommands: readonly Command[] = [];
const noInput = {};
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
  private readonly input: Input = {};
  private readonly deferred: Input[] = [];
  private readonly commands: Command[] = [];
  private readonly request: StepRequest = {
    sec: 0,
    input: this.input,
    commands: this.commands,
  };
  // Cache one callback per run. Resolve the rule method on the live prototype
  // so a hot swap (or rollback) also switches the imported step implementation.
  private readonly simulate = (state: RunState, systems: Systems) =>
    this.simulateStep(state, systems);
  observer?: TickObserver;

  constructor(
    run: RunState,
    systems: Systems,
    readonly afterTick?: AfterTick,
    startTick = 0,
  ) {
    this.state = new SimulationState(run, systems);
    this.clock = new SimulationClock(
      Math.min(1 / 60, systems.data.balance.clock.maxStepSec),
      import.meta.env?.DEV ? (sec) => this.tick(sec) : this.tick.bind(this),
      startTick,
    );
  }

  clearInput(): void {
    this.input.moveX = this.input.moveY = 0;
    this.clearEdges();
    this.deferred.length = 0;
  }

  private clearEdges() {
    this.input.attackPressed =
      this.input.dashPressed =
      this.input.interactPressed =
        false;
    this.input.inkAction = this.input.torchStancePressed = undefined;
    this.input.featureAction = undefined;
    this.input.itemId = null;
    this.commands.length = 0;
  }

  queueInput(input: Input, commands: readonly Command[] = noCommands) {
    this.input.moveX = quantizeAxis(input.moveX) / 127;
    this.input.moveY = quantizeAxis(input.moveY) / 127;
    let pending = this.deferred.at(-1) ?? this.input;
    if (
      ((pending.inkAction || pending.featureAction) &&
        (input.inkAction || input.featureAction)) ||
      (pending.itemId && input.itemId) ||
      (pending.torchStancePressed && input.torchStancePressed) ||
      (pending.attackPressed && input.attackPressed) ||
      (pending.dashPressed && input.dashPressed) ||
      (pending.interactPressed && input.interactPressed)
    ) {
      pending = {};
      this.deferred.push(pending);
    }
    pending.attackPressed ||= input.attackPressed;
    pending.dashPressed ||= input.dashPressed;
    pending.interactPressed ||= input.interactPressed;
    pending.inkAction = input.inkAction ?? pending.inkAction;
    pending.featureAction = input.featureAction ?? pending.featureAction;
    pending.torchStancePressed =
      input.torchStancePressed ?? pending.torchStancePressed;
    pending.itemId = input.itemId ?? pending.itemId;
    for (const cmd of commands) this.commands.push(cmd);
  }

  advanceFrame(
    sec: number,
    input: Input = noInput,
    commands: readonly Command[] = noCommands,
  ) {
    if (this.clock.isPaused) return 0;
    this.queueInput(input, commands);
    return this.clock.advance(sec);
  }

  applyPanel(command: Command) {
    this.observer?.panel(this.clock.ticks, command);
    let result: { ok: boolean; message?: string } = { ok: false };
    this.state.apply((run, sys) => {
      const events: GameEvent[] = [];
      result = applyCommand(run, sys, command, events);
      settleContractEvents(run, events, sys.data);
      return events;
    });
    return result;
  }

  stepTicks(n: number): void {
    this.clock.stepTicks(n);
  }

  snapshot() {
    return this.state.snapshot(this.clock.ticks);
  }

  private simulateStep(state: RunState, systems: Systems) {
    const sec = this.request.sec;
    const events = step(state, this.request, systems);
    this.afterTick?.(state, systems, sec, events);
    settleContractEvents(state, events, systems.data);
    return events;
  }

  private tick(sec: number): void {
    const tick = this.clock.ticks + 1;
    if (
      this.state.view.status === "playing" &&
      !this.state.view.emberBoons?.offers.length
    ) {
      this.observer?.input(tick, this.input, this.commands);
      this.request.sec = sec;
      this.state.apply(this.simulate);
      this.clearEdges();
      if (this.deferred.length)
        Object.assign(this.input, this.deferred.shift());
    }
    this.observer?.completed(tick);
  }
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
