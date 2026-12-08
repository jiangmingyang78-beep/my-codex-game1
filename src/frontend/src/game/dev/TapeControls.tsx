import { computeStateDigest, parseTape } from "@/core/commandTape";
import { ReplayRunner } from "@/core/replayRunner";
import type { Simulation } from "@/core/simulation";
import { useEffect, useRef, useState } from "react";
import { commands } from "../ui/commands";

export function TapeControls() {
  const file = useRef<HTMLInputElement>(null);
  const replay = useRef<ReplayRunner | null>(null);
  const [target, setTarget] = useState("0");
  const [status, setStatus] = useState("");
  const live = commands.dev?.tape;
  function show(sim: Simulation) {
    const tick = sim.clock.ticks;
    const state = sim.state.view;
    setStatus(
      `Tick ${tick} · ${state.hero.hp.toFixed(1)} HP · (${state.hero.x.toFixed(1)}, ${state.hero.y.toFixed(1)}) · ${computeStateDigest(state)}`,
    );
  }
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  async function inspect(runner: ReplayRunner, tick: number, job: number) {
    runner.seekBefore(tick);
    while (runner.simulation.clock.ticks < tick) {
      runner.stepForward(Math.min(240, tick - runner.simulation.clock.ticks));
      runner.simulation.state.drainEvents();
      if (runner.simulation.clock.ticks < tick) {
        setStatus(`Replaying tick ${runner.simulation.clock.ticks} / ${tick}`);
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (job !== generation.current) return;
      }
    }
    show(runner.simulation);
  }
  function download() {
    if (!live) return;
    generation.current++;
    const tape = live.exportTape();
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(tape)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.download = `emberwood-${tape.seed}-${live.simulation.clock.ticks}.json`;
    link.href = url;
    link.click();
    show(live.simulation);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return (
    <fieldset className="grid grid-cols-2 gap-1">
      <legend>Command tape</legend>
      <button type="button" disabled={!live} onClick={download}>
        Export tape JSON
      </button>
      <button type="button" onClick={() => file.current?.click()}>
        Import and replay
      </button>
      <input
        hidden
        ref={file}
        aria-label="Import tape JSON"
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const selected = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (!selected) return;
          const job = ++generation.current;
          try {
            const tape = parseTape(JSON.parse(await selected.text()));
            if (job !== generation.current) return;
            const runner = new ReplayRunner(tape);
            const tick = tape.entries.at(-1)?.[0] ?? 0;
            replay.current = runner;
            setTarget(String(tick));
            await inspect(runner, tick, job);
          } catch (error) {
            setStatus(error instanceof Error ? error.message : String(error));
          }
        }}
      />
      <input
        type="number"
        aria-label="Target tick"
        min="0"
        step="1"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
      />
      <button
        type="button"
        onClick={() => {
          const tick = Number(target);
          const runner = replay.current ?? live?.review();
          if (!target || !Number.isSafeInteger(tick) || tick < 0)
            setStatus("Enter a nonnegative integer tick.");
          else if (runner) void inspect(runner, tick, ++generation.current);
        }}
      >
        Seek to tick
      </button>
      <output className="col-span-2" aria-live="polite">
        {status}
      </output>
    </fieldset>
  );
}
