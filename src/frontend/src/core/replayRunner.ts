import { contractArchive } from "@/systems/combat/difficultyContracts";
import { isEternalRun } from "@/systems/eternal/eternalRuntime";
import { type CommandTape, parseTape } from "./commandTape";
import { type Input, packMove, unpackX, unpackY } from "./commandTapeInput";
import { captureCheckpoint, restoreCheckpoint } from "./replayCheckpoint";
import { encodeRun } from "./runArchive";
import { Simulation } from "./simulation";
import { type ReplayContext, startTape } from "./startTape";
import { TapeRecorder } from "./tapeRecorder";
import type { Command, Systems } from "./types";

interface Point {
  state: ReturnType<typeof captureCheckpoint>;
  cursor: number;
  move: number;
  view: Systems["spawnView"];
}

export class ReplayRunner {
  private readonly points = new Map<number, Point>();
  private cursor = 0;
  private move = packMove(0, 0);
  private readonly input: Input = {};
  private readonly commands: Command[] = [];
  private readonly interval: number;
  private readonly tape: CommandTape;
  private recording?: TapeRecorder;
  private readonly live?: Simulation;
  private playback: Simulation;
  get simulation() {
    return this.playback;
  }

  constructor(
    tape: CommandTape,
    interval = 300,
    private readonly context: ReplayContext = {},
    live?: Simulation,
  ) {
    if (!Number.isSafeInteger(interval) || interval < 1)
      throw new RangeError("Invalid checkpoint interval");
    this.interval = interval;
    this.tape = parseTape(
      live ? tape : structuredClone(tape),
      context.systems?.data,
    );
    this.live = live;
    this.playback = live ?? startTape(this.tape, context);
    if (!live) this.boundary(0);
    this.cache(0);
  }

  static record(sim: Simulation, interval = 300, resumed = false) {
    if (sim.clock.ticks || sim.observer)
      throw new Error("Recording must begin at the start of a session");
    const run = sim.state.view;
    const tape: CommandTape = {
      version: 1,
      ...(run.elements.chemistry.enabled ? { chemistry: 1 } : {}),
      ...(!run.legacyDirector && !isEternalRun(run) ? { director: 1 } : {}),
      seed: run.seed,
      mode: isEternalRun(run) ? "eternal" : "adventure",
      heroId: run.heroId,
      entries: [],
    };
    if (resumed) tape.entries.push([0, "save", encodeRun(run, 0, true, null)]);
    else {
      if (tape.mode === "adventure" && run.arenaSeed !== run.seed)
        tape.entries.push([0, "arena", run.arenaSeed ?? null]);
      if (run.runId !== `run-${run.seed.toString(36)}`)
        tape.entries.push([0, "runId", run.runId]);
      const ids = contractArchive(run)?.ids;
      if (ids?.length) tape.entries.push([0, "contracts", [...ids]]);
    }
    const runner = new ReplayRunner(
      tape,
      interval,
      { systems: sim.state.systems, afterTick: sim.afterTick },
      sim,
    );
    const recorder = new TapeRecorder(tape, (tick) => {
      if (tick % interval === 0) runner.cache(tick);
    });
    runner.recording = sim.observer = recorder;
    sim.state.systems.onSpawnView = (v) =>
      recorder.spawnView(sim.clock.ticks + 1, v);
    return runner;
  }

  exportTape(): CommandTape {
    const tape = structuredClone(this.tape);
    if (this.live) tape.entries.push([this.live.clock.ticks, "end", null]);
    return tape;
  }

  private cache(tick: number) {
    const r = this.recording;
    const sim = r && this.live ? this.live : this.playback;
    this.points.set(tick, {
      state: captureCheckpoint(sim.state.view),
      cursor: r ? this.tape.entries.length : this.cursor,
      move: r?.movement ?? this.move,
      view: structuredClone(
        r ? r.view : this.simulation.state.systems.spawnView,
      ),
    });
  }

  private boundary(tick: number) {
    const entries = this.tape.entries;
    while (entries[this.cursor]?.[0] === tick) {
      const [, type, p] = entries[this.cursor++];
      if (type === "panel") this.simulation.applyPanel(p);
    }
  }

  stepForward(n = 1) {
    if (!Number.isSafeInteger(n) || n < 0)
      throw new RangeError("Invalid step count");
    if (this.recording && this.playback === this.live) {
      this.simulation.stepTicks(n);
      return;
    }
    const { entries } = this.tape;
    for (let i = 0; i < n; i++) {
      const tick = this.simulation.clock.ticks + 1;
      const input = this.input;
      input.inkAction = input.torchStancePressed = undefined;
      input.featureAction = undefined;
      input.itemId = null;
      input.attackPressed = input.interactPressed = input.dashPressed = false;
      this.commands.length = 0;
      while (
        entries[this.cursor]?.[0] === tick &&
        entries[this.cursor][1] !== "panel"
      ) {
        const [, type, p] = entries[this.cursor++];
        switch (type) {
          case "move":
            this.move = p;
            break;
          case "attack":
            input.attackPressed = true;
            break;
          case "interact":
            input.interactPressed = true;
            break;
          case "dash":
            input.dashPressed = true;
            break;
          case "ink":
            input.inkAction = p;
            break;
          case "feature":
            input.featureAction = p;
            break;
          case "stance":
            input.torchStancePressed = p;
            break;
          case "item":
            input.itemId = p;
            break;
          case "command":
            this.commands.push(p);
            break;
          case "view":
            this.simulation.state.systems.spawnView = p ?? undefined;
            break;
        }
      }
      input.moveX = unpackX(this.move);
      input.moveY = unpackY(this.move);
      this.simulation.queueInput(input, this.commands);
      this.simulation.stepTicks(1);
      this.boundary(tick);
      if (
        !this.recording &&
        tick % this.interval === 0 &&
        !this.points.has(tick)
      )
        this.cache(tick);
    }
  }

  /** A reviewer shares immutable checkpoints. The live game keeps recording. */
  review() {
    const runner = new ReplayRunner(
      this.exportTape(),
      this.interval,
      this.context,
    );
    for (const [tick, point] of this.points) runner.points.set(tick, point);
    return runner;
  }

  seekToTick(target: number): Simulation {
    this.seekBefore(target);
    this.stepForward(target - this.simulation.clock.ticks);
    return this.simulation;
  }

  /** Locate the best cached boundary. Interactive callers can fast-forward in batches. */
  seekBefore(target: number) {
    if (!Number.isSafeInteger(target) || target < 0)
      throw new RangeError("Invalid target tick");
    if (this.live && this.playback === this.live) {
      this.playback = startTape(this.tape, this.context);
      this.cursor = 0;
      this.move = packMove(0, 0);
      this.boundary(0);
    }
    const current = this.simulation.clock.ticks;
    let best = current <= target ? current : -1;
    for (const tick of this.points.keys())
      if (tick <= target && tick > best) best = tick;
    if (best !== current) {
      const point = this.points.get(best)!;
      const systems = {
        ...this.simulation.state.systems,
        spawnView: point.view,
      };
      const state = restoreCheckpoint(point.state, systems.world.tileSize);
      this.playback = new Simulation(
        state,
        systems,
        this.simulation.afterTick,
        best,
      );
      this.cursor = point.cursor;
      this.move = point.move;
      this.boundary(best);
    }
  }
}
