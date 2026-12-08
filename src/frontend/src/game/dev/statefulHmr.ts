import type { Simulation } from "@/core/simulation";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import type * as InkShaderModule from "@/features/ink/view/lighting/InkWorldPostFX";
import type Phaser from "phaser";
import type { RunSession } from "../session/RunSession";
import { installFrameStepper } from "./frameStepper";
import { reportReload } from "./hmrStatus";
import { applyInkShader } from "./inkShaderHmr";
import { type DataUpdate, applyDataUpdate } from "./liveDataMirror";
import { swapSimulation } from "./simulationHmr";
import { snowGpuProfile } from "./snowGpuTimer";

type SimulationModule = typeof import("@/core/simulation");
type ShaderModule = typeof InkShaderModule;
type Target = "simulation" | "shader";
interface CodeUpdate {
  path: string;
  url: string;
  target: Target;
  timestamp: number;
}

interface ActiveRun {
  scene: Phaser.Scene;
  session: RunSession;
  state: RunSession["state"];
  tape: NonNullable<RunSession["tape"]>;
  camera: Phaser.Cameras.Scene2D.Camera;
  hero: RunSession["state"]["hero"];
}

interface HotSlot {
  run?: ActiveRun;
  implementation?: typeof Simulation;
  simulation: number;
  shader: number;
}

const hot = import.meta.hot;
const slot: HotSlot = hot?.data.emberwood ?? { simulation: 0, shader: 0 };
if (hot) hot.data.emberwood = slot;

export function attachDevRun(scene: Phaser.Scene, session: RunSession) {
  const tape = session.tape;
  if (!tape) throw new Error("A1 tape is missing from the development session");
  const run = {
    scene,
    session,
    tape,
    state: session.state,
    hero: session.state.hero,
    camera: scene.cameras.main,
  };
  slot.run = run;
  if (slot.implementation) {
    try {
      updateSimulation({ Simulation: slot.implementation }, "simulation.ts");
    } catch (error) {
      reportReload("simulation.ts", error);
    }
  }
  const disposeFrames = installFrameStepper(scene);
  return () => {
    if (slot.run === run) slot.run = undefined;
    disposeFrames();
  };
}

export function readInspector() {
  if (!slot.run) return null;
  const { scene, tape, state, hero } = slot.run;
  const ink = getInkState(state);
  const gpu = snowGpuProfile(scene);
  return {
    tick: tape.simulation.clock.ticks,
    stage: ink.stage,
    polarity: ink.heroPolarity,
    x: hero.x,
    y: hero.y,
    gpuMs: gpu?.recentGpuMs,
    gpuStatus: gpu?.status,
  };
}

function updateSimulation(
  next: Pick<SimulationModule, "Simulation">,
  file: string,
) {
  if (typeof next.Simulation !== "function")
    throw new Error("Missing Simulation export");
  const previous = slot.implementation;
  if (slot.run)
    swapSimulation(next.Simulation, slot.run.tape.simulation, file, () => {
      if (slot.implementation === next.Simulation)
        slot.implementation = previous;
    });
  slot.implementation = next.Simulation;
}

function updateShader(next: ShaderModule, file: string) {
  if (!next.inkShaderSources) throw new Error("Missing ink shader sources");
  applyInkShader(next.inkShaderSources, file, slot.run?.scene.game);
}

function install(next: unknown, target: Target, file: string) {
  try {
    if (!next) throw new Error("Vite could not evaluate the update");
    if (target === "simulation")
      updateSimulation(next as SimulationModule, file);
    else updateShader(next as ShaderModule, file);
    reportReload(file);
  } catch (error) {
    reportReload(file, error);
  }
}

async function onCode({ target, url, path, timestamp }: CodeUpdate) {
  if (timestamp <= slot[target]) return;
  slot[target] = timestamp;
  const file = path.slice("/src/".length);
  try {
    const candidate = await import(/* @vite-ignore */ url);
    if (slot[target] === timestamp) install(candidate, target, file);
  } catch (error) {
    if (slot[target] === timestamp) reportReload(file, error);
  }
}

function onData(event: DataUpdate) {
  applyDataUpdate(event, slot.run?.session);
}

if (import.meta.hot) {
  import.meta.hot.accept();
  import.meta.hot.accept("@/core/simulation", (next) =>
    install(next, "simulation", "core/simulation.ts"),
  );
  import.meta.hot.accept(
    "../../features/ink/view/lighting/InkWorldPostFX",
    (next) =>
      install(next, "shader", "features/ink/view/lighting/InkWorldPostFX.ts"),
  );
  import.meta.hot.on("emberwood:code", onCode);
  import.meta.hot.on("emberwood:data", onData);
  import.meta.hot.dispose(() => {
    hot?.off("emberwood:code", onCode);
    hot?.off("emberwood:data", onData);
  });
}
