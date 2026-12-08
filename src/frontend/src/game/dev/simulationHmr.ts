import { replaceMemory } from "@/core/checkpointMemory";
import { captureCheckpoint, restoreCheckpoint } from "@/core/replayCheckpoint";
import type { Simulation } from "@/core/simulation";
import { TapeRecorder } from "@/core/tapeRecorder";
import type { RunState } from "@/core/types";
import { reportReload } from "./hmrStatus";

type SimulationClass = typeof Simulation;
type Tick = (this: Simulation, sec: number) => void;

function probeSimulation(Next: SimulationClass, live: Simulation) {
  const { view, systems } = live.state;
  const state = restoreCheckpoint(
    captureCheckpoint(view),
    systems.world.tileSize,
  );
  const probe = new Next(
    state,
    { ...systems, onSpawnView: undefined },
    live.afterTick,
    live.clock.ticks,
  );
  probe.stepTicks(1);
  assertHero(state);
}

function assertHero(state: Readonly<RunState>) {
  if (
    !Number.isFinite(state.hero.x) ||
    !Number.isFinite(state.hero.y) ||
    !Number.isFinite(state.hero.hp)
  )
    throw new Error("Simulation produced invalid hero position or HP");
}

/** Keep the run owner, clock accumulator and recorder attached to the same object. */
export function swapSimulation(
  Next: SimulationClass,
  live: Simulation,
  file: string,
  rollback: () => void,
) {
  probeSimulation(Next, live);
  const previous: object = Object.getPrototypeOf(live);
  const tick: Tick = Reflect.get(Next.prototype, "tick");
  const oldTick: Tick = Reflect.get(previous, "tick");
  if (typeof tick !== "function") throw new Error("Missing Simulation.tick");
  Object.setPrototypeOf(live, Next.prototype);
  Object.defineProperty(live, "tick", {
    configurable: true,
    value(this: Simulation, sec: number) {
      Reflect.deleteProperty(this, "tick");
      const { view, systems } = this.state;
      const hero = view.hero;
      const point = captureCheckpoint(view);
      const recorder =
        this.observer instanceof TapeRecorder ? this.observer : null;
      const length = recorder?.tape.entries.length ?? 0;
      const movement = recorder?.movement ?? 0;
      const spawnView = recorder?.view;
      try {
        tick.call(this, sec);
        assertHero(view);
      } catch (error) {
        const restored = restoreCheckpoint(point, systems.world.tileSize);
        Object.assign(hero, restored.hero);
        Object.assign(view, restored, { hero });
        replaceMemory(view, restored);
        this.state.drainEvents();
        if (recorder) {
          recorder.tape.entries.length = length;
          recorder.movement = movement;
          recorder.view = spawnView;
        }
        Object.setPrototypeOf(this, previous);
        rollback();
        reportReload(file, error);
        oldTick.call(this, sec);
      }
    },
  });
}
