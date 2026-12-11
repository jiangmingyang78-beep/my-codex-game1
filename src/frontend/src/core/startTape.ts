import {
  initEternalRun,
  stepEternalDirector,
} from "@/systems/eternal/eternalDirector";
import { createEternalSystems } from "@/systems/eternal/eternalWorld";
import type { CommandTape } from "./commandTape";
import { createRun, prepareRunPopulation } from "./run";
import { parseEnvelope, parseSnapshot } from "./runArchive";
import { Simulation } from "./simulation";
import { getSystems, systemsForArena } from "./systems";

export type ReplayContext = {
  systems?: import("./types").Systems;
  afterTick?: Simulation["afterTick"];
};

export function startTape(tape: CommandTape, context: ReplayContext) {
  const eternal = tape.mode === "eternal";
  const source =
    context.systems ?? (eternal ? createEternalSystems() : getSystems());
  const base = { data: source.data, world: source.world };
  let arena: number | undefined = eternal ? undefined : tape.seed;
  let runId = `run-${tape.seed.toString(36)}`;
  let difficultyContractIds: string[] | undefined;
  let saved: ReturnType<typeof createRun> | undefined;
  for (const [tick, type, payload] of tape.entries) {
    if (tick || type === "panel") break;
    if (type === "arena") arena = payload ?? undefined;
    if (type === "runId") runId = payload;
    if (type === "contracts") difficultyContractIds = payload;
    if (type === "save") {
      const envelope = parseEnvelope(payload, null);
      if (!envelope.ok) throw new Error(envelope.reason);
      const parsed = parseSnapshot(envelope, base);
      if (!parsed.ok) throw new Error(parsed.reason);
      saved = parsed.snapshot;
      if (saved.seed !== tape.seed || saved.heroId !== tape.heroId || eternal)
        throw new Error("Tape origin mismatch");
    }
  }
  const run =
    saved ??
    createRun({
      seed: tape.seed,
      heroId: tape.heroId,
      runId,
      difficultyContractIds,
      systems: systemsForArena(base, arena),
    });
  if (!eternal && tape.director !== 1) run.legacyDirector = true;
  run.elements.chemistry.enabled = tape.chemistry === 1;
  const systems = systemsForArena(base, run.arenaSeed);
  if (saved) prepareRunPopulation(run, systems);
  if (eternal) initEternalRun(run, systems);
  return new Simulation(
    run,
    systems,
    context.afterTick ?? (eternal ? stepEternalDirector : undefined),
  );
}
