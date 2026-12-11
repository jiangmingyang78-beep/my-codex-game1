import { hashString, nextRandom } from "./rng";
import { SnapshotError, isRecord } from "./saveMigration";
import type { RunState } from "./types";

const names = ["world", "combat", "loot", "weather", "ink"] as const;
type Domain = (typeof names)[number];
export type RngStreams = Record<Domain, number>;

export const makeRngStream = (seed: number, domain: string) =>
  hashString(`${seed >>> 0}/${domain}`);

export function drawIsolatedStream(cursor: { rng: number }): number {
  const draw = nextRandom(cursor.rng);
  cursor.rng = draw.state;
  return draw.value;
}

export function restoreRngStreams(seed: number, raw?: unknown): RngStreams {
  const streams = {} as RngStreams;
  for (const name of names) {
    const value =
      raw === undefined
        ? makeRngStream(seed, name)
        : isRecord(raw) && raw[name];
    if (typeof value !== "number" || value !== value >>> 0)
      throw new SnapshotError("invalid_rng_stream");
    streams[name] = value;
  }
  return streams;
}

/** Existing save readers and balance tools use rngState as the loot cursor. */
export function drawStream(run: RunState, name: Domain): number {
  const streams = run.rngStreams;
  const draw = nextRandom(name === "loot" ? run.rngState : streams[name]);
  streams[name] = draw.state;
  if (name === "weather") run.weather.rngState = draw.state;
  if (name === "loot") run.rngState = draw.state;
  return draw.value;
}

export function serializeRngStreams(run: RunState): RngStreams {
  return { ...run.rngStreams, loot: run.rngState };
}
